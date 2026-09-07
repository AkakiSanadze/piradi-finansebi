/**
 * პირადი ფინანსები - Application State & Financial Calculations Engine
 * მართავს აპლიკაციის მდგომარეობას, ნაშთების გადაანგარიშებას და რეჟიმების იზოლაციას.
 */
(function (global) {
  'use strict';

  const Money = (global.PFApp && global.PFApp.Money) || (typeof require !== 'undefined' ? require('./money.js') : null);
  const Models = (global.PFApp && global.PFApp.Models) || (typeof require !== 'undefined' ? require('./models.js') : null);

  // ნაგულისხმევი სუფთა კატეგორიები ახალი პირადი ანგარიშისთვის
  const DEFAULT_CATEGORIES = [
    { id: 'cat_def_inc_salary', name: 'ხელფასი', type: 'INCOME', color: '#10b981', icon: 'briefcase', isArchived: false },
    { id: 'cat_def_inc_other', name: 'სხვა შემოსავალი', type: 'INCOME', color: '#06b6d4', icon: 'plus-circle', isArchived: false },
    { id: 'cat_def_exp_food', name: 'სასურსათო პროდუქტები', type: 'EXPENSE', color: '#f59e0b', icon: 'shopping-cart', isArchived: false },
    { id: 'cat_def_exp_cafe', name: 'კაფე და რესტორანი', type: 'EXPENSE', color: '#ef4444', icon: 'coffee', isArchived: false },
    { id: 'cat_def_exp_util', name: 'კომუნალურები და კავშირი', type: 'EXPENSE', color: '#3b82f6', icon: 'zap', isArchived: false },
    { id: 'cat_def_exp_trans', name: 'ტრანსპორტი და საწვავი', type: 'EXPENSE', color: '#ec4899', icon: 'truck', isArchived: false },
    { id: 'cat_def_exp_health', name: 'ჯანმრთელობა და აფთიაქი', type: 'EXPENSE', color: '#14b8a6', icon: 'activity', isArchived: false },
    { id: 'cat_def_exp_other', name: 'სხვადასხვა ხარჯი', type: 'EXPENSE', color: '#64748b', icon: 'tag', isArchived: false }
  ];

  class AppState {
    constructor(storage) {
      this.storage = storage;
      this.mode = 'demo'; // 'demo' ან 'private'
      this.accounts = [];
      this.transactions = [];
      this.categories = [];
      this.budgets = [];
      this.goals = [];
      this.rules = [];
      this.metadata = [];
      this.listeners = new Set();
    }

    /**
     * მსმენელის რეგისტრაცია (UI რეაქტიულობისთვის)
     */
    subscribe(listener) {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }

    notify(event = {}) {
      for (const listener of this.listeners) {
        try {
          listener(this, event);
        } catch (e) {
          console.error('State listener error:', e);
        }
      }
    }

    /**
     * ინიციალიზაცია
     */
    async init() {
      let activeMode = null;
      let isDemoCleared = false;
      try {
        if (typeof localStorage !== 'undefined') {
          activeMode = localStorage.getItem('pf_active_mode');
          isDemoCleared = localStorage.getItem('pf_demo_cleared') === 'true';
        }
      } catch (e) {}

      // თუ მომხმარებელმა აირჩია პირადი რეჟიმი ან დემო გაასუფთავა, ვხსნით პირადში
      if (activeMode === 'private' || isDemoCleared) {
        await this.setMode('private');
        return;
      }

      // თუ აშკარად არჩეულია დემო
      if (activeMode === 'demo') {
        await this.setMode('demo');
        return;
      }

      // პირველი ვიზიტი: ვამოწმებთ, აქვს თუ არა მომხმარებელს უკვე პირადი მონაცემები
      const StorageClass = this.storage.constructor;
      const hasPrivate = await StorageClass.hasPrivateData();
      const preferredMode = hasPrivate ? 'private' : 'demo';
      await this.setMode(preferredMode);
    }

    /**
     * რეჟიმის შეცვლა ('private' ან 'demo')
     */
    async setMode(mode, options = {}) {
      this.mode = mode;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('pf_active_mode', mode);
        }
      } catch (e) {}

      await this.storage.init(mode);

      // თუ დემოა და ცარიელია, ჩავტვირთოთ დემო მონაცემები (თუ დემო შეგნებულად არ გაუსუფთავებია)
      if (mode === 'demo') {
        let isDemoCleared = false;
        try {
          if (typeof localStorage !== 'undefined') {
            isDemoCleared = localStorage.getItem('pf_demo_cleared') === 'true';
          }
        } catch (e) {}

        const existingAccounts = await this.storage.getAll('accounts');
        if (existingAccounts.length === 0 && (!isDemoCleared || options.forceSeed)) {
          const DemoModule = (global.PFApp && global.PFApp.Demo) || (typeof require !== 'undefined' ? require('../demo/demo-data.js') : null);
          if (DemoModule) {
            const demoData = DemoModule.getDemoData();
            await this.storage.importAll(demoData);
            try {
              if (typeof localStorage !== 'undefined') {
                localStorage.removeItem('pf_demo_cleared');
              }
            } catch (e) {}
          }
        }
      } else if (mode === 'private') {
        // თუ პირადია და ცარიელია, შევქმნათ ნაგულისხმევი კატეგორიები
        const existingCats = await this.storage.getAll('categories');
        if (existingCats.length === 0) {
          await this.storage.putBatch('categories', DEFAULT_CATEGORIES);
        }
      }

      await this.loadAll();
      this.notify({ type: 'MODE_CHANGED', mode });
    }

    /**
     * მონაცემების ჩატვირთვა საცავიდან მეხსიერებაში
     */
    async loadAll() {
      this.accounts = await this.storage.getAll('accounts');
      this.transactions = await this.storage.getAll('transactions');
      this.categories = await this.storage.getAll('categories');
      this.budgets = await this.storage.getAll('budgets');
      this.goals = await this.storage.getAll('goals');
      this.rules = await this.storage.getAll('rules');
      this.metadata = await this.storage.getAll('metadata');

      // დავალაგოთ ტრანზაქციები თარიღის კლებადობით (უახლესი ზემოთ)
      this.transactions.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });

      this.notify({ type: 'DATA_LOADED' });
    }

    // ==========================================
    // ფინანსური გამოთვლები და ნაშთები
    // ==========================================

    /**
     * ითვლის კონკრეტული ანგარიშის მიმდინარე ნაშთს (მთელ თეთრებში/ცენტებში)
     * საწყისი ნაშთი + შემოსავლები - ხარჯები +/- გადარიცხვები - საკომისიო
     */
    getAccountBalance(accountId) {
      const acc = this.accounts.find(a => a.id === accountId);
      if (!acc) return 0;

      let balance = acc.initialBalance || 0;

      for (const tx of this.transactions) {
        if (tx.isArchived) continue;

        if (tx.accountId === accountId) {
          if (tx.type === 'INCOME') {
            balance += tx.amount;
          } else if (tx.type === 'EXPENSE') {
            balance -= tx.amount;
          } else if (tx.type === 'TRANSFER') {
            // გადამრიცხველი ანგარიშიდან გადის თანხა
            balance -= tx.amount;
            // თუ საკომისიოა მითითებული
            if (tx.transferFee) {
              balance -= tx.transferFee;
            }
          }
        } else if (tx.toAccountId === accountId && tx.type === 'TRANSFER') {
          // მიმღებ ანგარიშზე ჯდება თანხა (სხვა ვალუტის შემთხვევაში - toAmount)
          const receivedAmount = (tx.toAmount !== undefined && tx.toAmount !== null) ? tx.toAmount : tx.amount;
          balance += receivedAmount;
        }
      }

      return balance;
    }

    /**
     * ამოწმებს, ხომ არ არის ოპერაციები ანგარიშის საწყის თარიღამდე
     */
    getPreInitialDateTransactions(accountId) {
      const acc = this.accounts.find(a => a.id === accountId);
      if (!acc || !acc.initialDate) return [];
      return this.transactions.filter(tx =>
        (tx.accountId === accountId || tx.toAccountId === accountId) &&
        tx.date < acc.initialDate
      );
    }

    /**
     * ითვლის საერთო ნაშთებს ვალუტების მიხედვით (ლარი და დოლარი მკაცრად ცალ-ცალკე!)
     */
    getTotalBalances() {
      const totals = { GEL: 0, USD: 0 };
      for (const acc of this.accounts) {
        if (acc.isArchived) continue;
        const bal = this.getAccountBalance(acc.id);
        const curr = (acc.currency || 'GEL').toUpperCase();
        if (totals[curr] !== undefined) {
          totals[curr] += bal;
        }
      }
      return totals;
    }

    /**
     * ითვლის თვის შემოსავლებსა და ხარჯებს ვალუტების მიხედვით
     * ყურადღება: გადარიცხვები არ ითვლება შემოსავლად ან ხარჯად!
     */
    getMonthTotals(monthStr) {
      // monthStr: YYYY-MM
      const res = {
        GEL: { income: 0, expense: 0 },
        USD: { income: 0, expense: 0 }
      };

      const accountsMap = new Map(this.accounts.map(a => [a.id, a]));

      for (const tx of this.transactions) {
        if (tx.isArchived) continue;
        if (!tx.date.startsWith(monthStr)) continue;
        if (tx.type === 'TRANSFER') continue; // გადარიცხვები გამორიცხულია!

        const acc = accountsMap.get(tx.accountId);
        if (!acc) continue;
        const curr = (acc.currency || 'GEL').toUpperCase();
        if (!res[curr]) continue;

        if (tx.type === 'INCOME') {
          res[curr].income += tx.amount;
        } else if (tx.type === 'EXPENSE') {
          res[curr].expense += tx.amount;
        }
      }

      return res;
    }

    /**
     * ითვლის ხარჯების განაწილებას კატეგორიების მიხედვით კონკრეტულ თვეში და ვალუტაში
     */
    getMonthCategoryExpenses(monthStr, currency = 'GEL') {
      const expensesByCat = {};
      const accountsMap = new Map(this.accounts.map(a => [a.id, a]));

      for (const tx of this.transactions) {
        if (tx.isArchived || tx.type !== 'EXPENSE') continue;
        if (!tx.date.startsWith(monthStr)) continue;

        const acc = accountsMap.get(tx.accountId);
        if (!acc || (acc.currency || 'GEL').toUpperCase() !== currency.toUpperCase()) continue;

        const catId = tx.categoryId || 'uncategorized';
        expensesByCat[catId] = (expensesByCat[catId] || 0) + tx.amount;
      }

      return expensesByCat;
    }

    /**
     * ითვლის ბიუჯეტის მდგომარეობას კონკრეტული თვისთვის
     */
    getBudgetStatuses(monthStr) {
      const budgetsForMonth = this.budgets.filter(b => b.month === monthStr);
      const categoriesMap = new Map(this.categories.map(c => [c.id, c]));

      return budgetsForMonth.map(b => {
        const cat = categoriesMap.get(b.categoryId) || { name: 'უცნობი კატეგორია', color: '#64748b' };
        const catExpenses = this.getMonthCategoryExpenses(monthStr, b.currency);
        const spent = catExpenses[b.categoryId] || 0;
        const remaining = b.limitAmount - spent;
        const percent = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;
        const isOver = spent > b.limitAmount;

        return {
          ...b,
          categoryName: cat.name,
          categoryColor: cat.color,
          spent,
          remaining,
          percent,
          isOver
        };
      });
    }

    /**
     * კოპირებს წინა თვის ბიუჯეტებს მიმდინარე თვეში დუბლირების გარეშე
     */
    async copyBudgetsFromPreviousMonth(targetMonth) {
      const [year, month] = targetMonth.split('-').map(Number);
      const prevDate = new Date(year, month - 2, 1);
      const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

      const prevBudgets = this.budgets.filter(b => b.month === prevMonth);
      if (prevBudgets.length === 0) {
        throw new Error('წინა თვის ბიუჯეტები ვერ მოიძებნა');
      }

      const existingCurrentKeys = new Set(
        this.budgets.filter(b => b.month === targetMonth).map(b => `${b.categoryId}_${b.currency}`)
      );

      const toAdd = [];
      for (const pb of prevBudgets) {
        const key = `${pb.categoryId}_${pb.currency}`;
        if (!existingCurrentKeys.has(key)) {
          toAdd.push(Models.createBudget({
            month: targetMonth,
            categoryId: pb.categoryId,
            currency: pb.currency,
            limitAmount: pb.limitAmount / 100
          }));
        }
      }

      if (toAdd.length === 0) {
        return 0;
      }

      await this.storage.putBatch('budgets', toAdd);
      await this.loadAll();
      this.notify({ type: 'BUDGETS_UPDATED' });
      return toAdd.length;
    }

    // ==========================================
    // CRUD ოპერაციები
    // ==========================================

    async saveAccount(accountData) {
      const acc = Models.createAccount(accountData);
      await this.storage.put('accounts', acc);
      await this.loadAll();
      this.notify({ type: 'ACCOUNT_SAVED', account: acc });
      return acc;
    }

    async archiveAccount(accountId, isArchived = true) {
      const acc = this.accounts.find(a => a.id === accountId);
      if (!acc) throw new Error('ანგარიში ვერ მოიძებნა');
      acc.isArchived = isArchived;
      await this.storage.put('accounts', acc);
      await this.loadAll();
      this.notify({ type: 'ACCOUNT_UPDATED', account: acc });
    }

    async saveTransaction(txData) {
      const tx = Models.createTransaction(txData);
      await this.storage.put('transactions', tx);
      await this.loadAll();
      this.notify({ type: 'TRANSACTION_SAVED', transaction: tx });
      return tx;
    }

    async saveTransactionsBatch(txList) {
      const validated = txList.map(item => Models.createTransaction(item));
      await this.storage.putBatch('transactions', validated);
      await this.loadAll();
      this.notify({ type: 'TRANSACTIONS_BATCH_SAVED', count: validated.length });
      return validated;
    }

    async deleteTransaction(id) {
      await this.storage.delete('transactions', id);
      await this.loadAll();
      this.notify({ type: 'TRANSACTION_DELETED', id });
    }

    async deleteTransactionsBatch(ids) {
      if (!ids || ids.length === 0) return 0;
      for (const id of ids) {
        await this.storage.delete('transactions', id);
      }
      await this.loadAll();
      this.notify({ type: 'TRANSACTIONS_BATCH_DELETED', count: ids.length });
      return ids.length;
    }

    async batchAssignCategory(transactionIds, categoryId) {
      const toUpdate = [];
      for (const id of transactionIds) {
        const tx = this.transactions.find(t => t.id === id);
        if (tx) {
          tx.categoryId = categoryId;
          toUpdate.push(tx);
        }
      }
      if (toUpdate.length > 0) {
        await this.storage.putBatch('transactions', toUpdate);
        await this.loadAll();
        this.notify({ type: 'TRANSACTIONS_CATEGORIZED', count: toUpdate.length });
      }
      return toUpdate.length;
    }

    async saveCategory(catData) {
      const cat = Models.createCategory(catData);
      await this.storage.put('categories', cat);
      await this.loadAll();
      this.notify({ type: 'CATEGORY_SAVED', category: cat });
      return cat;
    }

    /**
     * კატეგორიის წაშლა: მოითხოვს ჩანაცვლებას ან დაარქივებას
     */
    async deleteOrArchiveCategory(categoryId, replacementCategoryId = null) {
      const usedCount = this.transactions.filter(t => t.categoryId === categoryId).length;
      if (usedCount > 0 && !replacementCategoryId) {
        // თუ ჩანაცვლება არ არის მითითებული, ვაარქივებთ
        const cat = this.categories.find(c => c.id === categoryId);
        if (cat) {
          cat.isArchived = true;
          await this.storage.put('categories', cat);
          await this.loadAll();
          this.notify({ type: 'CATEGORY_ARCHIVED', category: cat });
          return { action: 'archived' };
        }
      }

      if (usedCount > 0 && replacementCategoryId) {
        // ჩავანაცვლოთ ყველა ოპერაციაში
        const toUpdate = this.transactions
          .filter(t => t.categoryId === categoryId)
          .map(t => ({ ...t, categoryId: replacementCategoryId }));
        await this.storage.putBatch('transactions', toUpdate);
      }

      await this.storage.delete('categories', categoryId);
      await this.loadAll();
      this.notify({ type: 'CATEGORY_DELETED', categoryId });
      return { action: 'deleted' };
    }

    async saveBudget(budgetData) {
      const b = Models.createBudget(budgetData);
      await this.storage.put('budgets', b);
      await this.loadAll();
      this.notify({ type: 'BUDGET_SAVED', budget: b });
      return b;
    }

    async deleteBudget(id) {
      await this.storage.delete('budgets', id);
      await this.loadAll();
      this.notify({ type: 'BUDGET_DELETED', id });
    }

    async saveGoal(goalData) {
      const g = Models.createGoal(goalData);
      await this.storage.put('goals', g);
      await this.loadAll();
      this.notify({ type: 'GOAL_SAVED', goal: g });
      return g;
    }

    /**
     * დანაზოგის მიზნის პროგრესის ჩანაწერი (შენატანი ან გამოტანა)
     * ყურადღება: ეს ჩანაწერი ცვლის მხოლოდ მიზნის პროგრესს და არ ცვლის ანგარიშის ნაშთს!
     */
    async addGoalLog(goalId, amountStr, type = 'DEPOSIT', note = '') {
      const goal = this.goals.find(g => g.id === goalId);
      if (!goal) throw new Error('მიზანი ვერ მოიძებნა');

      const amountCents = Money ? Money.toCents(amountStr) : Math.round(Number(amountStr) * 100);
      if (amountCents <= 0) throw new Error('თანხა უნდა იყოს დადებითი');

      const logEntry = {
        id: Models.generateId('log'),
        date: Models.getLocalDateString(),
        amount: amountCents,
        type: type.toUpperCase(),
        note: note ? note.trim() : ''
      };

      goal.logs = goal.logs || [];
      goal.logs.push(logEntry);

      if (logEntry.type === 'DEPOSIT') {
        goal.currentAmount = (goal.currentAmount || 0) + amountCents;
      } else {
        goal.currentAmount = Math.max(0, (goal.currentAmount || 0) - amountCents);
      }

      await this.storage.put('goals', goal);
      await this.loadAll();
      this.notify({ type: 'GOAL_LOG_ADDED', goal });
      return goal;
    }

    async deleteGoal(id) {
      await this.storage.delete('goals', id);
      await this.loadAll();
      this.notify({ type: 'GOAL_DELETED', id });
    }

    async saveRule(ruleData) {
      const rule = Models.createRule(ruleData);
      await this.storage.put('rules', rule);
      await this.loadAll();
      this.notify({ type: 'RULE_SAVED', rule });
      return rule;
    }

    async deleteRule(id) {
      await this.storage.delete('rules', id);
      await this.loadAll();
      this.notify({ type: 'RULE_DELETED', id });
    }

    /**
     * ავტო-კატეგორიის პოვნა აღწერის მიხედვით
     */
    matchCategory(description) {
      if (!description) return null;
      const lower = description.toLowerCase();
      for (const rule of this.rules) {
        if (rule.matchType === 'EXACT') {
          if (lower === rule.keyword) return rule.categoryId;
        } else {
          if (lower.includes(rule.keyword)) return rule.categoryId;
        }
      }
      return null;
    }

    /**
     * დემო მონაცემების სრული გასუფთავება და პირად სივრცეში გადასვლა
     */
    async clearDemoData() {
      if (typeof this.storage.clearDemoDatabase === 'function') {
        await this.storage.clearDemoDatabase();
      }
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('pf_demo_cleared', 'true');
          localStorage.setItem('pf_active_mode', 'private');
        }
      } catch (e) {}

      await this.setMode('private');
      this.notify({ type: 'DEMO_CLEARED' });
    }

    /**
     * დემო მონაცემების თავიდან ჩატვირთვა / გადატვირთვა
     */
    async resetDemoData() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('pf_demo_cleared');
          localStorage.setItem('pf_active_mode', 'demo');
        }
      } catch (e) {}

      await this.setMode('demo', { forceSeed: true });
      this.notify({ type: 'DEMO_RESET' });
    }

    /**
     * მიმდინარე მონაცემების სრული წაშლა
     */
    async clearAllData() {
      await this.storage.clearAllData();
      if (this.mode === 'private') {
        await this.storage.putBatch('categories', DEFAULT_CATEGORIES);
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('pf_active_mode', 'private');
          }
        } catch (e) {}
      } else if (this.mode === 'demo') {
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('pf_demo_cleared', 'true');
          }
        } catch (e) {}
      }
      await this.loadAll();
      this.notify({ type: 'ALL_DATA_CLEARED' });
    }
  }

  const State = {
    AppState,
    DEFAULT_CATEGORIES
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = State;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.State = State;
  }
})(typeof window !== 'undefined' ? window : globalThis);
