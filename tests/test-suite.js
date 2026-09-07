/**
 * პირადი ფინანსები - In-Browser Test Suite
 */
(function (global) {
  'use strict';

  async function runAllBrowserTests(logFn) {
    const Money = global.PFApp.Money;
    const Models = global.PFApp.Models;
    const State = global.PFApp.State;
    const Deduplicator = global.PFApp.Deduplicator;
    const AutoCategorizer = global.PFApp.AutoCategorizer;
    const BankParsers = global.PFApp.BankParsers;
    const GenericMapper = global.PFApp.GenericMapper;

    // 1. Money tests
    try {
      if (Money.toCents(12.5) !== 1250) throw new Error('toCents error');
      if (Money.format(1250, 'GEL') !== '12.50 ₾') throw new Error('format GEL error');
      if (Money.format(5000, 'USD') !== '$50.00') throw new Error('format USD error');
      logFn('ფინანსური მათემატიკა მთელ თეთრებში და ფორმატირება (GEL/USD)', true);
    } catch (e) { logFn('ფინანსური მათემატიკა', false, e.message); }

    // 2. Currency separation
    try {
      let threw = false;
      try { Money.add(100, 200, 'GEL', 'USD'); } catch(e) { threw = true; }
      if (!threw) throw new Error('GEL და USD შეკრება არ აიკრძალა');
      logFn('GEL და USD პირდაპირი შეკრების აკრძალვა (მკაცრი გამიჯვნა)', true);
    } catch (e) { logFn('ვალუტების გამიჯვნა', false, e.message); }

    // 3. Storage & Balance
    try {
      const storage = new global.PFApp.MemoryStorageEngine('browser_test_');
      const state = new State.AppState(storage);
      state.mode = 'private';
      await state.loadAll();

      const acc = await state.saveAccount({ name: 'BOG', currency: 'GEL', initialBalance: 1000 });
      if (state.getAccountBalance(acc.id) !== 100000) throw new Error('Initial balance error');

      await state.saveTransaction({ date: '2026-08-01', amount: 300, type: 'INCOME', accountId: acc.id, description: 'ჰონორარი' });
      await state.saveTransaction({ date: '2026-08-02', amount: 100, type: 'EXPENSE', accountId: acc.id, description: 'ხარჯი' });

      if (state.getAccountBalance(acc.id) !== 120000) throw new Error('Balance calculation error');
      logFn('ნაშთების გამოთვლა (საწყისი ნაშთი + შემოსავალი - ხარჯი)', true);
    } catch (e) { logFn('ნაშთების გამოთვლა', false, e.message); }

    // 4. Transfers
    try {
      const storage = new global.PFApp.MemoryStorageEngine('browser_test_2_');
      const state = new State.AppState(storage);
      state.mode = 'private';
      await state.loadAll();

      const acc1 = await state.saveAccount({ name: 'A', currency: 'GEL', initialBalance: 500 });
      const acc2 = await state.saveAccount({ name: 'B', currency: 'GEL', initialBalance: 100 });

      await state.saveTransaction({ date: '2026-08-01', amount: 200, type: 'TRANSFER', accountId: acc1.id, toAccountId: acc2.id });
      if (state.getAccountBalance(acc1.id) !== 30000) throw new Error('Source balance error');
      if (state.getAccountBalance(acc2.id) !== 30000) throw new Error('Dest balance error');

      const totals = state.getMonthTotals('2026-08');
      if (totals.GEL.income !== 0 || totals.GEL.expense !== 0) throw new Error('გადარიცხვა ჩაითვალა შემოსავალში/ხარჯში');

      logFn('საკუთარ ანგარიშებს შორის გადარიცხვა (არ ითვლება შემოსავალში/ხარჯში)', true);
    } catch (e) { logFn('გადარიცხვები', false, e.message); }

    // 5. Goals
    try {
      const storage = new global.PFApp.MemoryStorageEngine('browser_test_3_');
      const state = new State.AppState(storage);
      state.mode = 'private';
      await state.loadAll();

      const acc = await state.saveAccount({ name: 'A', currency: 'GEL', initialBalance: 500 });
      const goal = await state.saveGoal({ title: 'მიზანი', currency: 'GEL', targetAmount: 1000 });

      await state.addGoalLog(goal.id, 200, 'DEPOSIT', 'შენატანი');
      if (state.getAccountBalance(acc.id) !== 50000) throw new Error('მიზნის შენატანმა შეცვალა ანგარიშის ნაშთი!');
      logFn('დანაზოგის მიზნის შენატანი არ ცვლის ანგარიშის ნაშთს', true);
    } catch (e) { logFn('დანაზოგის მიზნები', false, e.message); }

    // 6. Deduplication
    try {
      const existing = [{ id: '1', date: '2026-08-01', amount: 5000, type: 'EXPENSE', bankTxId: 'DOC-101', accountId: 'acc_1' }];
      const incoming = [{ date: '2026-08-01', amount: 5000, type: 'EXPENSE', bankTxId: 'DOC-101' }];
      const res = Deduplicator.detectDuplicates(incoming, existing, 'acc_1');
      if (!res[0].isDuplicate) throw new Error('დუბლიკატი ვერ გამოვლინდა');
      logFn('დუბლიკატი ოპერაციების ამოცნობა საბანკო ID-ით', true);
    } catch (e) { logFn('დუბლიკატების ამოცნობა', false, e.message); }

    // 7. Demo isolation
    try {
      const storage = new global.PFApp.MemoryStorageEngine('browser_test_4_');
      const state = new State.AppState(storage);
      await state.setMode('demo');
      if (state.accounts.length === 0) throw new Error('დემო მონაცემები ვერ ჩაიტვირთა');

      await state.setMode('private');
      if (state.accounts.length !== 0) throw new Error('პირად რეჟიმში დემო მონაცემები გადავიდა');
      logFn('დემო რეჟიმისა და პირადი სივრცის სრული იზოლაცია', true);
    } catch (e) { logFn('დემოს იზოლაცია', false, e.message); }

    // 8. Bank Parsers
    try {
      const bogLines = [
        'Bank of Georgia Statement Account: GE29BG0000000123456789',
        '2026-08-01 | Grocery Store Nikora | -45.50 | GEL | BOG-PDF-101'
      ];
      const parsed = BankParsers.parsePdfLines(bogLines, 'BOG');
      if (parsed.length !== 1 || parsed[0].amount !== 4550) throw new Error('BOG PDF Parse Error');
      logFn('საბანკო PDF ამონაწერის პარსინგი (BOG)', true);
    } catch (e) { logFn('საბანკო PDF ამონაწერის პარსინგი', false, e.message); }
  }

  global.PFApp = global.PFApp || {};
  global.PFApp.runAllBrowserTests = runAllBrowserTests;
})(typeof window !== 'undefined' ? window : globalThis);
