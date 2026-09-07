/**
 * პირადი ფინანსები - Bank Format Parsers & Normalizers
 * სპეციალიზებული ამომცნობები: საქართველოს ბანკი (BOG), თიბისი ბანკი (TBC), ლიბერთი ბანკი (LIBERTY).
 * ფილტრავს საწყის/საბოლოო ნაშთებს, შეჯამებებს და არასატრანზაქციო სტრიქონებს.
 */
(function (global) {
  'use strict';

  const Money = (global.PFApp && global.PFApp.Money) || (typeof require !== 'undefined' ? require('../core/money.js') : null);

  /**
   * თარიღის სტანდარტიზაცია YYYY-MM-DD ფორმატში (დროის სარტყლის ცდომილების გარეშე)
   */
  function normalizeDate(raw) {
    if (!raw) return null;
    const str = String(raw).trim();

    // YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      return str;
    }
    // DD.MM.YYYY ან DD/MM/YYYY ან DD-MM-YYYY
    const dmyMatch = str.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
    if (dmyMatch) {
      const d = dmyMatch[1].padStart(2, '0');
      const m = dmyMatch[2].padStart(2, '0');
      const y = dmyMatch[3];
      return `${y}-${m}-${d}`;
    }
    // YYYY.MM.DD ან YYYY/MM/DD
    const ymdMatch = str.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
    if (ymdMatch) {
      const y = ymdMatch[1];
      const m = ymdMatch[2].padStart(2, '0');
      const d = ymdMatch[3].padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    return null;
  }

  /**
   * ამოწმებს, ხომ არ არის სტრიქონი მეტამონაცემი ან შეჯამება
   */
  function isSummaryOrHeaderRow(rowText) {
    const lower = rowText.toLowerCase();
    const keywords = [
      'ამონაწერი', 'საწყისი ნაშთი', 'საბოლოო ნაშთი', 'ბრუნვა დებეტი', 'ბრუნვა კრედიტი',
      'სულ დებეტი', 'სულ კრედიტი', 'სულ შემოსავალი', 'სულ გასავალი', 'ნაშთი პერიოდის',
      'statement of account', 'opening balance', 'closing balance', 'total turnover',
      'total debit', 'total credit', 'account number', 'პერიოდი:'
    ];
    return keywords.some(kw => lower.includes(kw));
  }

  /**
   * პოულობს ცხრილის სათაურის (Header) სტრიქონს
   */
  function findHeaderRowIndex(rows) {
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const line = rows[i].join(' ').toLowerCase();
      if (
        (line.includes('თარიღი') || line.includes('date')) &&
        (line.includes('თანხა') || line.includes('amount') || line.includes('დებეტი') || line.includes('debit') || line.includes('დანიშნულება') || line.includes('details'))
      ) {
        return i;
      }
    }
    return -1;
  }

  // =========================================================================
  // 1. საქართველოს ბანკი (BOG)
  // =========================================================================
  function parseBOGTable(rows) {
    const headerIdx = findHeaderRowIndex(rows);
    if (headerIdx === -1) {
      throw new Error('საქართველოს ბანკის ფორმატის ცხრილის სათაურები ვერ მოიძებნა');
    }

    const headers = rows[headerIdx].map(h => String(h).trim().toLowerCase());
    const dateIdx = headers.findIndex(h => h.includes('თარიღი') || h.includes('date'));
    const descIdx = headers.findIndex(h => h.includes('დანიშნულება') || h.includes('details') || h.includes('nomination') || h.includes('აღწერა'));
    const amountIdx = headers.findIndex(h => h === 'თანხა' || h === 'amount');
    const docIdx = headers.findIndex(h => h.includes('დოკუმენტ') || h.includes('doc') || h.includes('ოპერაციის id') || h.includes('reference'));
    const currIdx = headers.findIndex(h => h.includes('ვალუტა') || h.includes('currency') || h.includes('ccy'));

    // თუ ცალკეა შემოსავალი / გასავალი
    const debitIdx = headers.findIndex(h => h.includes('გასავალი') || h.includes('დებეტი') || h.includes('debit'));
    const creditIdx = headers.findIndex(h => h.includes('შემოსავალი') || h.includes('კრედიტი') || h.includes('credit'));

    if (dateIdx === -1 || (amountIdx === -1 && debitIdx === -1 && creditIdx === -1)) {
      throw new Error('BOG ფორმატში ვერ მოიძებნა თარიღის ან თანხის სვეტი');
    }

    const transactions = [];

    for (let i = headerIdx + 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;
      const rowJoined = row.join(' ');
      if (isSummaryOrHeaderRow(rowJoined)) continue;

      const rawDate = row[dateIdx];
      const date = normalizeDate(rawDate);
      if (!date) continue; // თუ თარიღი არ არის ვალიდური, არ არის ტრანზაქციის ხაზი

      const desc = descIdx >= 0 ? (row[descIdx] || '') : '';
      const docNo = docIdx >= 0 ? (row[docIdx] || '') : null;
      const currency = currIdx >= 0 ? (row[currIdx] || '').toUpperCase() : null;

      let amountCents = 0;
      let type = 'EXPENSE';

      if (amountIdx >= 0 && row[amountIdx]) {
        const rawAmtStr = String(row[amountIdx]).replace(/[₾$]/g, '').trim();
        const rawCents = Money.toCents(rawAmtStr);
        if (rawCents === 0) continue;

        if (rawAmtStr.startsWith('-') || rawCents < 0) {
          type = 'EXPENSE';
          amountCents = Math.abs(rawCents);
        } else {
          // თუ ცალკეა ოპერაციის ტიპი მითითებული
          const typeIdx = headers.findIndex(h => h.includes('ტიპი') || h.includes('type'));
          const typeText = (typeIdx >= 0 ? String(row[typeIdx] || '') : '') + ' ' + desc;
          if (/salary|income|credit|deposit|refund|შემოსავალ|ჩარიცხვ|ხელფას|შეტან|დაბრუნებ|კრედიტ/i.test(typeText)) {
            type = 'INCOME';
          } else if (/გადახდ|გადარიცხვ|განაღდებ|საკომისიო|მომსახურებ|კომუნალურ|ხარჯ|გასავალ|payment|fee|purchase|debit/i.test(typeText)) {
            type = 'EXPENSE';
          } else {
            type = 'EXPENSE';
          }
          amountCents = Math.abs(rawCents);
        }
      } else if (debitIdx >= 0 || creditIdx >= 0) {
        const debitStr = debitIdx >= 0 ? String(row[debitIdx] || '').trim() : '';
        const creditStr = creditIdx >= 0 ? String(row[creditIdx] || '').trim() : '';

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
      }

      transactions.push({
        date,
        amount: amountCents,
        type,
        description: desc.trim(),
        bankTxId: docNo ? String(docNo).trim() : null,
        currency: currency === 'USD' ? 'USD' : (currency === 'GEL' ? 'GEL' : null)
      });
    }

    return transactions;
  }

  // =========================================================================
  // 2. თიბისი ბანკი (TBC)
  // =========================================================================
  function parseTBCTable(rows) {
    const headerIdx = findHeaderRowIndex(rows);
    if (headerIdx === -1) {
      throw new Error('თიბისი ბანკის ფორმატის ცხრილის სათაურები ვერ მოიძებნა');
    }

    const headers = rows[headerIdx].map(h => String(h).trim().toLowerCase());
    const dateIdx = headers.findIndex(h => h.includes('თარიღი') || h.includes('date'));
    const descIdx = headers.findIndex(h => h.includes('დანიშნულება') || h.includes('აღწერა') || h.includes('description') || h.includes('details'));
    const amountIdx = headers.findIndex(h => h === 'თანხა' || h === 'amount');
    const dcIdx = headers.findIndex(h => h.includes('დებეტ') || h.includes('კრედიტ') || h.includes('d/c') || h.includes('დ/კ'));
    const docIdx = headers.findIndex(h => h.includes('დოკუმენტ') || h.includes('საბუთ') || h.includes('doc') || h.includes('ნომერი'));
    const currIdx = headers.findIndex(h => h.includes('ვალუტა') || h.includes('currency') || h.includes('ccy'));

    if (dateIdx === -1 || amountIdx === -1) {
      throw new Error('TBC ფორმატში ვერ მოიძებნა თარიღის ან თანხის სვეტი');
    }

    const transactions = [];

    for (let i = headerIdx + 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;
      if (isSummaryOrHeaderRow(row.join(' '))) continue;

      const date = normalizeDate(row[dateIdx]);
      if (!date) continue;

      const rawAmtStr = String(row[amountIdx]).replace(/[₾$]/g, '').trim();
      const rawCents = Money.toCents(rawAmtStr);
      if (rawCents === 0) continue;

      let type = 'EXPENSE';
      const dcVal = dcIdx >= 0 ? String(row[dcIdx]).trim().toUpperCase() : '';

      if (dcVal === 'D' || dcVal === 'დ' || dcVal.includes('დებეტ') || dcVal.includes('გასავალ')) {
        type = 'EXPENSE';
      } else if (dcVal === 'C' || dcVal === 'კ' || dcVal.includes('კრედიტ') || dcVal.includes('შემოსავალ')) {
        type = 'INCOME';
      } else {
        type = (rawCents < 0 || rawAmtStr.startsWith('-')) ? 'EXPENSE' : 'INCOME';
      }

      const desc = descIdx >= 0 ? (row[descIdx] || '') : '';
      const docNo = docIdx >= 0 ? (row[docIdx] || '') : null;
      const currency = currIdx >= 0 ? (row[currIdx] || '').toUpperCase() : null;

      transactions.push({
        date,
        amount: Math.abs(rawCents),
        type,
        description: desc.trim(),
        bankTxId: docNo ? String(docNo).trim() : null,
        currency: currency === 'USD' ? 'USD' : (currency === 'GEL' ? 'GEL' : null)
      });
    }

    return transactions;
  }

  // =========================================================================
  // 3. ლიბერთი ბანკი (LIBERTY)
  // =========================================================================
  function parseLibertyTable(rows) {
    const headerIdx = findHeaderRowIndex(rows);
    if (headerIdx === -1) {
      throw new Error('ლიბერთი ბანკის ფორმატის ცხრილის სათაურები ვერ მოიძებნა');
    }

    const headers = rows[headerIdx].map(h => String(h).trim().toLowerCase());
    const dateIdx = headers.findIndex(h => h.includes('თარიღი') || h.includes('date'));
    const descIdx = headers.findIndex(h => h.includes('დანიშნულება') || h.includes('აღწერა') || h.includes('დეტალები'));
    const amountIdx = headers.findIndex(h => h.includes('თანხა') || h.includes('amount'));
    const docIdx = headers.findIndex(h => h.includes('დოკუმენტ') || h.includes('doc'));
    const typeIdx = headers.findIndex(h => h.includes('ტიპი') || h.includes('type'));
    const currIdx = headers.findIndex(h => h.includes('ვალუტა') || h.includes('currency'));

    if (dateIdx === -1 || amountIdx === -1) {
      throw new Error('Liberty ფორმატში ვერ მოიძებნა თარიღის ან თანხის სვეტი');
    }

    const transactions = [];

    for (let i = headerIdx + 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;
      if (isSummaryOrHeaderRow(row.join(' '))) continue;

      const date = normalizeDate(row[dateIdx]);
      if (!date) continue;

      const rawAmtStr = String(row[amountIdx]).replace(/[₾$]/g, '').trim();
      const rawCents = Money.toCents(rawAmtStr);
      if (rawCents === 0) continue;

      let type = 'EXPENSE';
      const typeVal = typeIdx >= 0 ? String(row[typeIdx]).toLowerCase() : '';
      if (typeVal.includes('შემოსავალ') || typeVal.includes('credit')) {
        type = 'INCOME';
      } else if (typeVal.includes('ხარჯ') || typeVal.includes('გასავალ') || typeVal.includes('debit')) {
        type = 'EXPENSE';
      } else {
        type = (rawCents < 0 || rawAmtStr.startsWith('-')) ? 'EXPENSE' : 'INCOME';
      }

      const desc = descIdx >= 0 ? (row[descIdx] || '') : '';
      const docNo = docIdx >= 0 ? (row[docIdx] || '') : null;
      const currency = currIdx >= 0 ? (row[currIdx] || '').toUpperCase() : null;

      transactions.push({
        date,
        amount: Math.abs(rawCents),
        type,
        description: desc.trim(),
        bankTxId: docNo ? String(docNo).trim() : null,
        currency: currency === 'USD' ? 'USD' : (currency === 'GEL' ? 'GEL' : null)
      });
    }

    return transactions;
  }

  // =========================================================================
  // 4. ტექსტური PDF ამონაწერის პარსერი (BOG & TBC & Liberty)
  // =========================================================================
  function parsePdfLines(lines, bankHint = 'BOG') {
    if (!Array.isArray(lines) || lines.length === 0) {
      throw new Error('PDF ფაილში ტექსტი ვერ მოიძებნა. თუ ფაილი სკანირებულია, ამ ვერსიაში OCR არ არის მხარდაჭერილი.');
    }

    const transactions = [];
    const dateRegex = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[./-]\d{1,2}[./-]\d{4})\b/;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (isSummaryOrHeaderRow(line)) continue;

      const dateMatch = line.match(dateRegex);
      if (!dateMatch) continue;

      const date = normalizeDate(dateMatch[1]);
      if (!date) continue;

      // 1. თანხისა და ვალუტის ამოღება
      let amountCents = 0;
      let currency = null;

      // ვამოწმებთ BOG-ის სპეციფიკურ ფორმატს: "თანხა:? GEL10.00" ან "თანხა GEL1,024.00"
      const explicitAmtMatch = line.match(/თანხა:?\s*([A-Za-z]{3})?\s*([0-9,]+(?:\.[0-9]{2})?)/i);
      if (explicitAmtMatch) {
        if (explicitAmtMatch[1]) currency = explicitAmtMatch[1].toUpperCase();
        const cleanAmt = explicitAmtMatch[2].replace(/,/g, '');
        amountCents = Money.toCents(cleanAmt);
      }

      // თუ explicit არ მოიძებნა, ვეძებთ ზოგად თანხის შაბლონს (-45.50 ან 3200.00)
      if (amountCents === 0) {
        const generalAmtMatch = line.match(/(-?\d+[\s,]?\d*[.,]\d{1,2})/);
        if (generalAmtMatch) {
          const cleanAmt = generalAmtMatch[1].replace(/\s+/g, '').replace(/,/g, '.');
          amountCents = Math.abs(Money.toCents(cleanAmt));
        }
      }

      if (amountCents === 0) continue;

      // 2. ოპერაციის ტიპი: EXPENSE vs INCOME
      let type = 'EXPENSE';
      const endAmountMatch = line.match(/\s(-?\d+[.,]\d+)\s*$/);

      if (endAmountMatch && endAmountMatch[1].startsWith('-')) {
        type = 'EXPENSE';
      } else if (endAmountMatch && !endAmountMatch[1].startsWith('-') && parseFloat(endAmountMatch[1].replace(',', '.')) > 0) {
        type = 'INCOME';
      } else if (/salary|income|refund|deposit|ჩარიცხვ|შემოსავალ|ხელფას|შეტან|დაბრუნებ|კრედიტ/i.test(line)) {
        type = 'INCOME';
      } else if (/\b-\d/.test(line)) {
        type = 'EXPENSE';
      } else if (/გადახდ|გადარიცხვ|განაღდებ|საკომისიო|მომსახურებ|კომუნალურ|ხარჯ|გასავალ|payment|fee|purchase/i.test(line)) {
        type = 'EXPENSE';
      } else {
        type = 'EXPENSE';
      }

      // 3. აღწერისა და დოკუმენტის ნომრის ამოღება ხაზიდან
      let desc = line
        .replace(dateMatch[0], '')
        .replace(/\s-?\d+[.,]\d+\s*$/, '') // სტრიქონის ბოლოში მყოფი ციფრი (-10,0 ან 15,0)
        .replace(/[|;]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      // დოკუმენტის ID-ს ამოღება
      let bankTxId = null;
      const idMatch = desc.match(/\b([A-Za-z0-9]+-[A-Za-z0-9]+-\d+|\bBOG-\S+|\bTBC-\S+|\bLB-\S+)\b/);
      if (idMatch) {
        bankTxId = idMatch[1];
        desc = desc.replace(bankTxId, '').trim();
      }

      if (!currency) {
        currency = line.includes('USD') ? 'USD' : (line.includes('GEL') ? 'GEL' : null);
      }

      transactions.push({
        date,
        amount: amountCents,
        type,
        description: desc || 'ამონაწერის ოპერაცია',
        bankTxId,
        currency: currency === 'USD' ? 'USD' : (currency === 'GEL' ? 'GEL' : null)
      });
    }

    if (transactions.length === 0) {
      throw new Error('PDF ამონაწერის სტრუქტურის ამოცნობა ვერ მოხერხდა. გთხოვთ გამოიყენოთ ბანკის აპლიკაციიდან ექსპორტირებული ტექსტური PDF ან CSV/Excel ფორმატი.');
    }

    return transactions;
  }

  /**
   * ავტომატური არჩევა ბანკის მიხედვით
   */
  function parseStatement(fileResult, bankType = 'BOG') {
    if (fileResult.format === 'PDF') {
      return parsePdfLines(fileResult.lines || (fileResult.rawText ? fileResult.rawText.split('\n') : []), bankType);
    }

    const rows = fileResult.rows;
    if (!rows || rows.length === 0) {
      throw new Error('ფაილში მონაცემთა სტრიქონები ვერ მოიძებნა');
    }

    if (bankType === 'BOG') {
      return parseBOGTable(rows);
    } else if (bankType === 'TBC') {
      return parseTBCTable(rows);
    } else if (bankType === 'LIBERTY') {
      return parseLibertyTable(rows);
    } else {
      // ზოგადი მცდელობა BOG -> TBC -> Liberty თანმიმდევრობით
      try { return parseBOGTable(rows); } catch (e) {
        try { return parseTBCTable(rows); } catch (e2) {
          return parseLibertyTable(rows);
        }
      }
    }
  }

  const BankParsers = {
    normalizeDate,
    isSummaryOrHeaderRow,
    findHeaderRowIndex,
    parseBOGTable,
    parseTBCTable,
    parseLibertyTable,
    parsePdfLines,
    parseStatement
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BankParsers;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.BankParsers = BankParsers;
  }
})(typeof window !== 'undefined' ? window : globalThis);
