/**
 * პირადი ფინანსები - Auto Categorizer Engine
 * იყენებს მომხმარებლის მიერ განსაზღვრულ საკვანძო სიტყვების წესებს.
 * არ გადაწერს ხელით არჩეულ კატეგორიებს თვითნებურად.
 */
(function (global) {
  'use strict';

  function applyRulesToTransactions(transactions, rules, options = { overwriteManual: false }) {
    if (!rules || rules.length === 0) return transactions;

    const normalizedRules = rules.map(r => ({
      ...r,
      keyword: (r.keyword || '').toLowerCase().trim()
    })).filter(r => r.keyword.length > 0 && r.categoryId);

    return transactions.map(tx => {
      // თუ უკვე აქვს კატეგორია და გადაწერა არ არის ნებადართული
      if (tx.categoryId && !options.overwriteManual) {
        return tx;
      }

      const desc = (tx.description || '').toLowerCase();
      for (const rule of normalizedRules) {
        let isMatch = false;
        if (rule.matchType === 'EXACT') {
          isMatch = desc === rule.keyword;
        } else {
          isMatch = desc.includes(rule.keyword);
        }

        if (isMatch) {
          return {
            ...tx,
            categoryId: rule.categoryId,
            autoCategorizedByRuleId: rule.id
          };
        }
      }

      return tx;
    });
  }

  const AutoCategorizer = {
    applyRulesToTransactions
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AutoCategorizer;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.AutoCategorizer = AutoCategorizer;
  }
})(typeof window !== 'undefined' ? window : globalThis);
