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
  // 4. თიბისი ბანკის PDF ამონაწერის პარსერი (2D Coordinates & Table)
  // =========================================================================
  function cleanTbcDescription(descStr, infoStr) {
    let cleanInfo = (infoStr || '')
      .replace(/TBCBank_ის\s+MC\s+ბარათებით[^\n,]*/gi, '')
      .replace(/თიბისი\s+ბანკის\s+MC\s+ბარათებით[^\n,]*/gi, '')
      .replace(/სავაჭრო\s+ობიექტებში\s+სხვა\s+ბანკის[^\n,]*/gi, '')
      .replace(/მერჩანტებში\s+შესრულებული[^\n,]*/gi, '')
      .replace(/ტერმინალებში[^\n,]*/gi, '')
      .replace(/TBCBGE22/g, '')
      .replace(/GE\d{2}TB\d{16}/g, '')
      .replace(/[,;]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    let cleanDesc = (descStr || '').replace(/\s+/g, ' ').trim();
    if (cleanInfo.length > 0) {
      return cleanDesc + ' - ' + cleanInfo;
    }
    return cleanDesc;
  }

  function parseTbcPdfWithCoords(pages) {
    if (!Array.isArray(pages) || pages.length === 0) return [];
    const transactions = [];

    for (const page of pages) {
      const items = page.items;
      if (!items || items.length === 0) continue;

      // ვპოულობთ თარიღის სვეტის ელემენტებს (x: 40..80, ფორმატი DD/MM/YYYY)
      const dateItems = items
        .filter(it => it.x >= 40 && it.x <= 80 && /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(it.str))
        .sort((a, b) => b.y - a.y); // ზემოდან ქვემოთ

      for (let i = 0; i < dateItems.length; i++) {
        const dItem = dateItems[i];
        const topY = dItem.y + 10;
        const nextDate = dateItems[i + 1];
        const bottomY = nextDate ? nextDate.y + 3 : 25;

        // სტრიქონის ელემენტები Y-დიაპაზონში
        const rowItems = items.filter(it => it.y <= topY && it.y >= bottomY);

        // სვეტები TBC-ის განლაგებით:
        // დანიშნულება: x in [90, 340]
        // დამატებითი ინფო: x in [340, 630]
        // გასული თანხა: x in [630, 690] -> EXPENSE
        // შემოსული თანხა: x in [690, 750] -> INCOME
        // ბალანსი: x in [750, 820]
        const descParts = rowItems.filter(it => it.x >= 90 && it.x < 340).map(it => it.str);
        const infoParts = rowItems.filter(it => it.x >= 340 && it.x < 630).map(it => it.str);
        const paidOutItems = rowItems.filter(it => it.x >= 630 && it.x < 690 && /^\d+[\.,]\d{2}$/.test(it.str));
        const paidInItems = rowItems.filter(it => it.x >= 690 && it.x < 750 && /^\d+[\.,]\d{2}$/.test(it.str));

        let type = 'EXPENSE';
        let amountCents = 0;

        if (paidOutItems.length > 0) {
          type = 'EXPENSE';
          amountCents = Money.toCents(paidOutItems[0].str);
        } else if (paidInItems.length > 0) {
          type = 'INCOME';
          amountCents = Money.toCents(paidInItems[0].str);
        }

        if (amountCents === 0) continue;

        const date = normalizeDate(dItem.str);
        const rawFullDesc = (descParts.join(' ') + ' ' + infoParts.join(' ')).trim();

        let bankTxId = null;
        const idMatch = rawFullDesc.match(/\b(GE\d{2}TB\d{16})\b/);
        if (idMatch) bankTxId = idMatch[1];

        const cleanDesc = cleanTbcDescription(descParts.join(' '), infoParts.join(' '));

        transactions.push({
          date,
          amount: amountCents,
          type,
          description: cleanDesc || 'პირადი გადარიცხვა თიბისიში',
          bankTxId,
          currency: 'GEL'
        });
      }
    }

    return transactions;
  }

  // =========================================================================
  // 5. თიბისი ბანკის ტექსტური ხაზების პარსერი (Fallback)
  // =========================================================================
  function parseTbcPdfLines(lines) {
    if (!Array.isArray(lines) || lines.length === 0) return [];

    let runningBalance = null;
    for (const line of lines) {
      const obMatch = line.match(/საწყისი ნაშთი.*?([\d,]+\.\d{2})/i);
      if (obMatch) runningBalance = parseFloat(obMatch[1].replace(',', ''));
    }

    function isTbcHeaderOrNoise(str) {
      const s = str.trim();
      if (!s) return true;
      if (/^\d+\s*-\s*\d+$/.test(s)) return true; // გვერდის ნომრები: 1 - 2
      if (/^(თარიღი|date|დანიშნულება|description|დამატებითი ინფორმაცია|additional information|გასული|paid out|შემოსული|paid in|ბალანსი|balance|თანხა|amount)$/i.test(s)) return true;
      if (/^(ამონაწერი|account statement|ანგარიშის მფლობელი|account holder|საწყისი ნაშთი|საბოლოო ნაშთი|სულ გასული|სულ შემოსული|statements contain)/i.test(s)) return true;
      return false;
    }

    const dateRegex = /^(\d{1,2}\/\d{1,2}\/\d{4})/;
    const blocks = [];
    let currentBlock = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (isTbcHeaderOrNoise(line)) continue;

      const m = line.match(dateRegex);
      if (m) {
        if (currentBlock) blocks.push(currentBlock);
        currentBlock = [line];
      } else if (currentBlock) {
        if (!isTbcHeaderOrNoise(line)) {
          currentBlock.push(line);
        }
      }
    }
    if (currentBlock) blocks.push(currentBlock);

    const transactions = [];
    for (const b of blocks) {
      const cleanLines = b.filter(l => !/^\d+\s*-\s*\d+$/.test(l.trim()));
      const fullText = cleanLines.join(' ');
      const dateMatch = fullText.match(dateRegex);
      if (!dateMatch) continue;

      const date = normalizeDate(dateMatch[1]);
      if (!date) continue;

      // TBC სტრიქონი მთავრდება [თანხა] [ბალანსი] წყვილით
      const endMatch = fullText.match(/(\d+[\.,]\d{2})\s+(\d+[\.,]\d{2})\s*$/);
      if (!endMatch) continue;

      const amtFloat = parseFloat(endMatch[1].replace(',', '.'));
      const balFloat = parseFloat(endMatch[2].replace(',', '.'));
      const amountCents = Money.toCents(amtFloat);
      if (amountCents === 0) continue;

      let type = 'EXPENSE';
      if (runningBalance !== null) {
        const diff = Math.round((balFloat - runningBalance) * 100);
        if (diff === amountCents) {
          type = 'INCOME';
        } else if (-diff === amountCents) {
          type = 'EXPENSE';
        }
      } else {
        if (/salary|income|credit|refund|ჩარიცხვ|შემოსავალ|ხელფას/i.test(fullText)) {
          type = 'INCOME';
        }
      }
      runningBalance = balFloat;

      let desc = fullText
        .replace(dateRegex, '')
        .replace(/(\d+[\.,]\d{2})\s+(\d+[\.,]\d{2})\s*$/, '')
        .trim();

      const cleanDesc = cleanTbcDescription(desc, '');

      transactions.push({
        date,
        amount: amountCents,
        type,
        description: cleanDesc || 'თიბისი ოპერაცია',
        bankTxId: null,
        currency: 'GEL'
      });
    }

    return transactions;
  }

  // =========================================================================
  // 6. ზოგადი / BOG ტექსტური PDF ამონაწერის პარსერი
  // =========================================================================
  function parsePdfLines(lines, bankHint = 'BOG') {
    if (!Array.isArray(lines) || lines.length === 0) {
      throw new Error('PDF ფაილში ტექსტი ვერ მოიძებნა. თუ ფაილი სკანირებულია, ამ ვერსიაში OCR არ არის მხარდაჭერილი.');
    }

    // თუ ხაზები TBC-ის ფორმატის აღმოჩნდა
    const sampleText = lines.slice(0, 30).join(' ');
    if (bankHint === 'TBC' || /თიბისი|TBCBGE|GE\d{2}TB|TBCBank/i.test(sampleText)) {
      const tbcTxs = parseTbcPdfLines(lines);
      if (tbcTxs.length > 0) return tbcTxs;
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

      // ვასუფთავებთ ხაზის ასლს IBAN-ებისა და ბარათის ნომრებისგან თანხის ძებნისთვის,
      // რათა ანგარიშის 16-ნიშნა ნომერი არ აღიქვას თანხად
      const lineWithoutIbans = line
        .replace(/\bGE\d{2}[A-Za-z]{2}\d{16}\b/g, '')
        .replace(/\b\d{6}\*+\d{4}\b/g, '')
        .replace(/\b\d{1,2}[./-]\d{1,2}[./-]\d{4}\b/g, '');

      // ვამოწმებთ BOG-ის სპეციფიკურ ფორმატს: "თანხა:? GEL10.00" ან "თანხა GEL1,024.00"
      const explicitAmtMatch = lineWithoutIbans.match(/თანხა:?\s*([A-Za-z]{3})?\s*([0-9,]+(?:\.[0-9]{2})?)/i);
      if (explicitAmtMatch) {
        if (explicitAmtMatch[1]) currency = explicitAmtMatch[1].toUpperCase();
        const cleanAmt = explicitAmtMatch[2].replace(/,/g, '');
        amountCents = Money.toCents(cleanAmt);
      }

      // თუ explicit არ მოიძებნა, ვეძებთ ზოგად თანხის შაბლონს (-45.50 ან 3200.00)
      if (amountCents === 0) {
        const generalAmtMatch = lineWithoutIbans.match(/(?:^|\s)(-?\d{1,6}(?:,\d{3})*(?:\.\d{1,2})|-?\d+[.,]\d{1,2})(?:\s|$)/);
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
        .replace(/\s-?\d+[.,]\d+\s*$/, '')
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
   * ავტომატური არჩევა ბანკისა და ფორმატის მიხედვით
   */
  function parseStatement(fileResult, bankType = 'BOG') {
    if (fileResult.format === 'PDF') {
      const rawText = fileResult.rawText || (fileResult.lines ? fileResult.lines.join('\n') : '');
      const pages = fileResult.pages || (fileResult.lines && fileResult.lines.pages) || [];
      const lines = fileResult.lines || (rawText ? rawText.split('\n') : []);

      // ბანკის ავტომატური ამოცნობა PDF ტექსტიდან
      let detectedBank = bankType;
      if (/თიბისი|TBCBGE|GE\d{2}TB|TBCBank/i.test(rawText)) {
        detectedBank = 'TBC';
      } else if (/საქართველოს ბანკი|BAGAGE|GE\d{2}BG/i.test(rawText)) {
        detectedBank = 'BOG';
      } else if (/ლიბერთი|LBRTGE|GE\d{2}LB/i.test(rawText)) {
        detectedBank = 'LIBERTY';
      }

      if (detectedBank === 'TBC') {
        if (pages && pages.length > 0 && pages.some(p => p.items && p.items.length > 0)) {
          const tbcCoordTxs = parseTbcPdfWithCoords(pages);
          if (tbcCoordTxs.length > 0) return tbcCoordTxs;
        }
        return parseTbcPdfLines(lines);
      } else if (detectedBank === 'BOG') {
        return parsePdfLines(lines, 'BOG');
      } else {
        return parsePdfLines(lines, detectedBank);
      }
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
    parseTbcPdfWithCoords,
    parseTbcPdfLines,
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
