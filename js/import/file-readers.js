/**
 * პირადი ფინანსები - Local File Readers
 * კითხულობს CSV, XLS, XLSX და PDF ფაილებს მხოლოდ მოწყობილობის მეხსიერებაში.
 */
(function (global) {
  'use strict';

  const XLSX = global.XLSX || (typeof require !== 'undefined' ? require('../../vendor/xlsx.full.min.js') : null);
  const PdfExtractor = (global.PFApp && global.PFApp.PdfExtractor) || (typeof require !== 'undefined' ? require('../../vendor/pdf-text-extractor.js') : null);

  /**
   * სუფთა JS CSV პარსერი, რომელიც სწორად ამუშავებს ბრჭყალებს, მძიმეებს და წერტილ-მძიმეებს
   */
  function parseCSV(text) {
    if (!text) return [];

    // ვხსნით UTF-8 BOM-ს თუ არსებობს
    let cleanText = text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text;

    // დელიმიტერის დეტექცია პირველი ხაზის მიხედვით
    const firstLine = cleanText.split(/\r?\n/)[0] || '';
    let delimiter = ',';
    const commaCount = (firstLine.match(/,/g) || []).length;
    const semicolonCount = (firstLine.match(/;/g) || []).length;
    const tabCount = (firstLine.match(/\t/g) || []).length;

    if (semicolonCount > commaCount && semicolonCount >= tabCount) {
      delimiter = ';';
    } else if (tabCount > commaCount && tabCount > semicolonCount) {
      delimiter = '\t';
    }

    const rows = [];
    let currentRow = [];
    let currentCell = '';
    let inQuotes = false;

    for (let i = 0; i < cleanText.length; i++) {
      const char = cleanText[i];
      const nextChar = cleanText[i + 1];

      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          currentCell += '"';
          i++; // გამოტოვება
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === delimiter && !inQuotes) {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if ((char === '\r' || char === '\n') && !inQuotes) {
        if (char === '\r' && nextChar === '\n') {
          i++;
        }
        currentRow.push(currentCell.trim());
        if (currentRow.some(c => c.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }

    if (currentCell.length > 0 || currentRow.length > 0) {
      currentRow.push(currentCell.trim());
      if (currentRow.some(c => c.length > 0)) {
        rows.push(currentRow);
      }
    }

    return rows;
  }

  /**
   * კითხულობს Excel (XLS / XLSX) ფაილს SheetJS-ის მეშვეობით
   */
  function parseExcel(arrayBuffer) {
    if (!XLSX) {
      throw new Error('SheetJS (XLSX) ბიბლიოთეკა არ არის ხელმისაწვდომი');
    }
    const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return [];
    }
    const worksheet = workbook.Sheets[firstSheetName];
    // გამოაქვს მასივი მასივების სახით (header: 1)
    const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    // ვასუფთავებთ და ვგარდაქმნით სტრიქონებად
    return rawRows.map(row => {
      if (!Array.isArray(row)) return [];
      return row.map(cell => {
        if (cell instanceof Date) {
          const y = cell.getFullYear();
          const m = String(cell.getMonth() + 1).padStart(2, '0');
          const d = String(cell.getDate()).padStart(2, '0');
          return `${y}-${m}-${d}`;
        }
        return String(cell !== null && cell !== undefined ? cell : '').trim();
      });
    }).filter(row => row.some(cell => cell.length > 0));
  }

  /**
   * კითხულობს ბრაუზერის File ობიექტს
   */
  async function readFile(file) {
    const filename = (file.name || '').toLowerCase();

    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      if (filename.endsWith('.csv') || filename.endsWith('.txt')) {
        reader.onload = (e) => {
          try {
            const text = e.target.result;
            const rows = parseCSV(text);
            resolve({
              format: 'CSV',
              filename: file.name,
              rows,
              rawText: text
            });
          } catch (err) {
            reject(new Error(`CSV ფაილის წაკითხვის შეცდომა: ${err.message}`));
          }
        };
        reader.onerror = () => reject(new Error('ფაილის წაკითხვა ვერ მოხერხდა'));
        reader.readAsText(file);
      } else if (filename.endsWith('.xlsx') || filename.endsWith('.xls')) {
        reader.onload = (e) => {
          try {
            const buf = e.target.result;
            const rows = parseExcel(buf);
            resolve({
              format: 'EXCEL',
              filename: file.name,
              rows
            });
          } catch (err) {
            reject(new Error(`Excel ფაილის წაკითხვის შეცდომა: ${err.message}`));
          }
        };
        reader.onerror = () => reject(new Error('ფაილის წაკითხვა ვერ მოხერხდა'));
        reader.readAsArrayBuffer(file);
      } else if (filename.endsWith('.pdf')) {
        reader.onload = async (e) => {
          try {
            const buf = e.target.result;
            if (!PdfExtractor) {
              throw new Error('PDF პარსერი არ არის ჩატვირთული');
            }
            const pdfResult = await PdfExtractor.extractTextFromPdf(buf);
            const lines = Array.isArray(pdfResult) ? pdfResult : (pdfResult.lines || []);
            const pages = pdfResult.pages || (lines && lines.pages) || [];
            resolve({
              format: 'PDF',
              filename: file.name,
              lines,
              pages,
              rawText: lines.join('\n')
            });
          } catch (err) {
            reject(new Error(`PDF ფაილის წაკითხვის შეცდომა: ${err.message}`));
          }
        };
        reader.onerror = () => reject(new Error('ფაილის წაკითხვა ვერ მოხერხდა'));
        reader.readAsArrayBuffer(file);
      } else {
        reject(new Error('მხარდაჭერილია მხოლოდ CSV, XLS, XLSX და PDF ფორმატები'));
      }
    });
  }

  const FileReaders = {
    parseCSV,
    parseExcel,
    readFile
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FileReaders;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.FileReaders = FileReaders;
  }
})(typeof window !== 'undefined' ? window : globalThis);
