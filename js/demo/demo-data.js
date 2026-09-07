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

    // კატეგორიები (14 ხარჯი + 2 შემოსავალი)
    const categories = [
      // შემოსავალი
      { id: 'cat_inc_salary', name: 'ხელფასი', type: 'INCOME', color: '#10b981', bgColor: '#d1fae5', textColor: '#065f46', icon: 'briefcase', isArchived: false },
      { id: 'cat_inc_other', name: 'სხვა შემოსავალი', type: 'INCOME', color: '#06b6d4', bgColor: '#cffafe', textColor: '#155e75', icon: 'plus-circle', isArchived: false },

      // ხარჯი
      { id: 'cat_exp_groceries', name: 'სურსათი', type: 'EXPENSE', color: '#2c481f', bgColor: '#dce9cb', textColor: '#2c481f', icon: 'shopping-cart', isArchived: false },
      { id: 'cat_exp_medical', name: 'სამედიცინო', type: 'EXPENSE', color: '#2a3243', bgColor: '#ddebff', textColor: '#2a3243', icon: 'activity', isArchived: false },
      { id: 'cat_exp_pharmacy', name: 'აფთიაქი', type: 'EXPENSE', color: '#133819', bgColor: '#dbeeef', textColor: '#133819', icon: 'activity', isArchived: false },
      { id: 'cat_exp_shipping', name: 'უცხოეთიდან ჩამოტანა', type: 'EXPENSE', color: '#3f4170', bgColor: '#c0e1ff', textColor: '#3f4170', icon: 'package', isArchived: false },
      { id: 'cat_exp_veg', name: 'ხილ-ბოსტანი', type: 'EXPENSE', color: '#3f4528', bgColor: '#bbe1ba', textColor: '#3f4528', icon: 'shopping-cart', isArchived: false },
      { id: 'cat_exp_utilities', name: 'კომუნალური', type: 'EXPENSE', color: '#131d38', bgColor: '#bac9e5', textColor: '#131d38', icon: 'zap', isArchived: false },
      { id: 'cat_exp_mobile', name: 'მობილური', type: 'EXPENSE', color: '#20444f', bgColor: '#ccddcc', textColor: '#20444f', icon: 'phone', isArchived: false },
      { id: 'cat_exp_household', name: 'საყოფაცხოვრებო', type: 'EXPENSE', color: '#153137', bgColor: '#92bbe0', textColor: '#153137', icon: 'home', isArchived: false },
      { id: 'cat_exp_parking', name: 'პარკინგი', type: 'EXPENSE', color: '#292e4b', bgColor: '#a3afdc', textColor: '#292e4b', icon: 'map-pin', isArchived: false },
      { id: 'cat_exp_transport', name: 'ტრანსპორტირება', type: 'EXPENSE', color: '#153a1f', bgColor: '#becead', textColor: '#153a1f', icon: 'truck', isArchived: false },
      { id: 'cat_exp_bank_fee', name: 'საპაკეტო ტარიფი (ბანკი)', type: 'EXPENSE', color: '#1f1f1f', bgColor: '#e9e8e8', textColor: '#1f1f1f', icon: 'bank', isArchived: false },
      { id: 'cat_exp_other', name: 'სხვადასხვა', type: 'EXPENSE', color: '#0a53a8', bgColor: '#0a53a8', textColor: '#ffffff', icon: 'tag', isArchived: false },
      { id: 'cat_exp_tech', name: 'ტექნიკა', type: 'EXPENSE', color: '#b10202', bgColor: '#b10202', textColor: '#ffffff', icon: 'laptop', isArchived: false },
      { id: 'cat_exp_renovation', name: 'რემონტი', type: 'EXPENSE', color: '#473822', bgColor: '#473822', textColor: '#dedcd8', icon: 'tool', isArchived: false }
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
        categoryId: 'cat_exp_pharmacy',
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
        categoryId: 'cat_exp_mobile',
        description: 'მაგთიკომი მობილური კავშირი',
        bankTxId: 'LIB-PAY-902',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_07',
        date: `${curYear}-${curMonth}-08`,
        type: 'INCOME',
        amount: 55000, // 550.00 USD
        accountId: 'acc_demo_tbc_usd',
        categoryId: 'cat_inc_other',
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
        categoryId: 'cat_exp_groceries',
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
        categoryId: 'cat_exp_other',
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
        categoryId: 'cat_exp_other',
        description: 'ვახშამი მეგობრებთან ერთად',
        bankTxId: 'BOG-POS-1014',
        createdAt: new Date().toISOString()
      },
      {
        id: 'tx_demo_13',
        date: `${curYear}-${curMonth}-20`,
        type: 'EXPENSE',
        amount: 2500, // 25.00 GEL ნაღდი
        accountId: 'acc_demo_cash_gel',
        categoryId: 'cat_exp_veg',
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
        id: `${monthStr}_cat_exp_mobile_GEL`,
        month: monthStr,
        categoryId: 'cat_exp_mobile',
        currency: 'GEL',
        limitAmount: 5000 // 50.00 GEL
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
      { id: 'rule_4', keyword: 'psp', categoryId: 'cat_exp_pharmacy', matchType: 'CONTAINS' },
      { id: 'rule_5', keyword: 'ავერსი', categoryId: 'cat_exp_pharmacy', matchType: 'CONTAINS' },
      { id: 'rule_6', keyword: 'თელასი', categoryId: 'cat_exp_utilities', matchType: 'CONTAINS' },
      { id: 'rule_7', keyword: 'მაგთი', categoryId: 'cat_exp_mobile', matchType: 'CONTAINS' },
      { id: 'rule_8', keyword: 'gulf', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
      { id: 'rule_9', keyword: 'socar', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
      { id: 'rule_10', keyword: 'wolt', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
      { id: 'rule_11', keyword: 'glovo', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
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
