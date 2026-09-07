/**
 * პირადი ფინანსები - Deduplication & Transfer Reconciliation Engine
 * დუბლიკატების ამოცნობა საბანკო ID-ით ან თარიღი/თანხით.
 * საკუთარ ანგარიშებს შორის გადარიცხვების კანდიდატების ამოცნობა.
 */
(function (global) {
  'use strict';

  /**
   * დუბლიკატების გადამოწმება არსებულ ოპერაციებთან შედარებით
   */
  function detectDuplicates(incomingTransactions, existingTransactions, targetAccountId) {
    const existingForAccount = existingTransactions.filter(t => t.accountId === targetAccountId || t.toAccountId === targetAccountId);

    const existingById = new Map();
    for (const t of existingForAccount) {
      if (t.bankTxId) {
        existingById.set(t.bankTxId.trim().toLowerCase(), t);
      }
    }

    return incomingTransactions.map(incoming => {
      // 1. შემოწმება საბანკო ID-ით (ყველაზე მაღალი სიზუსტე)
      if (incoming.bankTxId) {
        const key = incoming.bankTxId.trim().toLowerCase();
        if (existingById.has(key)) {
          return {
            ...incoming,
            isDuplicate: true,
            duplicateReason: 'საბანკო ID ემთხვევა არსებულ ოპერაციას (' + incoming.bankTxId + ')',
            matchedExistingId: existingById.get(key).id,
            skipByDefault: true
          };
        }
      }

      // 2. ფაზი შემოწმება: ზუსტი თარიღი + ზუსტი თანხა + ტიპი + მსგავსი აღწერა
      const fuzzyMatch = existingForAccount.find(ext => {
        if (ext.date !== incoming.date) return false;
        if (ext.amount !== incoming.amount) return false;
        if (ext.type !== incoming.type) return false;

        // აღწერის შედარება
        const desc1 = (incoming.description || '').toLowerCase();
        const desc2 = (ext.description || '').toLowerCase();
        if (desc1 === desc2) return true;
        if (desc1.includes(desc2) || desc2.includes(desc1)) return true;

        return false;
      });

      if (fuzzyMatch) {
        return {
          ...incoming,
          isDuplicate: true,
          duplicateReason: `იდენტური თარიღი (${incoming.date}), თანხა და აღწერა`,
          matchedExistingId: fuzzyMatch.id,
          skipByDefault: true
        };
      }

      return {
        ...incoming,
        isDuplicate: false,
        duplicateReason: null,
        skipByDefault: false
      };
    });
  }

  /**
   * გადარიცხვის კანდიდატების ამოცნობა (სხვადასხვა ანგარიშს შორის თანხვედრა)
   */
  function detectTransferCandidates(incomingList, allAccounts, existingTransactions) {
    const results = [];

    for (const item of incomingList) {
      const desc = (item.description || '').toLowerCase();
      const isTransferDesc = desc.includes('გადარიცხვა') || desc.includes('transfer') || desc.includes('საკუთარ') || desc.includes('ჩარიცხვა ანგარიშზე');

      // ვეძებთ სხვა ანგარიშების სახელებს აღწერაში
      let potentialToAccount = null;
      for (const acc of allAccounts) {
        if (acc.id === item.accountId) continue;
        const namePart = acc.name.toLowerCase().split(' ')[0];
        if (namePart && namePart.length > 3 && desc.includes(namePart)) {
          potentialToAccount = acc;
          break;
        }
      }

      if (isTransferDesc || potentialToAccount) {
        results.push({
          transaction: item,
          suggestedToAccount: potentialToAccount ? potentialToAccount.id : null,
          isTransferCandidate: true
        });
      } else {
        results.push({
          transaction: item,
          suggestedToAccount: null,
          isTransferCandidate: false
        });
      }
    }

    return results;
  }

  const Deduplicator = {
    detectDuplicates,
    detectTransferCandidates
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Deduplicator;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.Deduplicator = Deduplicator;
  }
})(typeof window !== 'undefined' ? window : globalThis);
