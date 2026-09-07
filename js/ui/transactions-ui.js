/**
 * პირადი ფინანსები - Transactions UI View & Management
 */
(function (global) {
  'use strict';

  const Money = global.PFApp.Money;
  const Components = global.PFApp.Components;
  const Models = global.PFApp.Models;

  let currentFilters = {
    search: '',
    month: '',
    accountId: '',
    type: '',
    currency: '',
    categoryId: ''
  };

  let selectedTxIds = new Set();
  let editingTxId = null;
  let documentListenersBound = false;

  function renderTransactions() {
    const state = global.PFApp.state;
    const container = document.getElementById('tab-transactions');
    if (!container || !state) return;

    const categories = state.categories.filter(c => !c.isArchived);
    const accounts = state.accounts;

    container.innerHTML = `
      <div class="card" style="margin-bottom: 16px;">
        <div class="card-header" style="flex-wrap: wrap; gap: 10px;">
          <h2 class="card-title">ოპერაციების ჟურნალი</h2>
          <button class="btn btn-primary btn-sm" id="btn-open-new-tx">
            ${Components.renderIcon('plus', 16)} ახალი ოპერაცია
          </button>
        </div>

        <!-- Filter Controls -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; margin-bottom: 14px;">
          <input type="text" id="tx-filter-search" class="form-input" placeholder="ძიება აღწერით, ID-ით..." value="${Components.escapeHtml(currentFilters.search)}">
          
          <select id="tx-filter-type" class="form-select">
            <option value="">ყველა ტიპი</option>
            <option value="EXPENSE" ${currentFilters.type === 'EXPENSE' ? 'selected' : ''}>ხარჯი</option>
            <option value="INCOME" ${currentFilters.type === 'INCOME' ? 'selected' : ''}>შემოსავალი</option>
            <option value="TRANSFER" ${currentFilters.type === 'TRANSFER' ? 'selected' : ''}>გადარიცხვა</option>
          </select>

          <select id="tx-filter-account" class="form-select">
            <option value="">ყველა ანგარიში</option>
            ${accounts.map(a => `<option value="${a.id}" ${currentFilters.accountId === a.id ? 'selected' : ''}>${Components.escapeHtml(a.name)} (${a.currency})</option>`).join('')}
          </select>

          <select id="tx-filter-currency" class="form-select">
            <option value="">ყველა ვალუტა</option>
            <option value="GEL" ${currentFilters.currency === 'GEL' ? 'selected' : ''}>ლარი (GEL)</option>
            <option value="USD" ${currentFilters.currency === 'USD' ? 'selected' : ''}>დოლარი (USD)</option>
          </select>

          <select id="tx-filter-category" class="form-select">
            <option value="">ყველა კატეგორია</option>
            ${categories.map(c => `<option value="${c.id}" ${currentFilters.categoryId === c.id ? 'selected' : ''}>${Components.escapeHtml(c.name)}</option>`).join('')}
          </select>
        </div>
      </div>

      <!-- Batch Bar (appears when items are selected) -->
      <div id="batch-category-bar" class="batch-bar" style="display: ${selectedTxIds.size > 0 ? 'flex' : 'none'};">
        <div style="font-weight: 600; font-size: 13.5px;">
          <span id="batch-selected-count">${selectedTxIds.size}</span> მონიშნულია
        </div>
        <div style="display: flex; gap: 8px; align-items: center;">
          <select id="batch-category-select" class="form-select" style="min-height: 36px; padding: 4px 8px; width: auto;">
            <option value="">კატეგორიის შერჩევა...</option>
            ${categories.map(c => `<option value="${c.id}">${Components.escapeHtml(c.name)}</option>`).join('')}
          </select>
          <button class="btn btn-primary btn-sm" id="btn-batch-apply">მინიჭება</button>
          <button class="btn btn-danger btn-sm" id="btn-batch-delete">${Components.renderIcon('trash', 14)} წაშლა</button>
          <button class="btn btn-secondary btn-sm" id="btn-batch-clear">გაუქმება</button>
        </div>
      </div>

      <!-- Transactions List -->
      <div id="transactions-list-container">
        ${renderTransactionListItems()}
      </div>
    `;

    bindTransactionEvents();
  }

  function getFilteredTransactions() {
    const state = global.PFApp.state;
    if (!state) return [];

    const accountsMap = new Map(state.accounts.map(a => [a.id, a]));

    return state.transactions.filter(tx => {
      if (tx.isArchived) return false;

      // ძიება
      if (currentFilters.search) {
        const query = currentFilters.search.toLowerCase();
        const descMatch = (tx.description || '').toLowerCase().includes(query);
        const bankIdMatch = (tx.bankTxId || '').toLowerCase().includes(query);
        const amountMatch = (tx.amount / 100).toString().includes(query);
        if (!descMatch && !bankIdMatch && !amountMatch) return false;
      }

      // ტიპი
      if (currentFilters.type && tx.type !== currentFilters.type) {
        return false;
      }

      // ანგარიში
      if (currentFilters.accountId && tx.accountId !== currentFilters.accountId && tx.toAccountId !== currentFilters.accountId) {
        return false;
      }

      // ვალუტა
      if (currentFilters.currency) {
        const acc = accountsMap.get(tx.accountId);
        if (!acc || acc.currency !== currentFilters.currency) return false;
      }

      // კატეგორია
      if (currentFilters.categoryId && tx.categoryId !== currentFilters.categoryId) {
        return false;
      }

      return true;
    });
  }

  function renderTransactionListItems() {
    const state = global.PFApp.state;
    const filtered = getFilteredTransactions();

    if (filtered.length === 0) {
      return `
        <div class="card" style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
          ${Components.renderIcon('search', 32)}
          <div style="margin-top: 10px; font-weight: 600;">ოპერაციები არ მოიძებნა</div>
          <div style="font-size: 13px; margin-top: 4px;">შეცვალეთ ფილტრები ან დაამატეთ ახალი ოპერაცია</div>
        </div>
      `;
    }

    const categoriesMap = new Map(state.categories.map(c => [c.id, c]));
    const accountsMap = new Map(state.accounts.map(a => [a.id, a]));
    const allFilteredSelected = filtered.length > 0 && filtered.every(t => selectedTxIds.has(t.id));

    return `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; margin-bottom: 12px; background: var(--bg-surface); border-radius: var(--radius-md); border: 1px solid var(--border-subtle); font-size: 13.5px;">
        <label style="display: flex; align-items: center; gap: 8px; font-weight: 600; cursor: pointer; user-select: none;">
          <input type="checkbox" id="tx-select-all-checkbox" ${allFilteredSelected ? 'checked' : ''} style="width: 17px; height: 17px; cursor: pointer;">
          <span>ყველას მონიშვნა (${filtered.length} ოპერაცია)</span>
        </label>
        <span style="color: var(--text-muted); font-size: 12px;">მონიშნეთ ჯგუფური წაშლის ან კატეგორიზაციისთვის</span>
      </div>

      <div class="tx-list">
        ${filtered.map(tx => {
          const acc = accountsMap.get(tx.accountId) || { name: 'ანგარიში', currency: 'GEL' };
          const toAcc = tx.toAccountId ? accountsMap.get(tx.toAccountId) : null;
          const cat = categoriesMap.get(tx.categoryId) || { name: tx.type === 'TRANSFER' ? 'გადარიცხვა' : 'სხვადასხვა', color: '#64748b', icon: 'tag' };
          const isSelected = selectedTxIds.has(tx.id);

          let sign = '-';
          let amountClass = 'expense';
          let iconName = 'arrow-down-left';
          let iconBg = 'var(--color-expense-subtle)';
          let iconColor = 'var(--color-expense)';

          if (tx.type === 'INCOME') {
            sign = '+';
            amountClass = 'income';
            iconName = 'arrow-up-right';
            iconBg = 'var(--color-income-subtle)';
            iconColor = 'var(--color-income)';
          } else if (tx.type === 'TRANSFER') {
            sign = '⇄ ';
            amountClass = 'transfer';
            iconName = 'repeat';
            iconBg = 'var(--color-transfer-subtle)';
            iconColor = 'var(--color-transfer)';
          }

          const transferDetails = toAcc
            ? `${Components.escapeHtml(acc.name)} ➔ ${Components.escapeHtml(toAcc.name)}${tx.toAmount ? ` (${Money.format(tx.toAmount, toAcc.currency)})` : ''}`
            : Components.escapeHtml(acc.name);

          return `
            <div class="tx-item" data-id="${tx.id}">
              <div class="tx-left">
                <input type="checkbox" class="tx-select-checkbox" data-id="${tx.id}" ${isSelected ? 'checked' : ''} style="width: 18px; height: 18px; cursor: pointer; flex-shrink: 0;">
                
                <div class="tx-icon-wrapper" style="background-color: ${iconBg}; color: ${iconColor};">
                  ${Components.renderIcon(iconName, 20)}
                </div>

                <div class="tx-details">
                  <span class="tx-desc" title="${Components.escapeHtml(tx.description || cat.name)}">${Components.escapeHtml(tx.description || cat.name)}</span>
                  <div class="tx-meta">
                    <span>${tx.date}</span>
                    <span>•</span>
                    <span style="font-weight: 500;">${transferDetails}</span>
                    ${tx.categoryId ? `<span>•</span>${Components.renderCategoryBadge(cat)}` : ''}
                    ${tx.bankTxId ? `<span>•</span><span style="font-size: 11px; color: var(--text-muted);">#${Components.escapeHtml(tx.bankTxId)}</span>` : ''}
                  </div>
                </div>
              </div>

              <div class="tx-right">
                <span class="tx-amount ${amountClass}">
                  ${sign}${Money.format(tx.amount, acc.currency)}
                </span>
                <div style="display: flex; gap: 4px; margin-top: 2px;">
                  <button class="btn-icon btn-edit-tx" data-id="${tx.id}" title="რედაქტირება" style="width: 28px; height: 28px; min-width: 28px; min-height: 28px; padding: 4px;">
                    ${Components.renderIcon('edit', 14)}
                  </button>
                  <button class="btn-icon btn-delete-tx" data-id="${tx.id}" title="წაშლა" style="width: 28px; height: 28px; min-width: 28px; min-height: 28px; padding: 4px; color: var(--color-expense);">
                    ${Components.renderIcon('trash', 14)}
                  </button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderTransactionModal() {
    const state = global.PFApp.state;
    const accounts = state ? state.accounts.filter(a => !a.isArchived) : [];
    const categories = state ? state.categories.filter(c => !c.isArchived) : [];
    const today = Models.getLocalDateString();

    return `
      <div id="modal-transaction" class="modal-overlay">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3 class="modal-title" id="modal-tx-title">ახალი ოპერაცია</h3>
            <button class="modal-close" id="btn-close-tx-modal">${Components.renderIcon('x', 20)}</button>
          </div>

          <form id="form-transaction">
            <div class="modal-body">
              <input type="hidden" id="tx-id" value="">

              <!-- Type Select -->
              <div class="form-group">
                <label class="form-label">ოპერაციის ტიპი</label>
                <div class="tx-type-selector">
                  <button type="button" class="tx-type-btn active expense" data-type="EXPENSE">
                    ${Components.renderIcon('arrow-down-left', 16)} <span>ხარჯი</span>
                  </button>
                  <button type="button" class="tx-type-btn" data-type="INCOME">
                    ${Components.renderIcon('arrow-up-right', 16)} <span>შემოსავალი</span>
                  </button>
                  <button type="button" class="tx-type-btn" data-type="TRANSFER">
                    ${Components.renderIcon('repeat', 16)} <span>გადარიცხვა</span>
                  </button>
                </div>
                <input type="hidden" id="tx-type" value="EXPENSE">
              </div>

              <!-- Date & Amount -->
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">თარიღი</label>
                  <input type="date" id="tx-date" class="form-input" value="${today}" required>
                </div>
                <div class="form-group">
                  <label class="form-label">თანხა</label>
                  <input type="text" id="tx-amount" class="form-input" inputmode="decimal" placeholder="0.00" required>
                </div>
              </div>

              <!-- Account -->
              <div class="form-group" id="group-account">
                <label class="form-label" id="label-account">ანგარიში</label>
                <select id="tx-account" class="form-select" required>
                  <option value="">აირჩიეთ ანგარიში...</option>
                  ${accounts.map(a => `<option value="${a.id}" data-currency="${a.currency}">${Components.escapeHtml(a.name)} (${a.currency})</option>`).join('')}
                </select>
              </div>

              <!-- Transfer Destination (Hidden for Income/Expense) -->
              <div id="group-transfer-fields" style="display: none; background-color: var(--color-transfer-subtle); padding: 12px 14px; border-radius: var(--radius-md); margin-bottom: 12px; border: 1px solid rgba(99, 102, 241, 0.15);">
                <div class="form-group" style="margin-bottom: 10px;">
                  <label class="form-label">მიმღები ანგარიში</label>
                  <select id="tx-to-account" class="form-select">
                    <option value="">აირჩიეთ მიმღები ანგარიში...</option>
                    ${accounts.map(a => `<option value="${a.id}" data-currency="${a.currency}">${Components.escapeHtml(a.name)} (${a.currency})</option>`).join('')}
                  </select>
                </div>

                <div id="row-cross-currency" style="display: none;">
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px 12px; align-items: end;">
                    <label class="form-label" id="label-to-amount" style="margin-bottom: 0;">მიღებული თანხა (GEL)</label>
                    <label class="form-label" style="margin-bottom: 0;">საკომისიო (თუ არის)</label>
                    <input type="text" id="tx-to-amount" class="form-input" inputmode="decimal" placeholder="0.00">
                    <input type="text" id="tx-transfer-fee" class="form-input" inputmode="decimal" placeholder="0.00">
                  </div>
                  <div class="form-helper" id="helper-to-amount" style="margin-top: 6px;">
                    მეორე ვალუტაში მიღებული თანხა
                  </div>
                </div>
              </div>

              <!-- Category (Hidden for Transfer) -->
              <div class="form-group" id="group-category" style="margin-bottom: 12px;">
                <label class="form-label" id="label-category">ხარჯის კატეგორია</label>
                <select id="tx-category" class="form-select">
                  <option value="">აირჩიეთ ხარჯის კატეგორია...</option>
                  ${categories.filter(c => c.type === 'EXPENSE').map(c => `<option value="${c.id}">${Components.escapeHtml(c.name)}</option>`).join('')}
                </select>
              </div>

              <!-- Description -->
              <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label">აღწერა / დანიშნულება</label>
                <input type="text" id="tx-description" class="form-input" placeholder="მაგ: სასურსათო მაღაზია, ხელფასი...">
              </div>

              <!-- Optional Bank Tx ID Collapsible -->
              <div style="margin-bottom: 6px;">
                <button type="button" id="btn-toggle-extra-fields" style="background: none; border: none; color: var(--color-primary); font-size: 13px; font-weight: 600; cursor: pointer; padding: 4px 0; display: inline-flex; align-items: center; gap: 6px;">
                  <span id="icon-toggle-extra" style="display: inline-block; transition: transform 0.2s; font-size: 10px;">▶</span>
                  <span>დამატებითი პარამეტრები (საბანკო ID / დოკუმენტის N)</span>
                </button>
                <div id="group-extra-fields" style="display: none; margin-top: 8px;">
                  <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label">დოკუმენტის N / საბანკო ID (არასავალდებულო)</label>
                    <input type="text" id="tx-bank-id" class="form-input" placeholder="მაგ: BOG-TX-101">
                  </div>
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="btn-cancel-tx">გაუქმება</button>
              <button type="submit" class="btn btn-primary" id="btn-save-tx">შენახვა</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function bindTransactionEvents() {
    const state = global.PFApp.state;

    // ფილტრების ცვლილებები
    document.getElementById('tx-filter-search')?.addEventListener('input', (e) => {
      currentFilters.search = e.target.value;
      updateTransactionsView();
    });
    document.getElementById('tx-filter-type')?.addEventListener('change', (e) => {
      currentFilters.type = e.target.value;
      updateTransactionsView();
    });
    document.getElementById('tx-filter-account')?.addEventListener('change', (e) => {
      currentFilters.accountId = e.target.value;
      updateTransactionsView();
    });
    document.getElementById('tx-filter-currency')?.addEventListener('change', (e) => {
      currentFilters.currency = e.target.value;
      updateTransactionsView();
    });
    document.getElementById('tx-filter-category')?.addEventListener('change', (e) => {
      currentFilters.categoryId = e.target.value;
      updateTransactionsView();
    });

    // ახალი ოპერაციის გახსნა
    document.getElementById('btn-open-new-tx')?.addEventListener('click', () => {
      openTransactionModal();
    });

    // Global document listeners (registered once)
    if (!documentListenersBound) {
      documentListenersBound = true;

      // მონიშვნა ჩექბოქსებით
      document.addEventListener('change', (e) => {
        if (e.target.id === 'tx-select-all-checkbox') {
          const filtered = getFilteredTransactions();
          if (e.target.checked) {
            filtered.forEach(t => selectedTxIds.add(t.id));
          } else {
            filtered.forEach(t => selectedTxIds.delete(t.id));
          }
          updateBatchBar();
          updateTransactionsView();
        } else if (e.target.classList.contains('tx-select-checkbox')) {
          const id = e.target.dataset.id;
          if (e.target.checked) {
            selectedTxIds.add(id);
          } else {
            selectedTxIds.delete(id);
          }
          updateBatchBar();
        }
      });

      // Edit & Delete Transaction & Type Switcher delegation
      document.addEventListener('click', (e) => {
        const typeBtn = e.target.closest('.tx-type-btn');
        if (typeBtn) {
          const type = typeBtn.dataset.type;
          if (type) {
            setTransactionModalType(type);
          }
          return;
        }

        const editBtn = e.target.closest('.btn-edit-tx');
        if (editBtn) {
          const id = editBtn.dataset.id;
          const tx = state.transactions.find(t => t.id === id);
          if (tx) {
            openTransactionModal(tx);
          }
        }

        const delBtn = e.target.closest('.btn-delete-tx');
        if (delBtn) {
          const id = delBtn.dataset.id;
          if (confirm('ნამდვილად გსურთ ამ ოპერაციის წაშლა?')) {
            state.deleteTransaction(id).then(() => {
              Components.showToast('ოპერაცია წაიშალა');
              updateTransactionsView();
            });
          }
        }
      });
    }

    // Batch Apply
    document.getElementById('btn-batch-apply')?.addEventListener('click', async () => {
      const catId = document.getElementById('batch-category-select')?.value;
      if (!catId) {
        Components.showToast('გთხოვთ აირჩიოთ კატეგორია', 'error');
        return;
      }
      const ids = Array.from(selectedTxIds);
      const count = await state.batchAssignCategory(ids, catId);
      selectedTxIds.clear();
      Components.showToast(`${count} ოპერაციას წარმატებით მიენიჭა კატეგორია`);
      updateBatchBar();
      updateTransactionsView();
    });

    // Batch Delete
    document.getElementById('btn-batch-delete')?.addEventListener('click', async () => {
      const count = selectedTxIds.size;
      if (count === 0) return;
      if (confirm(`ნამდვილად გსურთ მონიშნული ${count} ოპერაციის წაშლა?`)) {
        const ids = Array.from(selectedTxIds);
        await state.deleteTransactionsBatch(ids);
        selectedTxIds.clear();
        Components.showToast(`${count} ოპერაცია წარმატებით წაიშალა`);
        updateBatchBar();
        updateTransactionsView();
      }
    });

    document.getElementById('btn-batch-clear')?.addEventListener('click', () => {
      selectedTxIds.clear();
      updateBatchBar();
      updateTransactionsView();
    });
  }

  function checkCrossCurrency() {
    const state = global.PFApp.state;
    if (!state) return;
    const fromAccId = document.getElementById('tx-account')?.value;
    const toAccId = document.getElementById('tx-to-account')?.value;
    const fromAcc = state.accounts.find(a => a.id === fromAccId);
    const toAcc = state.accounts.find(a => a.id === toAccId);
    const crossRow = document.getElementById('row-cross-currency');
    const labelToAmount = document.getElementById('label-to-amount');
    const helperToAmount = document.getElementById('helper-to-amount');
    if (crossRow) {
      if (fromAcc && toAcc && fromAcc.currency !== toAcc.currency) {
        crossRow.style.display = 'block';
        if (labelToAmount) {
          labelToAmount.textContent = `მიღებული თანხა (${toAcc.currency})`;
        }
        if (helperToAmount) {
          helperToAmount.textContent = `კონვერტაციით მიღებული ${toAcc.currency}`;
        }
      } else {
        crossRow.style.display = 'none';
      }
    }
  }

  function bindModalEvents() {
    const state = global.PFApp.state;
    if (!state) return;

    // Modal Close
    document.getElementById('btn-close-tx-modal')?.addEventListener('click', () => Components.closeModal('modal-transaction'));
    document.getElementById('btn-cancel-tx')?.addEventListener('click', () => Components.closeModal('modal-transaction'));

    // Type Switcher in Modal
    document.querySelectorAll('.tx-type-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const type = btn.dataset.type;
        if (type) {
          setTransactionModalType(type);
        }
      });
    });

    // Cross-Currency Checker on Account Change
    document.getElementById('tx-account')?.addEventListener('change', checkCrossCurrency);
    document.getElementById('tx-to-account')?.addEventListener('change', checkCrossCurrency);

    // Toggle optional extra fields
    document.getElementById('btn-toggle-extra-fields')?.addEventListener('click', () => {
      const extraGroup = document.getElementById('group-extra-fields');
      const extraIcon = document.getElementById('icon-toggle-extra');
      if (extraGroup) {
        const isHidden = extraGroup.style.display === 'none';
        extraGroup.style.display = isHidden ? 'block' : 'none';
        if (extraIcon) {
          extraIcon.style.transform = isHidden ? 'rotate(90deg)' : 'rotate(0deg)';
        }
      }
    });

    // Save Transaction Form Submit
    document.getElementById('form-transaction')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('btn-save-tx');
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'ინახება...';
      }

      try {
        const id = document.getElementById('tx-id')?.value;
        const type = document.getElementById('tx-type')?.value;
        const date = document.getElementById('tx-date')?.value;
        const amount = document.getElementById('tx-amount')?.value;
        const accountId = document.getElementById('tx-account')?.value;
        const toAccountId = document.getElementById('tx-to-account')?.value;
        const toAmount = document.getElementById('tx-to-amount')?.value;
        const transferFee = document.getElementById('tx-transfer-fee')?.value;
        const categoryId = document.getElementById('tx-category')?.value;
        const description = document.getElementById('tx-description')?.value;
        const bankTxId = document.getElementById('tx-bank-id')?.value;

        const payload = {
          id: id || undefined,
          type,
          date,
          amount,
          accountId,
          toAccountId: type === 'TRANSFER' ? toAccountId : null,
          toAmount: type === 'TRANSFER' && toAmount ? toAmount : undefined,
          transferFee: type === 'TRANSFER' && transferFee ? transferFee : undefined,
          categoryId: type !== 'TRANSFER' ? categoryId : null,
          description,
          bankTxId
        };

        await state.saveTransaction(payload);
        Components.closeModal('modal-transaction');
        Components.showToast(id ? 'ოპერაცია განახლდა' : 'ოპერაცია წარმატებით შეინახა');
        if (global.PFApp.Router && global.PFApp.Router.activeTab === 'transactions') {
          updateTransactionsView();
        }
      } catch (err) {
        alert(err.message);
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = 'შენახვა';
        }
      }
    });
  }

  function ensureTransactionModalMounted() {
    let container = document.getElementById('global-modals');
    if (!container) {
      container = document.createElement('div');
      container.id = 'global-modals';
      document.body.appendChild(container);
    }
    container.innerHTML = renderTransactionModal();
    bindModalEvents();
  }

  function setTransactionModalType(type, selectedCategoryId = null) {
    const txTypeEl = document.getElementById('tx-type');
    if (txTypeEl) txTypeEl.value = type;

    // Button states & vivid styling
    document.querySelectorAll('.tx-type-btn').forEach(btn => {
      const btnType = btn.dataset.type;
      const isActive = btnType === type;
      btn.classList.toggle('active', isActive);
      btn.classList.remove('expense', 'income', 'transfer');
      if (isActive) {
        if (type === 'EXPENSE') {
          btn.classList.add('expense');
          btn.style.backgroundColor = 'var(--color-expense)';
          btn.style.borderColor = 'var(--color-expense)';
          btn.style.color = '#ffffff';
        } else if (type === 'INCOME') {
          btn.classList.add('income');
          btn.style.backgroundColor = 'var(--color-income)';
          btn.style.borderColor = 'var(--color-income)';
          btn.style.color = '#ffffff';
        } else if (type === 'TRANSFER') {
          btn.classList.add('transfer');
          btn.style.backgroundColor = 'var(--color-transfer)';
          btn.style.borderColor = 'var(--color-transfer)';
          btn.style.color = '#ffffff';
        }
      } else {
        btn.style.backgroundColor = 'transparent';
        btn.style.borderColor = 'transparent';
        btn.style.color = 'var(--text-secondary)';
      }
    });

    const groupTransfer = document.getElementById('group-transfer-fields');
    const groupCat = document.getElementById('group-category');
    const labelAccount = document.getElementById('label-account');
    const labelCategory = document.getElementById('label-category');

    if (groupTransfer) {
      groupTransfer.style.display = (type === 'TRANSFER') ? 'block' : 'none';
      if (type === 'TRANSFER') {
        checkCrossCurrency();
      }
    }
    if (groupCat) groupCat.style.display = (type === 'TRANSFER') ? 'none' : 'block';
    if (labelAccount) {
      if (type === 'TRANSFER') labelAccount.textContent = 'გადამრიცხველი ანგარიში';
      else if (type === 'INCOME') labelAccount.textContent = 'ჩარიცხვის ანგარიში';
      else labelAccount.textContent = 'ანგარიში';
    }
    if (labelCategory) {
      labelCategory.textContent = (type === 'INCOME') ? 'შემოსავლის კატეგორია' : 'ხარჯის კატეგორია';
    }

    // Update categories dropdown dynamically
    const catSelect = document.getElementById('tx-category');
    if (catSelect && global.PFApp && global.PFApp.state) {
      const state = global.PFApp.state;
      const allCategories = state.categories ? state.categories.filter(c => !c.isArchived) : [];
      const filteredCategories = allCategories.filter(c => c.type === type);

      const placeholderText = type === 'INCOME' ? 'აირჩიეთ შემოსავლის კატეგორია...' : 'აირჩიეთ ხარჯის კატეგორია...';
      let optionsHtml = `<option value="">${placeholderText}</option>`;
      filteredCategories.forEach(c => {
        const isSel = selectedCategoryId && c.id === selectedCategoryId;
        optionsHtml += `<option value="${c.id}" ${isSel ? 'selected' : ''}>${Components.escapeHtml(c.name)}</option>`;
      });

      // Retain category if selectedCategoryId exists but was not in filtered list
      if (selectedCategoryId && !filteredCategories.some(c => c.id === selectedCategoryId)) {
        const orphanCat = allCategories.find(c => c.id === selectedCategoryId);
        if (orphanCat) {
          optionsHtml += `<option value="${orphanCat.id}" selected>${Components.escapeHtml(orphanCat.name)} (${orphanCat.type === 'INCOME' ? 'შემოსავალი' : 'ხარჯი'})</option>`;
        }
      }

      catSelect.innerHTML = optionsHtml;
      if (selectedCategoryId) {
        catSelect.value = selectedCategoryId;
      }
    }
  }

  function updateModalTypeFields(type) {
    setTransactionModalType(type);
  }

  function openTransactionModal(existingTx = null) {
    const state = global.PFApp.state;
    if (!state) return;

    const activeAccounts = state.accounts ? state.accounts.filter(a => !a.isArchived) : [];
    if (activeAccounts.length === 0) {
      if (confirm('ოპერაციის დასამატებლად ჯერ საჭიროა საბანკო ან ნაღდი ანგარიშის შექმნა.\n\nგსურთ ანგარიშების გვერდზე გადასვლა?')) {
        if (global.PFApp.Router) {
          global.PFApp.Router.navigateTo('accounts');
          setTimeout(() => {
            if (global.PFApp.AccountsUI && typeof global.PFApp.AccountsUI.openNewModal === 'function') {
              global.PFApp.AccountsUI.openNewModal();
            }
          }, 150);
        }
      }
      return;
    }

    // მოდლის აწყობა და DOM-ში ჩასმა
    ensureTransactionModalMounted();

    editingTxId = existingTx ? existingTx.id : null;
    const title = document.getElementById('modal-tx-title');
    if (title) {
      title.textContent = existingTx ? 'ოპერაციის რედაქტირება' : 'ახალი ოპერაცია';
    }

    const type = existingTx ? existingTx.type : 'EXPENSE';
    const txIdEl = document.getElementById('tx-id');
    const txTypeEl = document.getElementById('tx-type');
    const txDateEl = document.getElementById('tx-date');
    const txAmountEl = document.getElementById('tx-amount');
    const txAccountEl = document.getElementById('tx-account');
    const txToAccountEl = document.getElementById('tx-to-account');
    const txToAmountEl = document.getElementById('tx-to-amount');
    const txTransferFeeEl = document.getElementById('tx-transfer-fee');
    const txCategoryEl = document.getElementById('tx-category');
    const txDescriptionEl = document.getElementById('tx-description');
    const txBankIdEl = document.getElementById('tx-bank-id');

    if (txIdEl) txIdEl.value = existingTx ? existingTx.id : '';
    if (txTypeEl) txTypeEl.value = type;
    if (txDateEl) txDateEl.value = existingTx ? existingTx.date : Models.getLocalDateString();
    if (txAmountEl) txAmountEl.value = existingTx ? (existingTx.amount / 100).toFixed(2) : '';
    if (txAccountEl) txAccountEl.value = existingTx ? existingTx.accountId : (activeAccounts[0]?.id || '');
    if (txToAccountEl) txToAccountEl.value = existingTx && existingTx.toAccountId ? existingTx.toAccountId : (activeAccounts[1]?.id || '');
    if (txToAmountEl) txToAmountEl.value = existingTx && existingTx.toAmount ? (existingTx.toAmount / 100).toFixed(2) : '';
    if (txTransferFeeEl) txTransferFeeEl.value = existingTx && existingTx.transferFee ? (existingTx.transferFee / 100).toFixed(2) : '';
    if (txCategoryEl) txCategoryEl.value = existingTx && existingTx.categoryId ? existingTx.categoryId : '';
    if (txDescriptionEl) txDescriptionEl.value = existingTx ? (existingTx.description || '') : '';
    if (txBankIdEl) txBankIdEl.value = existingTx ? (existingTx.bankTxId || '') : '';

    const extraGroup = document.getElementById('group-extra-fields');
    const extraIcon = document.getElementById('icon-toggle-extra');
    if (existingTx && existingTx.bankTxId) {
      if (extraGroup) extraGroup.style.display = 'block';
      if (extraIcon) extraIcon.style.transform = 'rotate(90deg)';
    } else {
      if (extraGroup) extraGroup.style.display = 'none';
      if (extraIcon) extraIcon.style.transform = 'rotate(0deg)';
    }

    setTransactionModalType(type, existingTx ? existingTx.categoryId : null);
    checkCrossCurrency();
    Components.openModal('modal-transaction');

    setTimeout(() => {
      document.getElementById('tx-amount')?.focus();
    }, 80);
  }

  function updateTransactionsView() {
    const container = document.getElementById('transactions-list-container');
    if (container) {
      container.innerHTML = renderTransactionListItems();
    }
  }

  function updateBatchBar() {
    const bar = document.getElementById('batch-category-bar');
    const count = document.getElementById('batch-selected-count');
    if (bar && count) {
      count.textContent = selectedTxIds.size;
      bar.style.display = selectedTxIds.size > 0 ? 'flex' : 'none';
    }
  }

  const TransactionsUI = {
    render: renderTransactions,
    openNewModal: () => openTransactionModal(null)
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TransactionsUI;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.TransactionsUI = TransactionsUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
