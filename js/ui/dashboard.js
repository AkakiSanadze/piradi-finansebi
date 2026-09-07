/**
 * პირადი ფინანსები - Dashboard UI View
 */
(function (global) {
  'use strict';

  const Money = global.PFApp.Money;
  const Components = global.PFApp.Components;

  let activeDashboardMonth = null;

  function renderDashboard() {
    const state = global.PFApp.state;
    const container = document.getElementById('tab-dashboard');
    if (!container || !state) return;

    // თვეების სიის შეგროვება
    const allMonthsSet = new Set();
    const today = new Date();
    const curYear = today.getFullYear();
    const curMonth = String(today.getMonth() + 1).padStart(2, '0');
    const currentCalendarMonth = `${curYear}-${curMonth}`;
    allMonthsSet.add(currentCalendarMonth);

    for (const tx of state.transactions) {
      if (tx.date && tx.date.length >= 7) {
        allMonthsSet.add(tx.date.slice(0, 7));
      }
    }

    const availableMonths = Array.from(allMonthsSet).sort().reverse();

    if (!activeDashboardMonth || !availableMonths.includes(activeDashboardMonth)) {
      const hasCurrentTx = state.transactions.some(t => t.date && t.date.startsWith(currentCalendarMonth));
      if (hasCurrentTx) {
        activeDashboardMonth = currentCalendarMonth;
      } else {
        const monthWithTx = availableMonths.find(m => state.transactions.some(t => t.date && t.date.startsWith(m)));
        activeDashboardMonth = monthWithTx || currentCalendarMonth;
      }
    }

    const monthStr = activeDashboardMonth;
    const [mYear, mMonth] = monthStr.split('-');

    // 1. ნაშთები და თვის მაჩვენებლები
    const balances = state.getTotalBalances();
    const monthTotals = state.getMonthTotals(monthStr);

    // ფინანსური ინსაითები და KPI მეტრიკები (GEL)
    const gelIncome = monthTotals.GEL.income || 0;
    const gelExpense = monthTotals.GEL.expense || 0;
    const netCashflow = gelIncome - gelExpense;

    // დაზოგვის მაჩვენებელი % (Savings Rate)
    const savingsRate = gelIncome > 0
      ? Math.max(0, Math.round(((gelIncome - gelExpense) / gelIncome) * 100))
      : 0;

    // დღეების გამოთვლა საშუალო და საპროგნოზო ხარჯებისთვის
    const yearNum = parseInt(mYear, 10);
    const monthNum = parseInt(mMonth, 10);
    const daysInMonth = new Date(yearNum, monthNum, 0).getDate();

    const isCurrentMonth = (today.getFullYear() === yearNum && (today.getMonth() + 1) === monthNum);
    const isPastMonth = (yearNum < today.getFullYear() || (yearNum === today.getFullYear() && monthNum < (today.getMonth() + 1)));

    let daysPassed = daysInMonth;
    if (isCurrentMonth) {
      daysPassed = Math.max(1, Math.min(today.getDate(), daysInMonth));
    } else if (!isPastMonth) {
      daysPassed = 1;
    }

    const dailyAvg = daysPassed > 0 ? Math.round(gelExpense / daysPassed) : 0;
    const projectedExpense = isCurrentMonth
      ? Math.round(dailyAvg * daysInMonth)
      : (isPastMonth ? gelExpense : 0);

    // 2. ხარჯების განაწილება კატეგორიებით (GEL და USD)
    const gelCatExpenses = state.getMonthCategoryExpenses(monthStr, 'GEL');
    const usdCatExpenses = state.getMonthCategoryExpenses(monthStr, 'USD');

    // 3. ბიუჯეტები
    const budgetStatuses = state.getBudgetStatuses(monthStr);

    // 4. მიზნები
    const goals = state.goals;

    // 5. ბოლო ოპერაციები (5 ცალი)
    const recentTx = state.transactions.filter(t => !t.isArchived).slice(0, 5);

    // 6. თვის ტოპ 5 მსხვილი ხარჯი (იდეა 3)
    const topExpenses = state.transactions
      .filter(t => !t.isArchived && t.type === 'EXPENSE' && t.date && t.date.startsWith(monthStr))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    // 7. ანგარიშების მიმოხილვა (იდეა 4)
    const activeAccounts = state.accounts.filter(a => !a.isArchived);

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

      <!-- Period Selector Bar -->
      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; background-color: var(--bg-card); padding: 12px 18px; border-radius: var(--radius-lg); border: 1px solid var(--border-color); box-shadow: var(--shadow-sm);">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="font-weight: 700; font-size: 14px; color: var(--text-primary);">📅 საანგარიშო პერიოდი:</span>
          <select id="dashboard-month-select" class="form-select" style="min-height: 36px; padding: 4px 12px; font-weight: 600; width: auto; cursor: pointer;">
            ${availableMonths.map(m => {
              const [y, mo] = m.split('-');
              const monthNamesKa = ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'];
              const nameKa = monthNamesKa[parseInt(mo, 10) - 1] || mo;
              return `<option value="${m}" ${m === monthStr ? 'selected' : ''}>${nameKa} ${y} (${mo}/${y})</option>`;
            }).join('')}
          </select>
        </div>
        <div style="font-size: 12.5px; color: var(--text-muted);">
          ნაშთი ითვლება სრულად; შემოსავალი, ხარჯი და ბიუჯეტები — არჩეული თვისთვის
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

      <!-- Financial Insights & Health KPIs (იდეა 1) -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon" style="background-color: ${netCashflow >= 0 ? 'var(--color-income-subtle)' : 'var(--color-expense-subtle)'}; color: ${netCashflow >= 0 ? 'var(--color-income)' : 'var(--color-expense)'};">
            ${Components.renderIcon(netCashflow >= 0 ? 'trending-up' : 'trending-down', 22)}
          </div>
          <div class="kpi-content">
            <span class="kpi-label">წმინდა დანაზოგი (GEL)</span>
            <span class="kpi-value" style="color: ${netCashflow >= 0 ? 'var(--color-income)' : 'var(--color-expense)'};">
              ${netCashflow >= 0 ? '+' : '-'}${Money.format(Math.abs(netCashflow), 'GEL')}
            </span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon" style="background-color: var(--bg-surface); color: var(--color-primary);">
            ${Components.renderIcon('pie-chart', 22)}
          </div>
          <div class="kpi-content">
            <span class="kpi-label">დაზოგვის მაჩვენებელი</span>
            <span class="kpi-value">${savingsRate}%</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon" style="background-color: var(--bg-surface); color: var(--text-secondary);">
            ${Components.renderIcon('calendar', 22)}
          </div>
          <div class="kpi-content">
            <span class="kpi-label">საშუალო დღიური ხარჯი</span>
            <span class="kpi-value">${Money.format(dailyAvg, 'GEL')}</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon" style="background-color: var(--bg-surface); color: #d97706;">
            ${Components.renderIcon('activity', 22)}
          </div>
          <div class="kpi-content">
            <span class="kpi-label">თვის საპროგნოზო ხარჯი</span>
            <span class="kpi-value">${Money.format(projectedExpense, 'GEL')}</span>
          </div>
        </div>
      </div>

      <!-- Main Dashboard Grid -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 20px;">
        
        <!-- 1. ხარჯების კატეგორიები (GEL) -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">ხარჯების განაწილება (${mMonth}/${mYear})</h2>
            <span class="badge badge-gel">GEL</span>
          </div>
          <div class="card-body">
            ${renderCategoryBreakdown(gelCatExpenses, monthTotals.GEL.expense, categoriesMap, 'GEL')}
          </div>
        </div>

        <!-- 2. ყოველთვიური ბიუჯეტები -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">ბიუჯეტების მდგომარეობა (${mMonth}/${mYear})</h2>
            <button class="btn btn-secondary btn-sm" data-tab="budgets">მართვა</button>
          </div>
          <div class="card-body">
            ${renderBudgetsPreview(budgetStatuses)}
          </div>
        </div>

        <!-- 3. დანაზოგის მიზნები -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">დანაზოგის მიზნები</h2>
            <button class="btn btn-secondary btn-sm" data-tab="goals">ყველა მიზანი</button>
          </div>
          <div class="card-body">
            ${renderGoalsPreview(goals, accountsMap)}
          </div>
        </div>

        <!-- 4. ბოლო ოპერაციები -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">ბოლო ოპერაციები</h2>
            <button class="btn btn-secondary btn-sm" data-tab="transactions">ყველას ნახვა</button>
          </div>
          <div class="card-body">
            ${renderRecentTransactions(recentTx, categoriesMap, accountsMap)}
          </div>
        </div>

        <!-- 5. თვის ტოპ 5 ხარჯი (იდეა 3) -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">თვის ტოპ 5 ხარჯი (${mMonth}/${mYear})</h2>
            <span class="badge" style="background-color: var(--bg-surface); color: var(--text-muted); font-size: 11px;">ტოპ 5</span>
          </div>
          <div class="card-body">
            ${renderTopExpenses(topExpenses, categoriesMap, accountsMap)}
          </div>
        </div>

        <!-- 6. ანგარიშების მიმოხილვა (იდეა 4) -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">ანგარიშების მიმოხილვა</h2>
            <button class="btn btn-secondary btn-sm" data-tab="accounts">მართვა</button>
          </div>
          <div class="card-body">
            ${renderAccountsSnapshot(activeAccounts, state)}
          </div>
        </div>

      </div>
    `;

    container.innerHTML = html;

    document.getElementById('dashboard-month-select')?.addEventListener('change', (e) => {
      activeDashboardMonth = e.target.value;
      renderDashboard();
    });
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
                    ${tx.categoryId ? `<span>•</span>${Components.renderCategoryBadge(cat)}` : ''}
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

  function renderTopExpenses(topExpenses, categoriesMap, accountsMap) {
    if (!topExpenses || topExpenses.length === 0) {
      return `<div style="text-align:center; padding: 24px 0; color: var(--text-muted);">არჩეულ თვეში ხარჯები არ არის</div>`;
    }

    return `
      <div class="tx-list">
        ${topExpenses.map((tx, idx) => {
          const acc = accountsMap.get(tx.accountId) || { name: 'ანგარიში', currency: 'GEL' };
          const cat = categoriesMap.get(tx.categoryId) || { name: 'სხვადასხვა', color: '#64748b', icon: 'tag' };
          const rankColors = ['#ef4444', '#f97316', '#f59e0b', '#6366f1', '#8b5cf6'];
          const rankBg = rankColors[idx] ? rankColors[idx] + '18' : 'var(--color-expense-subtle)';
          const rankFg = rankColors[idx] || 'var(--color-expense)';

          return `
            <div class="tx-item">
              <div class="tx-left">
                <div class="tx-icon-wrapper" style="background-color: ${rankBg}; color: ${rankFg}; font-weight: 800; font-size: 13.5px;">
                  #${idx + 1}
                </div>
                <div class="tx-details">
                  <span class="tx-desc">${Components.escapeHtml(tx.description || cat.name)}</span>
                  <div class="tx-meta">
                    <span>${tx.date}</span>
                    <span>•</span>
                    <span>${Components.escapeHtml(acc.name)}</span>
                    ${tx.categoryId ? `<span>•</span>${Components.renderCategoryBadge(cat)}` : ''}
                  </div>
                </div>
              </div>
              <div class="tx-right">
                <span class="tx-amount expense">
                  -${Money.format(tx.amount, acc.currency)}
                </span>
                <span class="badge ${acc.currency === 'USD' ? 'badge-usd' : 'badge-gel'}">${acc.currency}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderAccountsSnapshot(accounts, state) {
    if (!accounts || accounts.length === 0) {
      return `
        <div style="text-align:center; padding: 24px 0; color: var(--text-muted);">
          აქტიური ანგარიშები არ მოიძებნა
          <div style="margin-top: 8px;">
            <button class="btn btn-primary btn-sm" data-tab="accounts">+ ანგარიშის დამატება</button>
          </div>
        </div>
      `;
    }

    return `
      <div class="tx-list">
        ${accounts.map(acc => {
          const bal = state.getAccountBalance(acc.id);
          const iconName = acc.icon || (acc.type === 'CASH' ? 'wallet' : (acc.type === 'DEPOSIT' ? 'target' : 'bank'));
          const typeLabel = acc.type === 'CASH' ? 'ნაღდი' : (acc.type === 'DEPOSIT' ? 'დეპოზიტი' : 'საბანკო');

          return `
            <div class="tx-item">
              <div class="tx-left">
                <div class="tx-icon-wrapper" style="background-color: var(--bg-surface); color: var(--color-primary);">
                  ${Components.renderIcon(iconName, 20)}
                </div>
                <div class="tx-details">
                  <span class="tx-desc">${Components.escapeHtml(acc.name)}</span>
                  <div class="tx-meta">
                    <span>${typeLabel}</span>
                    ${acc.iban ? `<span>•</span><span style="font-family: monospace; font-size: 11.5px;">...${acc.iban.slice(-4)}</span>` : ''}
                  </div>
                </div>
              </div>
              <div class="tx-right">
                <span style="font-weight: 700; font-size: 14.5px; color: ${bal < 0 ? 'var(--color-expense)' : 'var(--text-primary)'};">
                  ${Money.format(bal, acc.currency)}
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
