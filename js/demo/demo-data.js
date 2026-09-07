/**
 * პირადი ფინანსები - Demo Dataset
 * სრულფასოვანი ქართული გამოგონილი მონაცემები პირველი გაცნობისთვის.
 */
(function (global) {
  'use strict';

  const Models = (global.PFApp && global.PFApp.Models) || (typeof require !== 'undefined' ? require('../core/models.js') : null);
  const Money = (global.PFApp && global.PFApp.Money) || (typeof require !== 'undefined' ? require('../core/money.js') : null);

  function getDemoData() {
    const today = new Date();
    const curYear = today.getFullYear();
    const curMonth = String(today.getMonth() + 1).padStart(2, '0');
    const monthStr = `${curYear}-${curMonth}`;

    // ანგარიშები
    const accounts = [
      {
        id: 'acc_demo_bog_gel',
        name: 'საქართველოს ბანკი - ძირითადი',
        bank: 'BOG',
        currency: 'GEL',
        initialBalance: 150000, // 1500.00 GEL
        initialDate: `${curYear}-${curMonth}-01`,
        isArchived: false,
        notes: 'სახელფასო ბარათი',
        createdAt: new Date().toISOString()
      },
      {
        id: 'acc_demo_tbc_usd',
        name: 'თიბისი ბანკი - შემნახველი',
        bank: 'TBC',
        currency: 'USD',
        initialBalance: 85000, // 850.00 USD
        initialDate: `${curYear}-${curMonth}-01`,
        isArchived: false,
        notes: 'დოლარის დანაზოგის ანგარიში',
        createdAt: new Date().toISOString()
      },
      {
        id: 'acc_demo_lib_gel',
        name: 'ლიბერთი ბანკი - კომუნალური',
        bank: 'LIBERTY',
        currency: 'GEL',
        initialBalance: 32000, // 320.00 GEL
        initialDate: `${curYear}-${curMonth}-01`,
        isArchived: false,
        notes: 'კომუნალურების გადასახდელად',
        createdAt: new Date().toISOString()
      },
      {
        id: 'acc_demo_cash_gel',
        name: 'საფულე (ნაღდი ფული)',
        bank: 'CASH',
        currency: 'GEL',
        initialBalance: 18000, // 180.00 GEL
        initialDate: `${curYear}-${curMonth}-01`,
        isArchived: false,
        notes: 'ჯიბის ნაღდი თანხა',
        createdAt: new Date().toISOString()
      }
    ];

    // კატეგორიები
    const categories = [
      // შემოსავალი
      { id: 'cat_inc_salary', name: 'ხელფასი', type: 'INCOME', color: '#10b981', icon: 'briefcase', isArchived: false },
      { id: 'cat_inc_freelance', name: 'ფრილანსი / ჰონორარი', type: 'INCOME', color: '#06b6d4', icon: 'laptop', isArchived: false },
      { id: 'cat_inc_invest', name: 'ინვესტიცია / დივიდენდი', type: 'INCOME', color: '#8b5cf6', icon: 'trending-up', isArchived: false },
      { id: 'cat_inc_other', name: 'სხვა შემოსავალი', type: 'INCOME', color: '#64748b', icon: 'plus-circle', isArchived: false },
      // ხარჯი
      { id: 'cat_exp_groceries', name: 'სასურსათო პროდუქტები', type: 'EXPENSE', color: '#f59e0b', icon: 'shopping-cart', isArchived: false },
      { id: 'cat_exp_cafe', name: 'კაფე და რესტორანი', type: 'EXPENSE', color: '#ef4444', icon: 'coffee', isArchived: false },
      { id: 'cat_exp_utilities', name: 'კომუნალურები და კავშირი', type: 'EXPENSE', color: '#3b82f6', icon: 'zap', isArchived: false },
      { id: 'cat_exp_transport', name: 'ტრანსპორტი და საწვავი', type: 'EXPENSE', color: '#ec4899', icon: 'truck', isArchived: false },
      { id: 'cat_exp_health', name: 'ჯანმრთელობა და აფთიაქი', type: 'EXPENSE', color: '#14b8a6', icon: 'activity', isArchived: false },
      { id: 'cat_exp_home', name: 'საოჯახო და ტანსაცმელი', type: 'EXPENSE', color: '#8b5cf6', icon: 'home', isArchived: false },
      { id: 'cat_exp_entertainment', name: 'გართობა და გამოწერები', type: 'EXPENSE', color: '#f97316', icon: 'film', isArchived: false },
      { id: 'cat_exp_other', name: 'სხვადასხვა ხარჯი', type: 'EXPENSE', color: '#64748b', icon: 'tag', isArchived: false }
    ];

    // ოპერაციები
    const transactions = [
      {
        id: 'tx_demo_01',
        date: `${curYear}-${curMonth}-02`,
        type: 'INCOME',
        amount: 350000, // 3500.00 GEL
        accountId: 'acc_demo_bog_gel',
        categoryId: 'cat_inc_salary',
        description: 'ხელფასის ჩარიცხვა შპს ტექნოლოგიები',
        bankTxId: 'BOG-SAL-001',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_02',
        date: `${curYear}-${curMonth}-03`,
        type: 'EXPENSE',
        amount: 6850, // 68.50 GEL
        accountId: 'acc_demo_bog_gel',
        categoryId: 'cat_exp_groceries',
        description: 'სუპერმარკეტი აგროჰაბი',
        bankTxId: 'BOG-POS-1002',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_03',
        date: `${curYear}-${curMonth}-04`,
        type: 'EXPENSE',
        amount: 3220, // 32.20 GEL
        accountId: 'acc_demo_bog_gel',
        categoryId: 'cat_exp_health',
        description: 'სააფთიაქო ქსელი PSP',
        bankTxId: 'BOG-POS-1003',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_04',
        date: `${curYear}-${curMonth}-05`,
        type: 'TRANSFER',
        amount: 20000, // 200.00 GEL განაღდება
        accountId: 'acc_demo_bog_gel',
        toAccountId: 'acc_demo_cash_gel',
        toAmount: 20000,
        description: 'ბანკომატიდან თანხის განაღდება საფულეში',
        bankTxId: 'BOG-ATM-044',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_05',
        date: `${curYear}-${curMonth}-06`,
        type: 'EXPENSE',
        amount: 8540, // 85.40 GEL
        accountId: 'acc_demo_lib_gel',
        categoryId: 'cat_exp_utilities',
        description: 'თელასი ელექტროენერგია',
        bankTxId: 'LIB-PAY-901',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_06',
        date: `${curYear}-${curMonth}-07`,
        type: 'EXPENSE',
        amount: 5000, // 50.00 GEL
        accountId: 'acc_demo_lib_gel',
        categoryId: 'cat_exp_utilities',
        description: 'მაგთიკომი ოპტიკური ინტერნეტი',
        bankTxId: 'LIB-PAY-902',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_07',
        date: `${curYear}-${curMonth}-08`,
        type: 'INCOME',
        amount: 55000, // 550.00 USD
        accountId: 'acc_demo_tbc_usd',
        categoryId: 'cat_inc_freelance',
        description: 'საერთაშორისო ფრილანს პროექტის ანაზღაურება',
        bankTxId: 'TBC-WIRE-88',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_08',
        date: `${curYear}-${curMonth}-10`,
        type: 'EXPENSE',
        amount: 9000, // 90.00 GEL
        accountId: 'acc_demo_bog_gel',
        categoryId: 'cat_exp_transport',
        description: 'ავტოგასამართი სადგური Gulf',
        bankTxId: 'BOG-POS-1008',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_09',
        date: `${curYear}-${curMonth}-12`,
        type: 'EXPENSE',
        amount: 4500, // 45.00 GEL
        accountId: 'acc_demo_bog_gel',
        categoryId: 'cat_exp_cafe',
        description: 'Wolt საკვების მიტანა',
        bankTxId: 'BOG-WOLT-51',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_10',
        date: `${curYear}-${curMonth}-14`,
        type: 'TRANSFER',
        amount: 81000, // 810.00 GEL (კონვერტაცია დოლარში)
        accountId: 'acc_demo_bog_gel',
        toAccountId: 'acc_demo_tbc_usd',
        toAmount: 30000, // 300.00 USD
        description: 'დანაზოგის გადარიცხვა დოლარის ანგარიშზე (კურსი ~2.70)',
        bankTxId: 'BOG-FX-12',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_11',
        date: `${curYear}-${curMonth}-16`,
        type: 'EXPENSE',
        amount: 1400, // 14.00 USD
        accountId: 'acc_demo_tbc_usd',
        categoryId: 'cat_exp_entertainment',
        description: 'Netflix & Spotify გამოწერა',
        bankTxId: 'TBC-SUB-201',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_12',
        date: `${curYear}-${curMonth}-18`,
        type: 'EXPENSE',
        amount: 11000, // 110.00 GEL
        accountId: 'acc_demo_bog_gel',
        categoryId: 'cat_exp_cafe',
        description: 'ვახშამი მეგობრებთან ერთად - რესტორანი შავი ლომი',
        bankTxId: 'BOG-POS-1014',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_13',
        date: `${curYear}-${curMonth}-20`,
        type: 'EXPENSE',
        amount: 2500, // 25.00 GEL ნაღდი
        accountId: 'acc_demo_cash_gel',
        categoryId: 'cat_exp_groceries',
        description: 'ხილი და ბოსტნეული უბნის მარკეტში',
        createdAt: new Date().toISOString()
      }
    ];

    // ბიუჯეტები
    const budgets = [
      {
        id: `${monthStr}_cat_exp_groceries_GEL`,
        month: monthStr,
        categoryId: 'cat_exp_groceries',
        currency: 'GEL',
        limitAmount: 70000 // 700.00 GEL
      },
      {
        id: `${monthStr}_cat_exp_cafe_GEL`,
        month: monthStr,
        categoryId: 'cat_exp_cafe',
        currency: 'GEL',
        limitAmount: 30000 // 300.00 GEL
      },
      {
        id: `${monthStr}_cat_exp_utilities_GEL`,
        month: monthStr,
        categoryId: 'cat_exp_utilities',
        currency: 'GEL',
        limitAmount: 20000 // 200.00 GEL
      },
      {
        id: `${monthStr}_cat_exp_transport_GEL`,
        month: monthStr,
        categoryId: 'cat_exp_transport',
        currency: 'GEL',
        limitAmount: 18000 // 180.00 GEL
      },
      {
        id: `${monthStr}_cat_exp_entertainment_USD`,
        month: monthStr,
        categoryId: 'cat_exp_entertainment',
        currency: 'USD',
        limitAmount: 5000 // 50.00 USD
      }
    ];

    // დანაზოგის მიზნები
    const goals = [
      {
        id: 'goal_demo_travel',
        title: 'მოგზაურობა ევროპაში',
        currency: 'USD',
        targetAmount: 200000, // 2000.00 USD
        currentAmount: 110000, // 1100.00 USD
        deadline: `${curYear}-11-30`,
        notes: 'საშემოდგომო შვებულების ბიუჯეტი',
        logs: [
          { id: 'log_1', date: `${curYear}-${curMonth}-01`, amount: 80000, type: 'DEPOSIT', note: 'საწყისი დანაზოგი' },
          { id: 'log_2', date: `${curYear}-${curMonth}-14`, amount: 30000, type: 'DEPOSIT', note: 'თვიური შენატანი' }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: 'goal_demo_emergency',
        title: 'უსაფრთხოების ბალიში (6 თვე)',
        currency: 'GEL',
        targetAmount: 1000000, // 10000.00 GEL
        currentAmount: 480000, // 4800.00 GEL
        deadline: null,
        notes: 'გაუთვალისწინებელი შემთხვევების ფონდი',
        logs: [
          { id: 'log_3', date: `${curYear}-${curMonth}-01`, amount: 480000, type: 'DEPOSIT', note: 'დაგროვილი თანხა' }
        ],
        createdAt: new Date().toISOString()
      }
    ];

    // ავტოკატეგორიზაციის წესები
    const rules = [
      { id: 'rule_1', keyword: 'ნიკორა', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
      { id: 'rule_2', keyword: 'აგროჰაბი', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
      { id: 'rule_3', keyword: 'ორი ნაბიჯი', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
      { id: 'rule_4', keyword: 'psp', categoryId: 'cat_exp_health', matchType: 'CONTAINS' },
      { id: 'rule_5', keyword: 'ავერსი', categoryId: 'cat_exp_health', matchType: 'CONTAINS' },
      { id: 'rule_6', keyword: 'თელასი', categoryId: 'cat_exp_utilities', matchType: 'CONTAINS' },
      { id: 'rule_7', keyword: 'მაგთი', categoryId: 'cat_exp_utilities', matchType: 'CONTAINS' },
      { id: 'rule_8', keyword: 'gulf', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
      { id: 'rule_9', keyword: 'socar', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
      { id: 'rule_10', keyword: 'wolt', categoryId: 'cat_exp_cafe', matchType: 'CONTAINS' },
      { id: 'rule_11', keyword: 'glovo', categoryId: 'cat_exp_cafe', matchType: 'CONTAINS' },
      { id: 'rule_12', keyword: 'ხელფას', categoryId: 'cat_inc_salary', matchType: 'CONTAINS' }
    ];

    return {
      accounts,
      categories,
      transactions,
      budgets,
      goals,
      rules,
      metadata: [{ key: 'isDemo', value: true }]
    };
  }

  const Demo = {
    getDemoData
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Demo;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.Demo = Demo;
  }
})(typeof window !== 'undefined' ? window : globalThis);
