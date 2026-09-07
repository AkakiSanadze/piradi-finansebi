/**
 * პირადი ფინანსები - Savings Goals UI View & Management
 */
(function (global) {
  'use strict';

  const Money = global.PFApp.Money;
  const Components = global.PFApp.Components;

  let activeGoalForLog = null;
  let documentClickBound = false;

  function renderGoals() {
    const state = global.PFApp.state;
    const container = document.getElementById('tab-goals');
    if (!container || !state) return;

    const goals = state.goals;

    container.innerHTML = `
      <div class="card" style="margin-bottom: 20px;">
        <div class="card-header">
          <h2 class="card-title">დანაზოგის მიზნები</h2>
          <button class="btn btn-primary btn-sm" id="btn-add-goal">
            ${Components.renderIcon('plus', 16)} ახალი მიზანი
          </button>
        </div>

        <!-- Explanatory Note -->
        <div style="background-color: var(--color-primary-subtle); border-left: 4px solid var(--color-primary); padding: 12px 16px; border-radius: var(--radius-md); font-size: 13.5px; color: var(--text-secondary); line-height: 1.5;">
          <strong>💡 მნიშვნელოვანი წესი:</strong> მიზნისთვის თანხის დამატება ან შემცირება ცვლის <strong>მხოლოდ მიზნის პროგრესს</strong>. ის <strong>არ ცვლის</strong> საბანკო ანგარიშის ნაშთს და არ ქმნის შემოსავალს ან ხარჯს. რეალური ფინანსური მოძრაობა აღირიცხება ცალკე ოპერაციით.
        </div>
      </div>

      <!-- Goals Grid -->
      <div class="balances-grid" style="grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));">
        ${goals.length === 0 ? `
          <div class="card" style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted);">
            ${Components.renderIcon('target', 36)}
            <div style="margin-top: 10px; font-weight: 600;">დანაზოგის მიზნები არ არის დამატებული</div>
            <div style="margin-top: 8px;">
              <button class="btn btn-primary btn-sm" id="btn-empty-add-goal">+ პირველი მიზნის შექმნა</button>
            </div>
          </div>
        ` : goals.map(g => renderGoalCard(g)).join('')}
      </div>

      <!-- Add/Edit Goal Modal -->
      ${renderGoalModal()}

      <!-- Goal Progress Log Modal -->
      ${renderGoalLogModal()}
    `;

    bindGoalEvents();
  }

  function renderGoalCard(g) {
    const percent = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
    const remaining = Math.max(0, g.targetAmount - g.currentAmount);

    return `
      <div class="card" style="margin-bottom: 0; display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start;">
            <div>
              <div style="font-size: 17px; font-weight: 700; color: var(--text-primary);">
                ${Components.escapeHtml(g.title)}
              </div>
              ${g.deadline ? `<div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">ვადა: ${g.deadline}</div>` : ''}
            </div>
            <span class="badge ${g.currency === 'USD' ? 'badge-usd' : 'badge-gel'}">${g.currency}</span>
          </div>

          <div style="margin: 16px 0 10px 0;">
            <div style="display: flex; justify-content: space-between; align-items: baseline;">
              <span style="font-size: 22px; font-weight: 800; color: var(--text-primary);">
                ${Money.format(g.currentAmount, g.currency)}
              </span>
              <span style="font-size: 13.5px; color: var(--text-muted); font-weight: 600;">
                მიზანი: ${Money.format(g.targetAmount, g.currency)}
              </span>
            </div>

            <div class="progress-track" style="height: 10px; margin-top: 8px;">
              <div class="progress-fill normal" style="width: ${percent}%;"></div>
            </div>

            <div style="display: flex; justify-content: space-between; font-size: 12px; color: var(--text-muted); margin-top: 4px;">
              <span>პროგრესი: ${percent}%</span>
              <span>დარჩა: ${Money.format(remaining, g.currency)}</span>
            </div>
          </div>

          ${g.notes ? `<div style="font-size: 12.5px; color: var(--text-secondary); margin-bottom: 12px;">${Components.escapeHtml(g.notes)}</div>` : ''}
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px dashed var(--border-color); padding-top: 12px; margin-top: 8px;">
          <div style="display: flex; gap: 6px;">
            <button class="btn btn-primary btn-sm btn-goal-deposit" data-id="${g.id}">+ შენატანი</button>
            <button class="btn btn-secondary btn-sm btn-goal-withdraw" data-id="${g.id}">- გამოტანა</button>
          </div>

          <div style="display: flex; gap: 4px;">
            <button class="btn-icon btn-edit-goal" data-id="${g.id}" title="რედაქტირება" style="width: 32px; height: 32px; min-width: 32px; min-height: 32px;">
              ${Components.renderIcon('edit', 14)}
            </button>
            <button class="btn-icon btn-delete-goal" data-id="${g.id}" title="წაშლა" style="width: 32px; height: 32px; min-width: 32px; min-height: 32px; color: var(--color-expense);">
              ${Components.renderIcon('trash', 14)}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderGoalModal() {
    return `
      <div id="modal-goal" class="modal-overlay">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3 class="modal-title" id="modal-goal-title">ახალი მიზანი</h3>
            <button class="modal-close" id="btn-close-goal-modal">${Components.renderIcon('x', 20)}</button>
          </div>

          <form id="form-goal">
            <div class="modal-body">
              <input type="hidden" id="goal-id" value="">

              <div class="form-group">
                <label class="form-label">მიზნის დასახელება</label>
                <input type="text" id="goal-title" class="form-input" placeholder="მაგ: მოგზაურობა, უსაფრთხოების ბალიში, ავტომობილი..." required>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">სამიზნე თანხა</label>
                  <input type="text" id="goal-target" class="form-input" inputmode="decimal" placeholder="0.00" required>
                </div>

                <div class="form-group">
                  <label class="form-label">ვალუტა</label>
                  <select id="goal-currency" class="form-select">
                    <option value="GEL">ლარი (GEL)</option>
                    <option value="USD">აშშ დოლარი (USD)</option>
                  </select>
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">უკვე დაგროვილი თანხა (თუ გაქვთ)</label>
                  <input type="text" id="goal-current" class="form-input" inputmode="decimal" placeholder="0.00">
                </div>

                <div class="form-group">
                  <label class="form-label">ვადა (არასავალდებულო)</label>
                  <input type="date" id="goal-deadline" class="form-input">
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">შენიშვნა</label>
                <input type="text" id="goal-notes" class="form-input" placeholder="მაგ: დანაზოგი წლის ბოლომდე">
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="btn-cancel-goal">გაუქმება</button>
              <button type="submit" class="btn btn-primary" id="btn-save-goal">შენახვა</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function renderGoalLogModal() {
    return `
      <div id="modal-goal-log" class="modal-overlay">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3 class="modal-title" id="modal-goal-log-title">მიზნის პროგრესის ჩანაწერი</h3>
            <button class="modal-close" id="btn-close-log-modal">${Components.renderIcon('x', 20)}</button>
          </div>

          <form id="form-goal-log">
            <div class="modal-body">
              <input type="hidden" id="log-goal-id" value="">
              <input type="hidden" id="log-type" value="DEPOSIT">

              <div style="background-color: var(--bg-surface); padding: 10px 14px; border-radius: var(--radius-md); font-size: 13px; color: var(--text-secondary); margin-bottom: 14px;">
                შენიშვნა: ეს ჩანაწერი მხოლოდ მიზნის პროგრესს ცვლის და არ ეხება თქვენი საბანკო ანგარიშის რეალურ ნაშთს.
              </div>

              <div class="form-group">
                <label class="form-label" id="label-log-amount">შესატანი თანხა</label>
                <input type="text" id="log-amount" class="form-input" inputmode="decimal" placeholder="0.00" required>
              </div>

              <div class="form-group">
                <label class="form-label">აღწერა / შენიშვნა (არასავალდებულო)</label>
                <input type="text" id="log-note" class="form-input" placeholder="მაგ: ხელფასიდან შენატანი">
              </div>

              <!-- Log History -->
              <div style="margin-top: 16px;">
                <h4 style="font-size: 13.5px; font-weight: 600; color: var(--text-secondary); margin-bottom: 8px;">წინა ჩანაწერები</h4>
                <div id="goal-history-list" style="max-height: 140px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; font-size: 12.5px;">
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="btn-cancel-log">გაუქმება</button>
              <button type="submit" class="btn btn-primary" id="btn-save-log">ჩაწერა</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function bindGoalEvents() {
    const state = global.PFApp.state;

    const openAdd = () => openGoalModal(null);
    document.getElementById('btn-add-goal')?.addEventListener('click', openAdd);
    document.getElementById('btn-empty-add-goal')?.addEventListener('click', openAdd);

    document.getElementById('btn-close-goal-modal')?.addEventListener('click', () => Components.closeModal('modal-goal'));
    document.getElementById('btn-cancel-goal')?.addEventListener('click', () => Components.closeModal('modal-goal'));

    document.getElementById('btn-close-log-modal')?.addEventListener('click', () => Components.closeModal('modal-goal-log'));
    document.getElementById('btn-cancel-log')?.addEventListener('click', () => Components.closeModal('modal-goal-log'));

    // შენატანი / გამოტანა (registered once)
    if (!documentClickBound) {
      documentClickBound = true;
      document.addEventListener('click', (e) => {
        const depBtn = e.target.closest('.btn-goal-deposit');
        if (depBtn) {
          const id = depBtn.dataset.id;
          openGoalLogModal(id, 'DEPOSIT');
        }

        const withBtn = e.target.closest('.btn-goal-withdraw');
        if (withBtn) {
          const id = withBtn.dataset.id;
          openGoalLogModal(id, 'WITHDRAW');
        }

        const editBtn = e.target.closest('.btn-edit-goal');
        if (editBtn) {
          const id = editBtn.dataset.id;
          const g = state.goals.find(item => item.id === id);
          if (g) openGoalModal(g);
        }

        const delBtn = e.target.closest('.btn-delete-goal');
        if (delBtn) {
          const id = delBtn.dataset.id;
          if (confirm('ნამდვილად გსურთ ამ მიზნის წაშლა?')) {
            state.deleteGoal(id).then(() => {
              Components.showToast('მიზანი წაიშალა');
              renderGoals();
            });
          }
        }
      });
    }

    // მიზნის შენახვა
    document.getElementById('form-goal')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('btn-save-goal');
      saveBtn.disabled = true;

      try {
        const id = document.getElementById('goal-id').value;
        const title = document.getElementById('goal-title').value;
        const targetAmount = document.getElementById('goal-target').value;
        const currency = document.getElementById('goal-currency').value;
        const currentAmount = document.getElementById('goal-current').value;
        const deadline = document.getElementById('goal-deadline').value;
        const notes = document.getElementById('goal-notes').value;

        await state.saveGoal({
          id: id || undefined,
          title,
          targetAmount,
          currency,
          currentAmount: currentAmount || 0,
          deadline: deadline || null,
          notes
        });

        Components.closeModal('modal-goal');
        Components.showToast('მიზანი წარმატებით შეინახა');
        renderGoals();
      } catch (err) {
        alert(err.message);
      } finally {
        saveBtn.disabled = false;
      }
    });

    // ლოგის შენახვა
    document.getElementById('form-goal-log')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('btn-save-log');
      saveBtn.disabled = true;

      try {
        const goalId = document.getElementById('log-goal-id').value;
        const type = document.getElementById('log-type').value;
        const amount = document.getElementById('log-amount').value;
        const note = document.getElementById('log-note').value;

        await state.addGoalLog(goalId, amount, type, note);

        Components.closeModal('modal-goal-log');
        Components.showToast(type === 'DEPOSIT' ? 'შენატანი ჩაიწერა' : 'გამოტანა ჩაიწერა');
        renderGoals();
      } catch (err) {
        alert(err.message);
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  function openGoalModal(existing = null) {
    document.getElementById('modal-goal-title').textContent = existing ? 'მიზნის რედაქტირება' : 'ახალი მიზანი';
    document.getElementById('goal-id').value = existing ? existing.id : '';
    document.getElementById('goal-title').value = existing ? existing.title : '';
    document.getElementById('goal-target').value = existing ? (existing.targetAmount / 100).toFixed(2) : '';
    document.getElementById('goal-currency').value = existing ? existing.currency : 'GEL';
    document.getElementById('goal-current').value = existing ? (existing.currentAmount / 100).toFixed(2) : '';
    document.getElementById('goal-deadline').value = existing && existing.deadline ? existing.deadline : '';
    document.getElementById('goal-notes').value = existing ? (existing.notes || '') : '';

    Components.openModal('modal-goal');
  }

  function openGoalLogModal(goalId, type = 'DEPOSIT') {
    const state = global.PFApp.state;
    const goal = state.goals.find(g => g.id === goalId);
    if (!goal) return;

    document.getElementById('log-goal-id').value = goalId;
    document.getElementById('log-type').value = type;
    document.getElementById('modal-goal-log-title').textContent = type === 'DEPOSIT' ? `შენატანი: ${goal.title}` : `გამოტანა: ${goal.title}`;
    document.getElementById('label-log-amount').textContent = type === 'DEPOSIT' ? `შესატანი თანხა (${goal.currency})` : `გამოსატანი თანხა (${goal.currency})`;
    document.getElementById('log-amount').value = '';
    document.getElementById('log-note').value = '';

    const historyContainer = document.getElementById('goal-history-list');
    if (historyContainer) {
      const logs = goal.logs || [];
      if (logs.length === 0) {
        historyContainer.innerHTML = `<span style="color: var(--text-muted);">ჩანაწერები არ არის</span>`;
      } else {
        historyContainer.innerHTML = logs.slice().reverse().map(l => `
          <div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--border-color); padding: 4px 0;">
            <span>${l.date} • ${Components.escapeHtml(l.note || (l.type === 'DEPOSIT' ? 'შენატანი' : 'გამოტანა'))}</span>
            <span style="font-weight: 600; color: ${l.type === 'DEPOSIT' ? 'var(--color-income)' : 'var(--color-expense)'};">
              ${l.type === 'DEPOSIT' ? '+' : '-'}${Money.format(l.amount, goal.currency)}
            </span>
          </div>
        `).join('');
      }
    }

    Components.openModal('modal-goal-log');
  }

  const GoalsUI = {
    render: renderGoals
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GoalsUI;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.GoalsUI = GoalsUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
