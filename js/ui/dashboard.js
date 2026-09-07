/**
 * პირადი ფინანსები - Dashboard UI View
 */
(function (global) {
  'use strict';

  const Money = global.PFApp.Money;
  const Components = global.PFApp.Components;

  function renderDashboard() {
    const state = global.PFApp.state;
    const container = document.getElementById('tab-dashboard');
    if (!container || !state) return;

    const today = new Date();
    const curYear = today.getFullYear();
    const curMonth = String(today.getMonth() + 1).padStart(2, '0');
    const monthStr = `${curYear}-${curMonth}`;

    // 1. ნაშთები და თვის მაჩვენებლები
    const balances = state.getTotalBalances();
    const monthTotals = state.getMonthTotals(monthStr);

    // 2. ხარჯების განაწილება კატეგორიებით (GEL და USD)
    const gelCatExpenses = state.getMonthCategoryExpenses(monthStr, 'GEL');
    const usdCatExpenses = state.getMonthCategoryExpenses(monthStr, 'USD');

    // 3. ბიუჯეტები
    const budgetStatuses = state.getBudgetStatuses(monthStr);

    // 4. მიზნები
    const goals = state.goals;

    // 5. ბოლო ოპერაციები (5 ცალი)
    const recentTx = state.transactions.filter(t => !t.isArchived).slice(0, 5);

    const categoriesMap = new Map(state.categories.map(c => [c.id, c]));
    const accountsMap = new Map(state.accounts.map(a => [a.id, a]));

    let html = `
      <!-- Privacy Banner -->
      <div class="privacy-banner">
        <span class="privacy-banner-icon">${Components.renderIcon('shield-check', 22)}</span>
        <div>
          <strong>100% პრივატული და ლოკალური:</strong> მონაცემები ინახება მხოლოდ თქვენს მოწყობილობაზე. არანაირი სერვერი ან თვალთვალი. ბრაუზერის გასუფთავებისას მონაცემების დასაცავად რეგულარულად ჩამოტვირთეთ <strong>სარეზერვო ასლი</strong>.
        </div>
      </div>

      <!-- Balances Grid -->
      <div class="balances-grid">
        <div class="balance-card gel">
          <div class="balance-card-currency">სრული ნაშთი (GEL)</div>
          <div class="balance-card-amount">${Money.format(balances.GEL, 'GEL')}</div>
          <div class="balance-card-stats">
            <div class="stat-item">
              <span class="stat-label">თვის შემოსავალი</span>
              <span class="stat-val-income">+${Money.format(monthTotals.GEL.income, 'GEL')}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">თვის ხარჯი</span>
              <span class="stat-val-expense">-${Money.format(monthTotals.GEL.expense, 'GEL')}</span>
            </div>
          </div>
        </div>

        <div class="balance-card usd">
          <div class="balance-card-currency">სრული ნაშთი (USD)</div>
          <div class="balance-card-amount">${Money.format(balances.USD, 'USD')}</div>
          <div class="balance-card-stats">
            <div class="stat-item">
              <span class="stat-label">თვის შემოსავალი</span>
              <span class="stat-val-income">+${Money.format(monthTotals.USD.income, 'USD')}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">თვის ხარჯი</span>
              <span class="stat-val-expense">-${Money.format(monthTotals.USD.expense, 'USD')}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Main Dashboard Grid -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px;">
        
        <!-- ხარჯების კატეგორიები (GEL) -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">ხარჯების განაწილება (${curMonth}/${curYear})</h2>
            <span class="badge badge-gel">GEL</span>
          </div>
          <div class="card-body">
            ${renderCategoryBreakdown(gelCatExpenses, monthTotals.GEL.expense, categoriesMap, 'GEL')}
          </div>
        </div>

        <!-- ყოველთვიური ბიუჯეტები -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">ბიუჯეტების მდგომარეობა</h2>
            <button class="btn btn-secondary btn-sm" data-tab="budgets">მართვა</button>
          </div>
          <div class="card-body">
            ${renderBudgetsPreview(budgetStatuses)}
          </div>
        </div>

        <!-- დანაზოგის მიზნები -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">დანაზოგის მიზნები</h2>
            <button class="btn btn-secondary btn-sm" data-tab="goals">ყველა მიზანი</button>
          </div>
          <div class="card-body">
            ${renderGoalsPreview(goals)}
          </div>
        </div>

        <!-- ბოლო ოპერაციები -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">ბოლო ოპერაციები</h2>
            <button class="btn btn-secondary btn-sm" data-tab="transactions">ყველას ნახვა</button>
          </div>
          <div class="card-body">
            ${renderRecentTransactions(recentTx, categoriesMap, accountsMap)}
          </div>
        </div>

      </div>
    `;

    container.innerHTML = html;
  }

  function renderCategoryBreakdown(catExpenses, totalExpense, categoriesMap, currency) {
    const entries = Object.entries(catExpenses).filter(([_, amount]) => amount > 0);
    if (entries.length === 0) {
      return `<div style="text-align:center; padding: 24px 0; color: var(--text-muted);">მიმდინარე თვეში ხარჯები არ არის</div>`;
    }

    // დავალაგოთ კლებადობით
    entries.sort((a, b) => b[1] - a[1]);

    return `
      <div style="display: flex; flex-direction: column; gap: 12px;">
        ${entries.map(([catId, amount]) => {
          const cat = categoriesMap.get(catId) || { name: 'სხვადასხვა', color: '#64748b', icon: 'tag' };
          const percent = totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0;
          return `
            <div>
              <div style="display: flex; justify-content: space-between; align-items: center; font-size: 13.5px; font-weight: 500; margin-bottom: 4px;">
                <span style="display: flex; align-items: center; gap: 6px;">
                  <span style="width: 10px; height: 10px; border-radius: 50%; background-color: ${cat.color};"></span>
                  ${Components.escapeHtml(cat.name)}
                </span>
                <span>${Money.format(amount, currency)} (${percent}%)</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width: ${percent}%; background-color: ${cat.color};"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderBudgetsPreview(statuses) {
    if (!statuses || statuses.length === 0) {
      return `
        <div style="text-align:center; padding: 20px 0; color: var(--text-muted);">
          ბიუჯეტი არ არის განსაზღვრული
          <div style="margin-top: 8px;">
            <button class="btn btn-primary btn-sm" data-tab="budgets">+ ბიუჯეტის დამატება</button>
          </div>
        </div>
      `;
    }

    return `
      <div style="display: flex; flex-direction: column; gap: 14px;">
        ${statuses.slice(0, 4).map(b => {
          const fillClass = b.isOver ? 'danger' : (b.percent > 75 ? 'warning' : 'normal');
          return `
            <div>
              <div style="display: flex; justify-content: space-between; font-size: 13.5px; font-weight: 600;">
                <span>${Components.escapeHtml(b.categoryName)}</span>
                <span style="color: ${b.isOver ? 'var(--color-expense)' : 'inherit'}">
                  ${Money.format(b.spent, b.currency)} / ${Money.format(b.limitAmount, b.currency)}
                </span>
              </div>
              <div class="progress-track">
                <div class="progress-fill ${fillClass}" style="width: ${Math.min(100, b.percent)}%;"></div>
              </div>
              ${b.isOver ? `<span style="font-size: 11.5px; color: var(--color-expense); font-weight: 600;">⚠️ გადაჭარბებულია ${Money.format(b.spent - b.limitAmount, b.currency)}-ით</span>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderGoalsPreview(goals) {
    if (!goals || goals.length === 0) {
      return `
        <div style="text-align:center; padding: 20px 0; color: var(--text-muted);">
          მიზნები არ არის დამატებული
          <div style="margin-top: 8px;">
            <button class="btn btn-primary btn-sm" data-tab="goals">+ მიზნის დამატება</button>
          </div>
        </div>
      `;
    }

    return `
      <div style="display: flex; flex-direction: column; gap: 14px;">
        ${goals.slice(0, 3).map(g => {
          const percent = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
          return `
            <div>
              <div style="display: flex; justify-content: space-between; font-size: 13.5px; font-weight: 600;">
                <span>${Components.escapeHtml(g.title)}</span>
                <span>${Money.format(g.currentAmount, g.currency)} / ${Money.format(g.targetAmount, g.currency)}</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill normal" style="width: ${percent}%;"></div>
              </div>
              <div style="display: flex; justify-content: space-between; font-size: 11.5px; color: var(--text-muted); margin-top: 2px;">
                <span>პროგრესი: ${percent}%</span>
                <span>დარჩა: ${Money.format(Math.max(0, g.targetAmount - g.currentAmount), g.currency)}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderRecentTransactions(transactions, categoriesMap, accountsMap) {
    if (!transactions || transactions.length === 0) {
      return `<div style="text-align:center; padding: 20px 0; color: var(--text-muted);">ოპერაციები არ მოიძებნა</div>`;
    }

    return `
      <div class="tx-list">
        ${transactions.map(tx => {
          const acc = accountsMap.get(tx.accountId) || { name: 'ანგარიში', currency: 'GEL' };
          const cat = categoriesMap.get(tx.categoryId) || { name: tx.type === 'TRANSFER' ? 'გადარიცხვა' : 'სხვადასხვა', color: '#64748b', icon: 'tag' };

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

          return `
            <div class="tx-item">
              <div class="tx-left">
                <div class="tx-icon-wrapper" style="background-color: ${iconBg}; color: ${iconColor};">
                  ${Components.renderIcon(iconName, 20)}
                </div>
                <div class="tx-details">
                  <span class="tx-desc">${Components.escapeHtml(tx.description || cat.name)}</span>
                  <div class="tx-meta">
                    <span>${tx.date}</span>
                    <span>•</span>
                    <span>${Components.escapeHtml(acc.name)}</span>
                  </div>
                </div>
              </div>
              <div class="tx-right">
                <span class="tx-amount ${amountClass}">
                  ${sign}${Money.format(tx.amount, acc.currency)}
                </span>
                <span class="badge ${acc.currency === 'USD' ? 'badge-usd' : 'badge-gel'}">${acc.currency}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  const Dashboard = {
    render: renderDashboard
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Dashboard;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.Dashboard = Dashboard;
  }
})(typeof window !== 'undefined' ? window : globalThis);
