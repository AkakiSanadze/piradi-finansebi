/**
 * პირადი ფინანსები - Budgets UI View & Management
 */
(function (global) {
  'use strict';

  const Money = global.PFApp.Money;
  const Components = global.PFApp.Components;
  const Models = global.PFApp.Models;

  let selectedMonth = '';
  let documentClickBound = false;

  function initCurrentMonth() {
    if (!selectedMonth) {
      const today = new Date();
      selectedMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    }
  }

  function renderBudgets() {
    const state = global.PFApp.state;
    const container = document.getElementById('tab-budgets');
    if (!container || !state) return;

    initCurrentMonth();

    const statuses = state.getBudgetStatuses(selectedMonth);
    const expenseCategories = state.categories.filter(c => c.type === 'EXPENSE' && !c.isArchived);

    // დაჯამება
    let totalLimitGEL = 0;
    let totalSpentGEL = 0;
    let totalLimitUSD = 0;
    let totalSpentUSD = 0;

    for (const b of statuses) {
      if (b.currency === 'GEL') {
        totalLimitGEL += b.limitAmount;
        totalSpentGEL += b.spent;
      } else if (b.currency === 'USD') {
        totalLimitUSD += b.limitAmount;
        totalSpentUSD += b.spent;
      }
    }

    container.innerHTML = `
      <div class="card" style="margin-bottom: 20px;">
        <div class="card-header" style="flex-wrap: wrap; gap: 12px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <h2 class="card-title">ყოველთვიური ბიუჯეტები</h2>
            <input type="month" id="budget-month-selector" class="form-input" value="${selectedMonth}" style="width: auto; min-height: 38px; padding: 4px 10px;">
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-secondary btn-sm" id="btn-copy-budgets" title="წინა თვის ბიუჯეტების გადმოტანა">
              ${Components.renderIcon('copy', 16)} წინა თვიდან კოპირება
            </button>
            <button class="btn btn-primary btn-sm" id="btn-add-budget">
              ${Components.renderIcon('plus', 16)} ბიუჯეტის დამატება
            </button>
          </div>
        </div>

        <!-- Month Summary Stats -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-top: 10px;">
          <div style="background-color: var(--currency-gel-subtle); padding: 12px; border-radius: var(--radius-md);">
            <div style="font-size: 12px; color: var(--currency-gel); font-weight: 600;">GEL ბიუჯეტის ჯამი</div>
            <div style="font-size: 18px; font-weight: 800; color: var(--text-primary);">
              ${Money.format(totalSpentGEL, 'GEL')} / ${Money.format(totalLimitGEL, 'GEL')}
            </div>
          </div>
          <div style="background-color: var(--currency-usd-subtle); padding: 12px; border-radius: var(--radius-md);">
            <div style="font-size: 12px; color: var(--currency-usd); font-weight: 600;">USD ბიუჯეტის ჯამი</div>
            <div style="font-size: 18px; font-weight: 800; color: var(--text-primary);">
              ${Money.format(totalSpentUSD, 'USD')} / ${Money.format(totalLimitUSD, 'USD')}
            </div>
          </div>
        </div>
      </div>

      <!-- Budget Cards List -->
      <div style="display: flex; flex-direction: column; gap: 16px;">
        ${statuses.length === 0 ? `
          <div class="card" style="text-align: center; padding: 40px; color: var(--text-muted);">
            ${Components.renderIcon('pie-chart', 36)}
            <div style="margin-top: 10px; font-weight: 600;">${selectedMonth} თვისთვის ბიუჯეტები არ არის განსაზღვრული</div>
            <div style="margin-top: 8px;">
              <button class="btn btn-primary btn-sm" id="btn-empty-add-budget">+ ბიუჯეტის დამატება</button>
              <button class="btn btn-secondary btn-sm" id="btn-empty-copy-budgets" style="margin-left: 6px;">წინა თვიდან კოპირება</button>
            </div>
          </div>
        ` : statuses.map(b => renderBudgetCard(b)).join('')}
      </div>

      <!-- Add/Edit Budget Modal -->
      ${renderBudgetModal(expenseCategories)}
    `;

    bindBudgetEvents();
  }

  function renderBudgetCard(b) {
    const fillClass = b.isOver ? 'danger' : (b.percent > 75 ? 'warning' : 'normal');

    return `
      <div class="card" style="margin-bottom: 0;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="width: 14px; height: 14px; border-radius: 50%; background-color: ${b.categoryColor}; flex-shrink: 0;"></span>
            <div>
              <div style="font-size: 16px; font-weight: 700; color: var(--text-primary);">
                ${Components.escapeHtml(b.categoryName)}
              </div>
              <div style="font-size: 12.5px; color: var(--text-muted); margin-top: 2px;">
                ლიმიტი: ${Money.format(b.limitAmount, b.currency)} • დახარჯული: ${Money.format(b.spent, b.currency)}
              </div>
            </div>
          </div>

          <div style="display: flex; align-items: center; gap: 6px;">
            <span class="badge ${b.currency === 'USD' ? 'badge-usd' : 'badge-gel'}">${b.currency}</span>
            <button class="btn-icon btn-edit-budget" data-id="${b.id}" title="რედაქტირება" style="width: 32px; height: 32px; min-width: 32px; min-height: 32px;">
              ${Components.renderIcon('edit', 14)}
            </button>
            <button class="btn-icon btn-delete-budget" data-id="${b.id}" title="წაშლა" style="width: 32px; height: 32px; min-width: 32px; min-height: 32px; color: var(--color-expense);">
              ${Components.renderIcon('trash', 14)}
            </button>
          </div>
        </div>

        <div class="progress-track" style="height: 10px; margin-top: 14px;">
          <div class="progress-fill ${fillClass}" style="width: ${Math.min(100, b.percent)}%;"></div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px; font-size: 12.5px;">
          <span style="font-weight: 600; color: ${b.isOver ? 'var(--color-expense)' : 'var(--text-secondary)'};">
            ${b.isOver ? `⚠️ გადაჭარბებულია ${Money.format(b.spent - b.limitAmount, b.currency)}-ით` : `დარჩენილია: ${Money.format(b.remaining, b.currency)}`}
          </span>
          <span style="font-weight: 700; color: var(--text-muted);">${b.percent}%</span>
        </div>
      </div>
    `;
  }

  function renderBudgetModal(expenseCategories) {
    return `
      <div id="modal-budget" class="modal-overlay">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3 class="modal-title" id="modal-budget-title">ბიუჯეტის დამატება</h3>
            <button class="modal-close" id="btn-close-budget-modal">${Components.renderIcon('x', 20)}</button>
          </div>

          <form id="form-budget">
            <div class="modal-body">
              <input type="hidden" id="budget-id" value="">

              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">თვე</label>
                  <input type="month" id="budget-form-month" class="form-input" value="${selectedMonth}" required>
                </div>
                <div class="form-group">
                  <label class="form-label">ვალუტა</label>
                  <select id="budget-currency" class="form-select">
                    <option value="GEL">ლარი (GEL)</option>
                    <option value="USD">აშშ დოლარი (USD)</option>
                  </select>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">ხარჯის კატეგორია</label>
                <select id="budget-category" class="form-select" required>
                  <option value="">აირჩიეთ კატეგორია...</option>
                  ${expenseCategories.map(c => `<option value="${c.id}">${Components.escapeHtml(c.name)}</option>`).join('')}
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">თვიური ლიმიტი</label>
                <input type="text" id="budget-limit" class="form-input" inputmode="decimal" placeholder="0.00" required>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="btn-cancel-budget">გაუქმება</button>
              <button type="submit" class="btn btn-primary" id="btn-save-budget">შენახვა</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function bindBudgetEvents() {
    const state = global.PFApp.state;

    // თვის შეცვლა
    document.getElementById('budget-month-selector')?.addEventListener('change', (e) => {
      selectedMonth = e.target.value;
      renderBudgets();
    });

    // კოპირება
    const handleCopy = async () => {
      try {
        const count = await state.copyBudgetsFromPreviousMonth(selectedMonth);
        if (count > 0) {
          Components.showToast(`გადმოკოპირდა ${count} ბიუჯეტი`);
        } else {
          Components.showToast('ყველა ბიუჯეტი უკვე არსებობს მიმდინარე თვეში', 'warning');
        }
        renderBudgets();
      } catch (err) {
        Components.showToast(err.message, 'error');
      }
    };
    document.getElementById('btn-copy-budgets')?.addEventListener('click', handleCopy);
    document.getElementById('btn-empty-copy-budgets')?.addEventListener('click', handleCopy);

    // ბიუჯეტის დამატება
    const openAdd = () => openBudgetModal(null);
    document.getElementById('btn-add-budget')?.addEventListener('click', openAdd);
    document.getElementById('btn-empty-add-budget')?.addEventListener('click', openAdd);

    document.getElementById('btn-close-budget-modal')?.addEventListener('click', () => Components.closeModal('modal-budget'));
    document.getElementById('btn-cancel-budget')?.addEventListener('click', () => Components.closeModal('modal-budget'));

    // რედაქტირება და წაშლა (registered once)
    if (!documentClickBound) {
      documentClickBound = true;
      document.addEventListener('click', (e) => {
        const editBtn = e.target.closest('.btn-edit-budget');
        if (editBtn) {
          const id = editBtn.dataset.id;
          const b = state.budgets.find(item => item.id === id);
          if (b) openBudgetModal(b);
        }

        const delBtn = e.target.closest('.btn-delete-budget');
        if (delBtn) {
          const id = delBtn.dataset.id;
          if (confirm('ნამდვილად გსურთ ბიუჯეტის წაშლა?')) {
            state.deleteBudget(id).then(() => {
              Components.showToast('ბიუჯეტი წაიშალა');
              renderBudgets();
            });
          }
        }
      });
    }

    // ფორმის გაგზავნა
    document.getElementById('form-budget')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('btn-save-budget');
      saveBtn.disabled = true;

      try {
        const id = document.getElementById('budget-id').value;
        const month = document.getElementById('budget-form-month').value;
        const categoryId = document.getElementById('budget-category').value;
        const currency = document.getElementById('budget-currency').value;
        const limitAmount = document.getElementById('budget-limit').value;

        await state.saveBudget({
          id: id || undefined,
          month,
          categoryId,
          currency,
          limitAmount
        });

        Components.closeModal('modal-budget');
        Components.showToast('ბიუჯეტი წარმატებით შეინახა');
        selectedMonth = month;
        renderBudgets();
      } catch (err) {
        alert(err.message);
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  function openBudgetModal(existing = null) {
    document.getElementById('modal-budget-title').textContent = existing ? 'ბიუჯეტის რედაქტირება' : 'ბიუჯეტის დამატება';
    document.getElementById('budget-id').value = existing ? existing.id : '';
    document.getElementById('budget-form-month').value = existing ? existing.month : selectedMonth;
    document.getElementById('budget-category').value = existing ? existing.categoryId : '';
    document.getElementById('budget-currency').value = existing ? existing.currency : 'GEL';
    document.getElementById('budget-limit').value = existing ? (existing.limitAmount / 100).toFixed(2) : '';

    Components.openModal('modal-budget');
  }

  const BudgetsUI = {
    render: renderBudgets
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BudgetsUI;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.BudgetsUI = BudgetsUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
