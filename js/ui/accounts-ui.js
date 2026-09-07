/**
 * პირადი ფინანსები - Accounts UI View & Management
 */
(function (global) {
  'use strict';

  const Money = global.PFApp.Money;
  const Components = global.PFApp.Components;
  const Models = global.PFApp.Models;

  let documentClickBound = false;

  function renderAccounts() {
    const state = global.PFApp.state;
    const container = document.getElementById('tab-accounts');
    if (!container || !state) return;

    const accounts = state.accounts;
    const activeAccounts = accounts.filter(a => !a.isArchived);
    const archivedAccounts = accounts.filter(a => a.isArchived);

    // ვაჯგუფებთ ბანკების მიხედვით
    const banks = Models.BANK_DEFINITIONS;

    container.innerHTML = `
      <div class="card" style="margin-bottom: 20px;">
        <div class="card-header">
          <h2 class="card-title">ანგარიშები და ბანკები</h2>
          <button class="btn btn-primary btn-sm" id="btn-add-account">
            ${Components.renderIcon('plus', 16)} ახალი ანგარიში
          </button>
        </div>
        <p style="font-size: 13.5px; color: var(--text-muted);">
          საწყისი ნაშთი არ ითვლება შემოსავლად. ერთი ბანკისთვის შეგიძლიათ შექმნათ რამდენიმე ანგარიში.
        </p>
      </div>

      <!-- Pre-initial Date Warnings (თუ არსებობს) -->
      ${renderPreInitialWarnings(activeAccounts, state)}

      <!-- Active Accounts by Bank -->
      <div style="display: flex; flex-direction: column; gap: 24px;">
        ${banks.map(bank => {
          const bankAccounts = activeAccounts.filter(a => a.bank === bank.id);
          if (bankAccounts.length === 0) return '';

          return `
            <div>
              <h3 style="font-size: 15px; font-weight: 700; color: var(--text-secondary); margin-bottom: 10px; display: flex; align-items: center; gap: 8px;">
                <span style="width: 10px; height: 10px; border-radius: 50%; background-color: ${bank.color};"></span>
                ${Components.escapeHtml(bank.name)} (${bankAccounts.length})
              </h3>
              <div class="balances-grid" style="margin-bottom: 0;">
                ${bankAccounts.map(acc => renderAccountCard(acc, state)).join('')}
              </div>
            </div>
          `;
        }).join('')}

        <!-- Archived Accounts Section -->
        ${archivedAccounts.length > 0 ? `
          <div style="margin-top: 16px;">
            <h3 style="font-size: 14px; font-weight: 700; color: var(--text-muted); margin-bottom: 10px;">
              დაარქივებული ანგარიშები (${archivedAccounts.length})
            </h3>
            <div class="balances-grid">
              ${archivedAccounts.map(acc => renderAccountCard(acc, state, true)).join('')}
            </div>
          </div>
        ` : ''}
      </div>

      <!-- Add/Edit Account Modal -->
      ${renderAccountModal()}
    `;

    bindAccountEvents();
  }

  function renderAccountCard(acc, state, isArchived = false) {
    const balance = state.getAccountBalance(acc.id);
    const currClass = acc.currency.toLowerCase();

    return `
      <div class="balance-card ${currClass}" style="opacity: ${isArchived ? 0.7 : 1};">
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <div>
            <div style="font-size: 16px; font-weight: 700; color: var(--text-primary);">
              ${Components.escapeHtml(acc.name)}
            </div>
            <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
              საწყისი ნაშთი: ${Money.format(acc.initialBalance, acc.currency)} (${acc.initialDate})
            </div>
          </div>
          <span class="badge ${acc.currency === 'USD' ? 'badge-usd' : 'badge-gel'}">${acc.currency}</span>
        </div>

        <div class="balance-card-amount" style="margin: 12px 0 8px 0;">
          ${Money.format(balance, acc.currency)}
        </div>

        ${acc.notes ? `<div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">${Components.escapeHtml(acc.notes)}</div>` : ''}

        <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; border-top: 1px dashed var(--border-color); padding-top: 8px;">
          <button class="btn-icon btn-edit-account" data-id="${acc.id}" title="რედაქტირება" style="width: 32px; height: 32px; min-width: 32px; min-height: 32px;">
            ${Components.renderIcon('edit', 14)}
          </button>
          <button class="btn btn-secondary btn-sm btn-archive-account" data-id="${acc.id}" data-archived="${isArchived}">
            ${isArchived ? 'აქტივაცია' : 'დაარქივება'}
          </button>
        </div>
      </div>
    `;
  }

  function renderPreInitialWarnings(accounts, state) {
    const warnings = [];
    for (const acc of accounts) {
      const preTxs = state.getPreInitialDateTransactions(acc.id);
      if (preTxs.length > 0) {
        warnings.push({
          account: acc,
          count: preTxs.length,
          minDate: preTxs.map(t => t.date).sort()[0]
        });
      }
    }

    if (warnings.length === 0) return '';

    return `
      <div class="card" style="border-left: 4px solid var(--color-warning); background-color: var(--color-warning-subtle); margin-bottom: 20px;">
        <h4 style="font-size: 14px; font-weight: 700; color: #92400e; margin-bottom: 6px;">
          ⚠️ ყურადღება: აღმოჩენილია ოპერაციები საწყის თარიღამდე
        </h4>
        ${warnings.map(w => `
          <div style="font-size: 13px; color: #78350f; margin-bottom: 4px;">
            ანგარიშზე <strong>${Components.escapeHtml(w.account.name)}</strong> არსებობს ${w.count} ოპერაცია საწყის თარიღამდე (${w.account.initialDate}). უადრესი ოპერაციაა ${w.minDate}.
            თანხების ორჯერ დათვლის თავიდან ასაცილებლად გირჩევთ საწყისი ნაშთის თარიღის დაყენებას ${w.minDate}-ზე ადრე.
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderAccountModal() {
    const banks = Models.BANK_DEFINITIONS;
    const today = Models.getLocalDateString();

    return `
      <div id="modal-account" class="modal-overlay">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3 class="modal-title" id="modal-acc-title">ახალი ანგარიში</h3>
            <button class="modal-close" id="btn-close-acc-modal">${Components.renderIcon('x', 20)}</button>
          </div>

          <form id="form-account">
            <div class="modal-body">
              <input type="hidden" id="acc-id" value="">

              <div class="form-group">
                <label class="form-label">ანგარიშის სახელი</label>
                <input type="text" id="acc-name" class="form-input" placeholder="მაგ: BOG სახელფასო, TBC ანაბარი..." required>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">ბანკი / ტიპი</label>
                  <select id="acc-bank" class="form-select">
                    ${banks.map(b => `<option value="${b.id}">${Components.escapeHtml(b.name)}</option>`).join('')}
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label">ვალუტა</label>
                  <select id="acc-currency" class="form-select">
                    <option value="GEL">ლარი (GEL)</option>
                    <option value="USD">აშშ დოლარი (USD)</option>
                  </select>
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">საწყისი ნაშთი</label>
                  <input type="text" id="acc-initial-balance" class="form-input" inputmode="decimal" placeholder="0.00">
                  <div class="form-helper">არ ჩაითვლება შემოსავლად</div>
                </div>

                <div class="form-group">
                  <label class="form-label">საწყისი ნაშთის თარიღი</label>
                  <input type="date" id="acc-initial-date" class="form-input" value="${today}" required>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">შენიშვნა (არასავალდებულო)</label>
                <input type="text" id="acc-notes" class="form-input" placeholder="მაგ: ძირითადი ბარათი">
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="btn-cancel-acc">გაუქმება</button>
              <button type="submit" class="btn btn-primary" id="btn-save-acc">შენახვა</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function bindAccountEvents() {
    const state = global.PFApp.state;

    document.getElementById('btn-add-account')?.addEventListener('click', () => {
      openAccountModal();
    });

    document.getElementById('btn-close-acc-modal')?.addEventListener('click', () => Components.closeModal('modal-account'));
    document.getElementById('btn-cancel-acc')?.addEventListener('click', () => Components.closeModal('modal-account'));

    // Edit & Archive delegated clicks (registered once)
    if (!documentClickBound) {
      documentClickBound = true;
      document.addEventListener('click', (e) => {
        const editBtn = e.target.closest('.btn-edit-account');
        if (editBtn) {
          const id = editBtn.dataset.id;
          const acc = state.accounts.find(a => a.id === id);
          if (acc) {
            openAccountModal(acc);
          }
        }

        const archiveBtn = e.target.closest('.btn-archive-account');
        if (archiveBtn) {
          const id = archiveBtn.dataset.id;
          const currentArchived = archiveBtn.dataset.archived === 'true';
          if (!currentArchived) {
            if (!confirm('ნამდვილად გსურთ ამ ანგარიშის დაარქივება?')) return;
          }
          state.archiveAccount(id, !currentArchived).then(() => {
            Components.showToast(currentArchived ? 'ანგარიში გააქტიურდა' : 'ანგარიში დაარქივდა');
            renderAccounts();
          });
        }
      });
    }

    // Form Submit
    document.getElementById('form-account')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('btn-save-acc');
      saveBtn.disabled = true;
      saveBtn.textContent = 'ინახება...';

      try {
        const id = document.getElementById('acc-id').value;
        const name = document.getElementById('acc-name').value;
        const bank = document.getElementById('acc-bank').value;
        const currency = document.getElementById('acc-currency').value;
        const initialBalance = document.getElementById('acc-initial-balance').value;
        const initialDate = document.getElementById('acc-initial-date').value;
        const notes = document.getElementById('acc-notes').value;

        await state.saveAccount({
          id: id || undefined,
          name,
          bank,
          currency,
          initialBalance,
          initialDate,
          notes
        });

        Components.closeModal('modal-account');
        Components.showToast('ანგარიში წარმატებით შეინახა');
        renderAccounts();
      } catch (err) {
        alert(err.message);
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'შენახვა';
      }
    });
  }

  function openAccountModal(existing = null) {
    document.getElementById('modal-acc-title').textContent = existing ? 'ანგარიშის რედაქტირება' : 'ახალი ანგარიში';
    document.getElementById('acc-id').value = existing ? existing.id : '';
    document.getElementById('acc-name').value = existing ? existing.name : '';
    document.getElementById('acc-bank').value = existing ? existing.bank : 'BOG';
    document.getElementById('acc-currency').value = existing ? existing.currency : 'GEL';
    document.getElementById('acc-initial-balance').value = existing ? (existing.initialBalance / 100).toFixed(2) : '';
    document.getElementById('acc-initial-date').value = existing ? existing.initialDate : Models.getLocalDateString();
    document.getElementById('acc-notes').value = existing ? (existing.notes || '') : '';

    Components.openModal('modal-account');
  }

  const AccountsUI = {
    render: renderAccounts,
    openNewModal: () => openAccountModal(null)
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AccountsUI;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.AccountsUI = AccountsUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
