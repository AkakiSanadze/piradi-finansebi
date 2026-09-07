/**
 * პირადი ფინანსები - CLI Automated Test Suite
 * უზრუნველყოფს ფინანსური მათემატიკის, ლოგიკის, იმპორტის და იზოლაციის სრულ შემოწმებას.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const Money = require('../js/core/money.js');
const Models = require('../js/core/models.js');
const State = require('../js/core/state.js');
const FileReaders = require('../js/import/file-readers.js');
const BankParsers = require('../js/import/bank-parsers.js');
const GenericMapper = require('../js/import/generic-mapper.js');
const Deduplicator = require('../js/import/deduplicator.js');
const AutoCategorizer = require('../js/import/auto-categorizer.js');
const MemoryStorageEngine = require('../js/storage/memory-fallback.js');
const DemoData = require('../js/demo/demo-data.js');

if (typeof global.localStorage === 'undefined') {
  const store = new Map();
  global.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear()
  };
}

let passCount = 0;
let failCount = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passCount++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failCount++;
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passCount++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failCount++;
  }
}

async function runAllTests() {
  console.log('\n--- 1. MONEY & CURRENCY MATH TESTS ---');

  test('toCents გარდაქმნის ათწილად რიცხვებს და ტექსტებს მთელ თეთრებში', () => {
    assert.strictEqual(Money.toCents(12.5), 1250);
    assert.strictEqual(Money.toCents('12.50'), 1250);
    assert.strictEqual(Money.toCents('12,50'), 1250);
    assert.strictEqual(Money.toCents('-45.20'), -4520);
    assert.strictEqual(Money.toCents('1 250.75 ₾'), 125075);
    assert.strictEqual(Money.toCents('$50.25'), 5025);
    assert.strictEqual(Money.toCents(null), 0);
  });

  test('toMajorUnits გარდაქმნის თეთრებს ათწილადად', () => {
    assert.strictEqual(Money.toMajorUnits(1250), 12.5);
    assert.strictEqual(Money.toMajorUnits(-4520), -45.2);
  });

  test('format აფორმატებს GEL და USD თანხებს სწორი სიმბოლოებით', () => {
    assert.strictEqual(Money.format(1250, 'GEL'), '12.50 ₾');
    assert.strictEqual(Money.format(1250, 'USD'), '$12.50');
    assert.strictEqual(Money.format(-4500, 'GEL'), '-45.00 ₾');
    assert.strictEqual(Money.format(125050, 'GEL'), '1 250.50 ₾');
  });

  test('add/subtract მუშაობს ერთი ვალუტის ფარგლებში და კრძალავს GEL/USD პირდაპირ შეკრებას', () => {
    assert.strictEqual(Money.add(1000, 2000, 'GEL', 'GEL'), 3000);
    assert.strictEqual(Money.subtract(3000, 1000, 'USD', 'USD'), 2000);
    assert.throws(() => {
      Money.add(1000, 2000, 'GEL', 'USD');
    }, /ვალუტების შეუსაბამობა/);
    assert.throws(() => {
      Money.subtract(1000, 2000, 'GEL', 'USD');
    }, /ვალუტების შეუსაბამობა/);
  });

  console.log('\n--- 2. MODELS & STATE FINANCIAL ENGINE TESTS ---');

  await asyncTest('ანგარიშის შექმნა, საწყისი ნაშთი და ბალანსის გამოთვლა', async () => {
    const storage = new MemoryStorageEngine('test_1_');
    const state = new State.AppState(storage);
    state.mode = 'private';
    await state.loadAll();

    // ვქმნით ანგარიშს საწყისი ნაშთით 1000 GEL
    const accA = await state.saveAccount({
      name: 'საქართველოს ბანკი',
      bank: 'BOG',
      currency: 'GEL',
      initialBalance: 1000,
      initialDate: '2026-08-01'
    });

    assert.strictEqual(state.getAccountBalance(accA.id), 100000); // 1000.00 GEL

    // ვამატებთ შემოსავალს 500 GEL
    const tx1 = await state.saveTransaction({
      date: '2026-08-05',
      type: 'INCOME',
      amount: 500,
      accountId: accA.id,
      description: 'ხელფასი'
    });
    assert.strictEqual(state.getAccountBalance(accA.id), 150000);

    // ვამატებთ ხარჯს 200 GEL
    const tx2 = await state.saveTransaction({
      date: '2026-08-06',
      type: 'EXPENSE',
      amount: 200,
      accountId: accA.id,
      description: 'სურსათი'
    });
    assert.strictEqual(state.getAccountBalance(accA.id), 130000);

    // ვშლით ხარჯს -> ბალანსი ბრუნდება 1500 GEL-ზე
    await state.deleteTransaction(tx2.id);
    assert.strictEqual(state.getAccountBalance(accA.id), 150000);
  });

  await asyncTest('საკუთარ ანგარიშებს შორის გადარიცხვა (ერთი და განსხვავებული ვალუტა)', async () => {
    const storage = new MemoryStorageEngine('test_2_');
    const state = new State.AppState(storage);
    state.mode = 'private';
    await state.loadAll();

    const accGEL1 = await state.saveAccount({ name: 'BOG GEL', currency: 'GEL', initialBalance: 1000 });
    const accGEL2 = await state.saveAccount({ name: 'TBC GEL', currency: 'GEL', initialBalance: 200 });
    const accUSD = await state.saveAccount({ name: 'TBC USD', currency: 'USD', initialBalance: 100 });

    // 1. გადარიცხვა იმავე ვალუტაში: 300 GEL (BOG -> TBC)
    await state.saveTransaction({
      date: '2026-08-10',
      type: 'TRANSFER',
      amount: 300,
      accountId: accGEL1.id,
      toAccountId: accGEL2.id,
      description: 'გადარიცხვა თიბისიში'
    });

    assert.strictEqual(state.getAccountBalance(accGEL1.id), 70000); // 1000 - 300 = 700
    assert.strictEqual(state.getAccountBalance(accGEL2.id), 50000); // 200 + 300 = 500

    // 2. გადარიცხვა სხვადასხვა ვალუტაში: BOG GEL-დან 540 GEL -> TBC USD-ში 200 USD + 5 GEL საკომისიო
    await state.saveTransaction({
      date: '2026-08-12',
      type: 'TRANSFER',
      amount: 540,
      toAmount: 200,
      transferFee: 5,
      accountId: accGEL1.id,
      toAccountId: accUSD.id,
      description: 'კონვერტაცია დოლარში'
    });

    assert.strictEqual(state.getAccountBalance(accGEL1.id), 15500); // 700 - 540 - 5 = 155 GEL
    assert.strictEqual(state.getAccountBalance(accUSD.id), 30000);  // 100 + 200 = 300 USD

    // გადარიცხვები არ უნდა ჩაითვალოს შემოსავალში ან ხარჯში
    const monthTotals = state.getMonthTotals('2026-08');
    assert.strictEqual(monthTotals.GEL.income, 0);
    assert.strictEqual(monthTotals.GEL.expense, 0);
    assert.strictEqual(monthTotals.USD.income, 0);
    assert.strictEqual(monthTotals.USD.expense, 0);

    // საერთო ნაშთები ვალუტების მიხედვით
    const totalBals = state.getTotalBalances();
    assert.strictEqual(totalBals.GEL, 65500); // 155 + 500 = 655 GEL
    assert.strictEqual(totalBals.USD, 30000); // 300 USD
  });

  await asyncTest('ბიუჯეტის მართვა და წინა თვიდან კოპირება', async () => {
    const storage = new MemoryStorageEngine('test_3_');
    const state = new State.AppState(storage);
    state.mode = 'private';
    await state.loadAll();

    const acc = await state.saveAccount({ name: 'BOG', currency: 'GEL', initialBalance: 2000 });
    const cat = await state.saveCategory({ name: 'სასურსათო', type: 'EXPENSE' });

    // ვქმნით ბიუჯეტს 2026-07 თვისთვის
    await state.saveBudget({
      month: '2026-07',
      categoryId: cat.id,
      currency: 'GEL',
      limitAmount: 500
    });

    // ვაკოპირებთ 2026-08 თვეში
    const copiedCount = await state.copyBudgetsFromPreviousMonth('2026-08');
    assert.strictEqual(copiedCount, 1);

    // განმეორებით კოპირება არ უნდა ქმნიდეს დუბლიკატს
    const secondCopyCount = await state.copyBudgetsFromPreviousMonth('2026-08');
    assert.strictEqual(secondCopyCount, 0);

    // ვამატებთ ხარჯს 350 GEL 2026-08 თვეში
    await state.saveTransaction({
      date: '2026-08-10',
      type: 'EXPENSE',
      amount: 350,
      accountId: acc.id,
      categoryId: cat.id,
      description: 'ნიკორა'
    });

    const statuses = state.getBudgetStatuses('2026-08');
    assert.strictEqual(statuses.length, 1);
    assert.strictEqual(statuses[0].spent, 35000);
    assert.strictEqual(statuses[0].remaining, 15000);
    assert.strictEqual(statuses[0].percent, 70);
    assert.strictEqual(statuses[0].isOver, false);
  });

  await asyncTest('დანაზოგის მიზნები არ ცვლის ანგარიშის ნაშთს', async () => {
    const storage = new MemoryStorageEngine('test_4_');
    const state = new State.AppState(storage);
    state.mode = 'private';
    await state.loadAll();

    const acc = await state.saveAccount({ name: 'BOG', currency: 'GEL', initialBalance: 1000 });
    const goal = await state.saveGoal({
      title: 'ავტომობილი',
      currency: 'GEL',
      targetAmount: 5000,
      currentAmount: 1000
    });

    const initialAccBalance = state.getAccountBalance(acc.id);

    // ვამატებთ მიზანზე 500 GEL შენატანის ლოგს
    await state.addGoalLog(goal.id, 500, 'DEPOSIT', 'შენატანი');

    const updatedGoal = state.goals.find(g => g.id === goal.id);
    assert.strictEqual(updatedGoal.currentAmount, 150000); // 1500.00 GEL

    // ანგარიშის ნაშთი უცვლელი უნდა დარჩეს!
    assert.strictEqual(state.getAccountBalance(acc.id), initialAccBalance);

    // ტრანზაქციების რაოდენობა 0 უნდა დარჩეს!
    assert.strictEqual(state.transactions.length, 0);
  });

  console.log('\n--- 3. STATEMENT IMPORTERS & BANK PARSERS TESTS ---');

  test('Bank of Georgia (BOG) CSV ამონაწერის პარსინგი', () => {
    const csvContent = fs.readFileSync(path.join(__dirname, '../sample-statements/bog_statement_sample.csv'), 'utf8');
    const rows = FileReaders.parseCSV(csvContent);
    const transactions = BankParsers.parseBOGTable(rows);

    assert(transactions.length > 0, 'BOG ტრანზაქციები ვერ მოიძებნა');
    assert.strictEqual(transactions[0].date, '2026-08-01');
    assert.strictEqual(transactions[0].type, 'EXPENSE');
    assert.strictEqual(transactions[0].amount, 4550); // 45.50 GEL
    assert.strictEqual(transactions[0].bankTxId, 'BOG-TX-9901');

    // შემოწმება შემოსავალზე
    const salaryTx = transactions.find(t => t.description.includes('ხელფასის ჩარიცხვა'));
    assert(salaryTx, 'ხელფასის ჩანაწერი ვერ მოიძებნა');
    assert.strictEqual(salaryTx.type, 'INCOME');
    assert.strictEqual(salaryTx.amount, 320000);

    // შეჯამებები და საწყისი ნაშთი არ უნდა მოხვდეს სიაში
    const summaryFound = transactions.some(t => t.description.includes('საბოლოო ნაშთი') || t.description.includes('საწყისი ნაშთი'));
    assert.strictEqual(summaryFound, false, 'შეჯამებები ოპერაციად ჩაითვალა!');
  });

  test('TBC Bank CSV ამონაწერის პარსინგი (დოლარის ანგარიში)', () => {
    const csvContent = fs.readFileSync(path.join(__dirname, '../sample-statements/tbc_statement_sample.csv'), 'utf8');
    const rows = FileReaders.parseCSV(csvContent);
    const transactions = BankParsers.parseTBCTable(rows);

    assert(transactions.length > 0, 'TBC ტრანზაქციები ვერ მოიძებნა');
    assert.strictEqual(transactions[0].date, '2026-08-02');
    assert.strictEqual(transactions[0].type, 'EXPENSE');
    assert.strictEqual(transactions[0].amount, 6520); // 65.20 USD
    assert.strictEqual(transactions[0].currency, 'USD');

    const creditTx = transactions.find(t => t.description.includes('Upwork'));
    assert(creditTx, 'Upwork ჩანაწერი ვერ მოიძებნა');
    assert.strictEqual(creditTx.type, 'INCOME');
    assert.strictEqual(creditTx.amount, 120000); // 1200.00 USD
  });

  test('Liberty Bank CSV ამონაწერის პარსინგი', () => {
    const csvContent = fs.readFileSync(path.join(__dirname, '../sample-statements/liberty_statement_sample.csv'), 'utf8');
    const rows = FileReaders.parseCSV(csvContent);
    const transactions = BankParsers.parseLibertyTable(rows);

    assert.strictEqual(transactions.length, 4);
    assert.strictEqual(transactions[0].bankTxId, 'LB-7701');
    assert.strictEqual(transactions[0].type, 'EXPENSE');
    assert.strictEqual(transactions[2].type, 'INCOME');
    assert.strictEqual(transactions[2].amount, 25000); // 250.00 GEL
  });

  test('BOG ტექსტური PDF ამონაწერის პარსინგი', () => {
    const sampleLines = [
      'Bank of Georgia Statement Account: GE29BG0000000123456789',
      'Date | Details | Amount | Currency | DocNo',
      '2026-08-01 | Grocery Store Nikora | -45.50 | GEL | BOG-PDF-101',
      '2026-08-05 | Salary Transfer Innovation LLC | 3200.00 | GEL | BOG-PDF-102',
      'Final Balance: 3949.10 GEL'
    ];
    const transactions = BankParsers.parsePdfLines(sampleLines, 'BOG');
    assert.strictEqual(transactions.length, 2);
    assert.strictEqual(transactions[0].amount, 4550);
    assert.strictEqual(transactions[0].type, 'EXPENSE');
    assert.strictEqual(transactions[1].amount, 320000);
    assert.strictEqual(transactions[1].type, 'INCOME');

    // Real BOG mBank/iBank PDF layout test
    const realBogLines = [
      '01/08/2026 გადარიცხვა - თანხა: GEL10.00; მიმღები: ბექაური ნანა; ანგარიში: GE19BG0000000162285445GEL; -10,0',
      '01/08/2026 გადახდა - თანხა: GEL131.00; ობიექტი: Pay.psp, Georgia; MCC:5912; -131,0',
      '17/08/2026 ჩარიცხვა - თანხა: GEL445.00; გადმომრიცხავი: სანაძე გიორგი; 445,0',
      '26/08/2026 ჩარიცხვა - თანხა: GEL1,024.00; გადმომრიცხავი: Lyasnikova Varvara; 1024,0',
      '31/08/2026 გადარიცხვა - თანხა: GEL15.00; მიმღები: სანაძე აკაკი; -15,0',
      '31/08/2026 ჩარიცხვა - თანხა: GEL15.00; გადმომრიცხავი: სანაძე აკაკი; 15,0'
    ];
    const realParsed = BankParsers.parsePdfLines(realBogLines, 'BOG');
    assert.strictEqual(realParsed.length, 6);
    assert.strictEqual(realParsed[0].type, 'EXPENSE');
    assert.strictEqual(realParsed[0].amount, 1000);
    assert.strictEqual(realParsed[1].type, 'EXPENSE');
    assert.strictEqual(realParsed[1].amount, 13100);
    assert.strictEqual(realParsed[2].type, 'INCOME');
    assert.strictEqual(realParsed[2].amount, 44500);
    assert.strictEqual(realParsed[3].type, 'INCOME');
    assert.strictEqual(realParsed[3].amount, 102400); // 1024.00 GEL
    assert.strictEqual(realParsed[4].type, 'EXPENSE');
    assert.strictEqual(realParsed[4].amount, 1500);
    assert.strictEqual(realParsed[5].type, 'INCOME');
    assert.strictEqual(realParsed[5].amount, 1500);
  });

  test('TBC ტექსტური PDF ამონაწერის პარსინგი (ხაზობრივი & IBAN-ის იგნორირება)', () => {
    const tbcLines = [
      'ამონაწერი ანგარიშიდან: GE70TB7030645066300009',
      'საწყისი ნაშთი / Opening Balance 1.33 GEL',
      'საბოლოო ნაშთი / Closing Balance 464.64 GEL',
      'თარიღი Date დანიშნულება Description გასული Paid Out შემოსული Paid In ბალანსი Balance',
      '03/09/2026 პირადი გადარიცხვა თიბისიში გულნარა ჭკუასელი, TBCBGE22, GE34TB7610645064300035 200.00 201.33',
      '03/09/2026 პირადი გადარიცხვა თიბისიში ლიზიკო ქსოვრელი, TBCBGE22, GE59TB7106545064300055 55.00 146.33',
      '04/09/2026 პირადი გადარიცხვა თიბისიში ნანა პოპიაშვილი, TBCBGE22, GE70TB7629045064300019 46.35 99.98',
      '04/09/2026 პირადი გადარიცხვა თიბისიში ნანა პოპიაშვილი, TBCBGE22, GE70TB7629045064300019 7.30 92.68',
      '1 - 2',
      '05/09/2026 POS - 2nabiji, 43.99 GEL, Sep 4 2026 6:24PM, სასურსათო მაღაზიები, MCC: 5411, MC, 537493******8917 TBCBank_ის MC ბარათებით 43.99 48.69',
      '05/09/2026 POS - 2nabiji, 0.23 GEL, Sep 4 2026 11:35PM, სასურსათო მაღაზიები, MCC: 5411, MC, 537493******8917 TBCBank_ის MC ბარათებით 0.23 48.46',
      '05/09/2026 პირადი გადარიცხვა თიბისიში გულნარა ჭკუასელი, TBCBGE22, GE34TB7610645064300035 100.00 148.46',
      '05/09/2026 პირადი გადარიცხვა თიბისიში ლიზიკო ქსოვრელი, TBCBGE22, GE59TB7106545064300055 55.00 93.46',
      '06/09/2026 პირადი გადარიცხვა სს "თიბისი ბანკი", TBCBGE22, GE92TB0000000251103120 475.00 568.46',
      '06/09/2026 POS - WOLT GEORGIA LTD, 40.26 GEL, Sep 5 2026 9:08AM, სხვადასხვა ხარჯები 40.26 528.20',
      '07/09/2026 POS - 2nabiji, 63.56 GEL, Sep 6 2026 8:12PM, სასურსათო მაღაზიები 63.56 464.64',
      '2 - 2'
    ];

    const parsed = BankParsers.parseStatement({ format: 'PDF', lines: tbcLines, rawText: tbcLines.join('\n') }, 'TBC');
    assert.strictEqual(parsed.length, 11, 'სულ უნდა მოიძებნოს 11 ოპერაცია');

    // შემოწმება: IBAN-ის რიცხვები არ უნდა გახდეს თანხა!
    assert.strictEqual(parsed[0].amount, 20000); // 200.00 GEL
    assert.strictEqual(parsed[0].type, 'INCOME');
    assert.strictEqual(parsed[0].date, '2026-09-03');

    assert.strictEqual(parsed[1].amount, 5500); // 55.00 GEL
    assert.strictEqual(parsed[1].type, 'EXPENSE');

    assert.strictEqual(parsed[2].amount, 4635); // 46.35 GEL
    assert.strictEqual(parsed[2].type, 'EXPENSE');

    assert.strictEqual(parsed[3].amount, 730); // 7.30 GEL
    assert.strictEqual(parsed[3].type, 'EXPENSE');

    assert.strictEqual(parsed[4].amount, 4399); // 43.99 GEL
    assert.strictEqual(parsed[4].type, 'EXPENSE');

    assert.strictEqual(parsed[5].amount, 23); // 0.23 GEL
    assert.strictEqual(parsed[5].type, 'EXPENSE');

    assert.strictEqual(parsed[6].amount, 10000); // 100.00 GEL
    assert.strictEqual(parsed[6].type, 'INCOME');

    assert.strictEqual(parsed[7].amount, 5500); // 55.00 GEL
    assert.strictEqual(parsed[7].type, 'EXPENSE');

    assert.strictEqual(parsed[8].amount, 47500); // 475.00 GEL
    assert.strictEqual(parsed[8].type, 'INCOME');

    assert.strictEqual(parsed[9].amount, 4026); // 40.26 GEL
    assert.strictEqual(parsed[9].type, 'EXPENSE');

    assert.strictEqual(parsed[10].amount, 6356); // 63.56 GEL
    assert.strictEqual(parsed[10].type, 'EXPENSE');

    // ჯამური გასავალი და შემოსავალი
    const totalExpenses = parsed.filter(t => t.type === 'EXPENSE').reduce((s, t) => s + t.amount, 0);
    const totalIncomes = parsed.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0);
    assert.strictEqual(totalExpenses, 31169); // 311.69 GEL
    assert.strictEqual(totalIncomes, 77500);  // 775.00 GEL
  });

  test('TBC PDF ამონაწერის კოორდინატული (2D Table) პარსინგი', () => {
    const mockPages = [
      {
        pageNumber: 1,
        items: [
          { str: 'თარიღი', x: 60, y: 197 },
          { str: 'გასული თანხა', x: 659, y: 197 },
          { str: 'შემოსული თანხა', x: 711, y: 197 },
          { str: 'ბალანსი', x: 769, y: 197 },
          // Row 1: Income 200.00
          { str: '03/09/2026', x: 54, y: 148 },
          { str: 'პირადი გადარიცხვა თიბისიში', x: 107, y: 148 },
          { str: 'გულნარა ჭკუასელი, TBCBGE22, GE34TB7610645064300035', x: 361, y: 148 },
          { str: '200.00', x: 705, y: 148 },
          { str: '201.33', x: 769, y: 148 },
          // Row 2: Expense 55.00
          { str: '03/09/2026', x: 54, y: 121 },
          { str: 'პირადი გადარიცხვა თიბისიში', x: 107, y: 121 },
          { str: 'ლიზიკო ქსოვრელი, TBCBGE22, GE59TB7106545064300055', x: 361, y: 121 },
          { str: '55.00', x: 653, y: 121 },
          { str: '146.33', x: 769, y: 121 }
        ]
      }
    ];

    const parsed = BankParsers.parseTbcPdfWithCoords(mockPages);
    assert.strictEqual(parsed.length, 2);
    assert.strictEqual(parsed[0].amount, 20000);
    assert.strictEqual(parsed[0].type, 'INCOME');
    assert.strictEqual(parsed[1].amount, 5500);
    assert.strictEqual(parsed[1].type, 'EXPENSE');
  });

  test('Generic Column Mapping ოსტატი უცნობი ცხრილებისთვის', () => {
    const csvContent = fs.readFileSync(path.join(__dirname, '../sample-statements/generic_statement_sample.csv'), 'utf8');
    const rows = FileReaders.parseCSV(csvContent);

    const mapping = {
      skipRows: 1,
      dateCol: 0,
      descCol: 1,
      amountMode: 'SINGLE',
      amountCol: 2,
      idCol: 3
    };

    const transactions = GenericMapper.parseWithMapping(rows, mapping);
    assert.strictEqual(transactions.length, 4);
    assert.strictEqual(transactions[0].date, '2026-08-10');
    assert.strictEqual(transactions[0].amount, 14500);
    assert.strictEqual(transactions[0].bankTxId, 'GEN-501');
    assert.strictEqual(transactions[2].type, 'EXPENSE'); // -600.00 -> EXPENSE
    assert.strictEqual(transactions[2].amount, 60000);
  });

  console.log('\n--- 4. DEDUPLICATION & AUTO-CATEGORIZATION TESTS ---');

  test('დუბლიკატების გამოვლენა საბანკო ID-ით და თარიღი/თანხით', () => {
    const existing = [
      { id: 'tx_old_1', date: '2026-08-01', amount: 4550, type: 'EXPENSE', description: 'ნიკორა', bankTxId: 'BOG-TX-9901', accountId: 'acc_1' },
      { id: 'tx_old_2', date: '2026-08-03', amount: 2830, type: 'EXPENSE', description: 'აფთიაქი PSP', bankTxId: null, accountId: 'acc_1' }
    ];

    const incoming = [
      { date: '2026-08-01', amount: 4550, type: 'EXPENSE', description: 'სასურსათო მაღაზია ნიკორა', bankTxId: 'BOG-TX-9901' },
      { date: '2026-08-03', amount: 2830, type: 'EXPENSE', description: 'აფთიაქი PSP', bankTxId: null },
      { date: '2026-08-05', amount: 10000, type: 'EXPENSE', description: 'ახალი ხარჯი', bankTxId: 'BOG-TX-9999' }
    ];

    const checked = Deduplicator.detectDuplicates(incoming, existing, 'acc_1');
    assert.strictEqual(checked[0].isDuplicate, true);
    assert(checked[0].duplicateReason.includes('საბანკო ID'));
    assert.strictEqual(checked[1].isDuplicate, true);
    assert(checked[1].duplicateReason.includes('იდენტური თარიღი'));
    assert.strictEqual(checked[2].isDuplicate, false);
  });

  test('ავტო-კატეგორიზაციის წესების მორგება არსებული ხელით არჩეულის შენარჩუნებით', () => {
    const rules = [
      { id: 'r1', keyword: 'ნიკორა', categoryId: 'cat_groceries' },
      { id: 'r2', keyword: 'ხელფას', categoryId: 'cat_salary' }
    ];

    const txs = [
      { id: '1', description: 'სუპერმარკეტი ნიკორა', categoryId: null },
      { id: '2', description: 'ხელფასის ჩარიცხვა', categoryId: 'cat_custom' } // უკვე მინიჭებული
    ];

    const categorized = AutoCategorizer.applyRulesToTransactions(txs, rules, { overwriteManual: false });
    assert.strictEqual(categorized[0].categoryId, 'cat_groceries');
    assert.strictEqual(categorized[1].categoryId, 'cat_custom'); // არ გადაეწერა!
  });

  console.log('\n--- 5. DEMO MODE & BACKUP RESTORE TESTS ---');

  await asyncTest('დემო რეჟიმის მონაცემების ჩატვირთვა და იზოლაცია', async () => {
    const demoData = DemoData.getDemoData();
    assert(demoData.accounts.length >= 3, 'დემოში უნდა იყოს მინიმუმ 3 ანგარიში');
    assert(demoData.transactions.length >= 10, 'დემოში უნდა იყოს მინიმუმ 10 ოპერაცია');
    assert(demoData.budgets.length >= 3, 'დემოში უნდა იყოს ბიუჯეტები');
    assert(demoData.goals.length >= 2, 'დემოში უნდა იყოს მიზნები');

    const storage = new MemoryStorageEngine('demo_test_');
    const state = new State.AppState(storage);
    await state.setMode('demo');

    assert.strictEqual(state.mode, 'demo');
    assert(state.accounts.length > 0);

    // გადართვა პირად რეჟიმზე
    await state.setMode('private');
    assert.strictEqual(state.mode, 'private');
    // პირად რეჟიმში დემო ანგარიშები არ უნდა იყოს!
    assert.strictEqual(state.accounts.length, 0);
  });

  await asyncTest('დემო მონაცემების სრული გასუფთავება (clearDemoData) და პირადი რეჟიმის შენარჩუნება', async () => {
    localStorage.clear();
    const storage = new MemoryStorageEngine('demo_clear_test_');
    const state = new State.AppState(storage);
    
    // ჩავტვირთოთ დემო
    await state.setMode('demo');
    assert.strictEqual(state.mode, 'demo');
    assert(state.accounts.length > 0);

    // გავასუფთაოთ დემო მონაცემები
    await state.clearDemoData();
    assert.strictEqual(state.mode, 'private');
    assert.strictEqual(state.accounts.length, 0);
    assert.strictEqual(localStorage.getItem('pf_demo_cleared'), 'true');
    assert.strictEqual(localStorage.getItem('pf_active_mode'), 'private');

    // გვერდის გადატვირთვის სიმულაცია (init) - არ უნდა გააცოცხლოს დემო!
    const newState = new State.AppState(storage);
    await newState.init();
    assert.strictEqual(newState.mode, 'private');
    assert.strictEqual(newState.accounts.length, 0);
    assert(newState.categories.length > 0, 'პირად რეჟიმში უნდა იყოს ნაგულისხმევი კატეგორიები');
  });

  await asyncTest('ყველა მონაცემის წაშლა (clearAllData) პირად რეჟიმში არ აბრუნებს დემოს', async () => {
    localStorage.setItem('pf_active_mode', 'private');
    const storage = new MemoryStorageEngine('wipe_test_');
    const state = new State.AppState(storage);
    await state.init();
    assert.strictEqual(state.mode, 'private');

    // შევქმნათ ანგარიში
    await state.saveAccount({ name: 'ჩემი ანგარიში', bank: 'BOG', currency: 'GEL', initialBalance: 500 });
    assert.strictEqual(state.accounts.length, 1);

    // წავშალოთ ყველა მონაცემი
    await state.clearAllData();
    assert.strictEqual(state.accounts.length, 0);
    assert.strictEqual(state.mode, 'private');

    // ხელახალი ინიციალიზაცია (refresh)
    const refreshedState = new State.AppState(storage);
    await refreshedState.init();
    assert.strictEqual(refreshedState.mode, 'private');
    assert.strictEqual(refreshedState.accounts.length, 0);
  });

  await asyncTest('დემოს ხელახალი ჩატვირთვა (resetDemoData)', async () => {
    const storage = new MemoryStorageEngine('reset_demo_test_');
    const state = new State.AppState(storage);
    await state.clearDemoData();
    assert.strictEqual(state.mode, 'private');

    // მომხმარებელი ირჩევს დემოს ხელახლა ჩატვირთვას
    await state.resetDemoData();
    assert.strictEqual(state.mode, 'demo');
    assert(state.accounts.length >= 3);
    assert.strictEqual(localStorage.getItem('pf_active_mode'), 'demo');
    assert.strictEqual(localStorage.getItem('pf_demo_cleared'), null);
  });

  console.log('\n--- 6. CUSTOM CATEGORIES & AUTO-CATEGORIZATION SYNC TESTS ---');
  await asyncTest('14 მომხმარებლის მოთხოვნილი კატეგორია და სწორი ფერები ინიციალიზდება', async () => {
    const storage = new MemoryStorageEngine('cats_test_');
    const state = new State.AppState(storage);
    await state.init();

    const expectedNames = [
      'სურსათი',
      'სამედიცინო',
      'აფთიაქი',
      'უცხოეთიდან ჩამოტანა',
      'ხილ-ბოსტანი',
      'კომუნალური',
      'მობილური',
      'საყოფაცხოვრებო',
      'პარკინგი',
      'ტრანსპორტირება',
      'საპაკეტო ტარიფი (ბანკი)',
      'სხვადასხვა',
      'ტექნიკა',
      'რემონტი'
    ];

    const categoryNames = state.categories.map(c => c.name);
    for (const name of expectedNames) {
      assert(categoryNames.includes(name), `კატეგორია "${name}" უნდა არსებობდეს სიაში`);
      const cat = state.categories.find(c => c.name === name);
      assert(cat.bgColor, `კატეგორიას "${name}" უნდა ჰქონდეს bgColor`);
      assert(cat.textColor, `კატეგორიას "${name}" უნდა ჰქონდეს textColor`);
    }

    // შევამოწმოთ, რომ ნაგულისხმევი წესები ცარიელია (მომხმარებლის მოთხოვნით)
    assert.strictEqual(state.rules.length, 0, 'ავტო-კატეგორიზაციის წესები საწყისად უნდა იყოს ცარიელი');

    // შევამოწმოთ მომხმარებლის მიერ წესის ხელით დამატება და მუშაობა
    const AutoCategorizer = require('../js/import/auto-categorizer.js');
    const salaryCat = state.categories.find(c => c.name === 'ხელფასი') || state.categories[0];
    const newRule = await state.saveRule({ keyword: 'ჩარიცხვა ბონუსი', categoryId: salaryCat.id });
    assert(newRule.id, 'წესს უნდა მიენიჭოს ID');
    assert.strictEqual(state.rules.length, 1);

    const txs = [
      { id: 't1', description: 'ჩარიცხვა ბონუსი კომპანიიდან' },
      { id: 't2', description: 'სხვა უცნობი ხარჯი' }
    ];
    const categorized = AutoCategorizer.applyRulesToTransactions(txs, state.rules);
    assert.strictEqual(categorized[0].categoryId, salaryCat.id);
    assert.strictEqual(categorized[1].categoryId, undefined);

    // შევამოწმოთ წესების სრული გასუფთავება (clearAllRules)
    await state.clearAllRules();
    assert.strictEqual(state.rules.length, 0, 'clearAllRules-ის შემდეგ წესების სია უნდა იყოს 0');
  });

  await asyncTest('ძველი კატეგორიების ავტომატური მიგრაცია და განახლება', async () => {
    localStorage.setItem('pf_active_mode', 'private');
    const storage = new MemoryStorageEngine();
    const state = new State.AppState(storage);
    await state.init();

    // ჩავწეროთ ძველი კატეგორია ბაზაში
    await state.storage.put('categories', { id: 'old_1', name: 'სასურსათო პროდუქტები', type: 'EXPENSE', color: '#ff0000' });
    // გავუშვათ სინქრონიზაცია
    await state.ensureDefaultCategoriesAndRules();
    await state.loadAll();

    const migrated = state.categories.find(c => c.id === 'old_1');
    assert(migrated, 'მიგრირებული კატეგორია უნდა მოიძებნოს');
    assert.strictEqual(migrated.name, 'სურსათი');
    assert.strictEqual(migrated.bgColor, '#dce9cb');
    assert.strictEqual(migrated.textColor, '#2c481f');
  });

  console.log('\n--- 7. THEME MODES (SYSTEM, LIGHT, DARK) TESTS ---');
  test('თემის რეჟიმების გადართვა (system -> light -> dark -> system)', () => {
    const Components = require('../js/ui/components.js');
    localStorage.clear();
    Components.setTheme('system', false);
    assert.strictEqual(Components.getThemeMode(), 'system');

    Components.toggleTheme();
    assert.strictEqual(Components.getThemeMode(), 'light');

    Components.toggleTheme();
    assert.strictEqual(Components.getThemeMode(), 'dark');

    Components.toggleTheme();
    assert.strictEqual(Components.getThemeMode(), 'system');
  });

  console.log(`\n========================================`);
  console.log(`ტესტების შედეგი: ჩაბარდა: ${passCount} | ჩაიჭრა: ${failCount}`);
  console.log(`========================================\n`);

  if (failCount > 0) {
    process.exit(1);
  }
}

runAllTests().catch(err => {
  console.error('ტესტების შესრულების კრიტიკული შეცდომა:', err);
  process.exit(1);
});
