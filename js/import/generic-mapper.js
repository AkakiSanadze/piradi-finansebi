/**
 * პირადი ფინანსები - Generic Column Mapping Wizard Helper
 * უცნობი ცხრილური ფორმატებისთვის სვეტების ხელით დაკავშირება.
 */
(function (global) {
  'use strict';

  const Money = (global.PFApp && global.PFApp.Money) || (typeof require !== 'undefined' ? require('../core/money.js') : null);
  const BankParsers = (global.PFApp && global.PFApp.BankParsers) || (typeof require !== 'undefined' ? require('./bank-parsers.js') : null);

  /**
   * ასრულებს იმპორტს მომხმარებლის მიერ არჩეული სვეტების რუკის (Mapping) მიხედვით
   */
  function parseWithMapping(rows, mapping) {
    // mapping: {
    //   skipRows: 1,
    //   dateCol: 0,
    //   descCol: 1,
    //   amountMode: 'SINGLE' | 'SEPARATE',
    //   amountCol: 2,
    //   debitCol: null,
    //   creditCol: null,
    //   idCol: null,
    //   currencyCol: null
    // }

    const skipRows = Number(mapping.skipRows) || 0;
    const transactions = [];

    for (let i = skipRows; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;
      if (BankParsers && BankParsers.isSummaryOrHeaderRow(row.join(' '))) continue;

      const rawDate = row[mapping.dateCol];
      const date = BankParsers ? BankParsers.normalizeDate(rawDate) : String(rawDate);
      if (!date) continue;

      let type = 'EXPENSE';
      let amountCents = 0;

      if (mapping.amountMode === 'SEPARATE') {
        const debitStr = mapping.debitCol !== null && mapping.debitCol !== undefined ? String(row[mapping.debitCol] || '') : '';
        const creditStr = mapping.creditCol !== null && mapping.creditCol !== undefined ? String(row[mapping.creditCol] || '') : '';

        const debitCents = Math.abs(Money.toCents(debitStr));
        const creditCents = Math.abs(Money.toCents(creditStr));

        if (debitCents > 0) {
          type = 'EXPENSE';
          amountCents = debitCents;
        } else if (creditCents > 0) {
          type = 'INCOME';
          amountCents = creditCents;
        } else {
          continue;
        }
      } else {
        const amtRaw = row[mapping.amountCol];
        const amtStr = String(amtRaw || '').replace(/[₾$]/g, '').trim();
        const rawCents = Money.toCents(amtStr);
        if (rawCents === 0) continue;

        if (amtStr.startsWith('-') || rawCents < 0) {
          type = 'EXPENSE';
          amountCents = Math.abs(rawCents);
        } else {
          type = 'INCOME';
          amountCents = Math.abs(rawCents);
        }
      }

      const desc = mapping.descCol !== null && mapping.descCol !== undefined ? String(row[mapping.descCol] || '').trim() : '';
      const docId = mapping.idCol !== null && mapping.idCol !== undefined ? String(row[mapping.idCol] || '').trim() : null;

      transactions.push({
        date,
        amount: amountCents,
        type,
        description: desc || 'იმპორტირებული ოპერაცია',
        bankTxId: docId || null
      });
    }

    return transactions;
  }

  const GenericMapper = {
    parseWithMapping
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GenericMapper;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.GenericMapper = GenericMapper;
  }
})(typeof window !== 'undefined' ? window : globalThis);
