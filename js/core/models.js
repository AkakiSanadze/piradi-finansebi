/**
 * პირადი ფინანსები - Data Models & Validation
 */
(function (global) {
  'use strict';

  const Money = (global.PFApp && global.PFApp.Money) || (typeof require !== 'undefined' ? require('./money.js') : null);

  const BANK_DEFINITIONS = [
    { id: 'BOG', name: 'საქართველოს ბანკი', color: '#f37021', icon: 'bog' },
    { id: 'TBC', name: 'თიბისი ბანკი', color: '#00a3e0', icon: 'tbc' },
    { id: 'LIBERTY', name: 'ლიბერთი ბანკი', color: '#e30613', icon: 'liberty' },
    { id: 'CASH', name: 'ნაღდი ფული', color: '#2e7d32', icon: 'cash' },
    { id: 'OTHER', name: 'სხვა ბანკი / ორგანიზაცია', color: '#607d8b', icon: 'bank' }
  ];

  const TRANSACTION_TYPES = {
    INCOME: 'შემოსავალი',
    EXPENSE: 'ხარჯი',
    TRANSFER: 'გადარიცხვა'
  };

  /**
   * გენერირებს უნიკალურ ID-ს
   */
  function generateId(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * აბრუნებს მიმდინარე თარიღს YYYY-MM-DD ფორმატში (დროის სარტყლის ცდომილების გარეშე)
   */
  function getLocalDateString(dateObj = new Date()) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * ანგარიშის მოდელი
   */
  function createAccount(data = {}) {
    if (!data.name || !data.name.trim()) {
      throw new Error('ანგარიშის სახელი სავალდებულოა');
    }
    const currency = (data.currency || 'GEL').toUpperCase();
    if (!['GEL', 'USD'].includes(currency)) {
      throw new Error('დაუშვებელი ვალუტა. მხარდაჭერილია მხოლოდ GEL და USD');
    }

    return {
      id: data.id || generateId('acc'),
      name: data.name.trim(),
      bank: data.bank || 'BOG',
      currency: currency,
      initialBalance: Money ? Money.toCents(data.initialBalance) : Math.round((Number(data.initialBalance) || 0) * 100),
      initialDate: data.initialDate || getLocalDateString(),
      isArchived: Boolean(data.isArchived),
      notes: data.notes ? data.notes.trim() : '',
      createdAt: data.createdAt || new Date().toISOString()
    };
  }

  /**
   * ოპერაციის მოდელი
   */
  function createTransaction(data = {}) {
    const type = (data.type || 'EXPENSE').toUpperCase();
    if (!['INCOME', 'EXPENSE', 'TRANSFER'].includes(type)) {
      throw new Error('დაუშვებელი ოპერაციის ტიპი');
    }
    if (!data.date) {
      throw new Error('ოპერაციის თარიღი სავალდებულოა');
    }
    if (!data.accountId) {
      throw new Error('ანგარიშის მითითება სავალდებულოა');
    }

    const amount = Money ? Money.toCents(data.amount) : Math.round((Number(data.amount) || 0) * 100);
    if (amount <= 0) {
      throw new Error('თანხა უნდა იყოს 0-ზე მეტი');
    }

    // გადარიცხვის დამატებითი ვალიდაცია
    let toAccountId = null;
    let toAmount = null;
    let transferFee = 0;
    if (type === 'TRANSFER') {
      if (!data.toAccountId) {
        throw new Error('მიმღები ანგარიშის მითითება სავალდებულოა გადარიცხვისას');
      }
      if (data.accountId === data.toAccountId) {
        throw new Error('გადამრიცხველი და მიმღები ანგარიში არ შეიძლება იყოს ერთი და იგივე');
      }
      toAccountId = data.toAccountId;
      // თუ სხვადასხვა ვალუტაა ან განსხვავებული მიღებული თანხაა მითითებული
      toAmount = data.toAmount !== undefined && data.toAmount !== null
        ? (Money ? Money.toCents(data.toAmount) : Math.round((Number(data.toAmount) || 0) * 100))
        : amount;

      if (data.transferFee) {
        transferFee = Money ? Money.toCents(data.transferFee) : Math.round((Number(data.transferFee) || 0) * 100);
      }
    }

    return {
      id: data.id || generateId('tx'),
      date: data.date,
      type: type,
      amount: amount, // ყოველთვის დადებითი ინტეჯერი (თეთრები/ცენტები)
      accountId: data.accountId,
      toAccountId: toAccountId,
      toAmount: toAmount,
      transferFee: transferFee,
      categoryId: data.categoryId || null,
      description: data.description ? data.description.trim() : '',
      bankTxId: data.bankTxId ? String(data.bankTxId).trim() : null,
      importBatchId: data.importBatchId || null,
      createdAt: data.createdAt || new Date().toISOString()
    };
  }

  /**
   * კატეგორიის მოდელი
   */
  function createCategory(data = {}) {
    if (!data.name || !data.name.trim()) {
      throw new Error('კატეგორიის სახელი სავალდებულოა');
    }
    const type = (data.type || 'EXPENSE').toUpperCase();
    if (!['EXPENSE', 'INCOME'].includes(type)) {
      throw new Error('დაუშვებელი კატეგორიის ტიპი');
    }

    return {
      id: data.id || generateId('cat'),
      name: data.name.trim(),
      type: type,
      color: data.color || '#4f46e5',
      bgColor: data.bgColor || null,
      textColor: data.textColor || null,
      icon: data.icon || 'tag',
      isArchived: Boolean(data.isArchived)
    };
  }

  /**
   * ბიუჯეტის მოდელი (თვიური ლიმიტი ხარჯის კატეგორიაზე და ვალუტაზე)
   */
  function createBudget(data = {}) {
    if (!data.month || !/^\d{4}-\d{2}$/.test(data.month)) {
      throw new Error('თვე უნდა იყოს YYYY-MM ფორმატში');
    }
    if (!data.categoryId) {
      throw new Error('კატეგორიის მითითება სავალდებულოა');
    }
    const currency = (data.currency || 'GEL').toUpperCase();
    if (!['GEL', 'USD'].includes(currency)) {
      throw new Error('დაუშვებელი ვალუტა');
    }
    const limitAmount = Money ? Money.toCents(data.limitAmount) : Math.round((Number(data.limitAmount) || 0) * 100);
    if (limitAmount <= 0) {
      throw new Error('ბიუჯეტის ლიმიტი უნდა იყოს 0-ზე მეტი');
    }

    return {
      id: data.id || `${data.month}_${data.categoryId}_${currency}`,
      month: data.month,
      categoryId: data.categoryId,
      currency: currency,
      limitAmount: limitAmount
    };
  }

  /**
   * დანაზოგის მიზნის მოდელი
   * გაფრთხილება: მიზნის პროგრესი მხოლოდ ვირტუალურია და არ ცვლის ანგარიშის ნაშთს!
   */
  function createGoal(data = {}) {
    if (!data.title || !data.title.trim()) {
      throw new Error('მიზნის დასახელება სავალდებულოა');
    }
    const currency = (data.currency || 'GEL').toUpperCase();
    if (!['GEL', 'USD'].includes(currency)) {
      throw new Error('დაუშვებელი ვალუტა');
    }
    const targetAmount = Money ? Money.toCents(data.targetAmount) : Math.round((Number(data.targetAmount) || 0) * 100);
    if (targetAmount <= 0) {
      throw new Error('სამიზნე თანხა უნდა იყოს 0-ზე მეტი');
    }
    const currentAmount = data.currentAmount !== undefined
      ? (Money ? Money.toCents(data.currentAmount) : Math.round((Number(data.currentAmount) || 0) * 100))
      : 0;

    return {
      id: data.id || generateId('goal'),
      title: data.title.trim(),
      currency: currency,
      targetAmount: targetAmount,
      currentAmount: currentAmount,
      deadline: data.deadline || null,
      notes: data.notes ? data.notes.trim() : '',
      logs: Array.isArray(data.logs) ? data.logs : [],
      createdAt: data.createdAt || new Date().toISOString()
    };
  }

  /**
   * ავტო-კატეგორიზაციის წესის მოდელი
   */
  function createRule(data = {}) {
    if (!data.keyword || !data.keyword.trim()) {
      throw new Error('საკვანძო სიტყვა სავალდებულოა');
    }
    if (!data.categoryId) {
      throw new Error('კატეგორიის მითითება სავალდებულოა');
    }

    return {
      id: data.id || generateId('rule'),
      keyword: data.keyword.trim().toLowerCase(),
      categoryId: data.categoryId,
      matchType: data.matchType || 'CONTAINS' // 'CONTAINS' | 'EXACT'
    };
  }

  const Models = {
    BANK_DEFINITIONS,
    TRANSACTION_TYPES,
    generateId,
    getLocalDateString,
    createAccount,
    createTransaction,
    createCategory,
    createBudget,
    createGoal,
    createRule
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Models;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.Models = Models;
  }
})(typeof window !== 'undefined' ? window : globalThis);
