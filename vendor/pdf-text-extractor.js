/**
 * პირადი ფინანსები - Local PDF Text Extractor
 * მუშაობს 100% ლოკალურად, ოფლაინში, ყოველგვარი გარე ქსელური მოთხოვნებისა და Web Worker CORS შეზღუდვების გარეშე.
 * იყენებს pdf.min.js-ს თუ ხელმისაწვდომია, ან ჩაშენებულ სუფთა JS PDF ნაკადის პარსერს DecompressionStream-ით.
 */
(function (global) {
  'use strict';

  /**
   * შიდა მსუბუქი PDF ნაკადის ტექსტის ამომღები
   */
  async function parsePdfDirect(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const textDecoder = new TextDecoder('latin1');
    const fullContent = textDecoder.decode(bytes);

    const extractedLines = [];

    // ვეძებთ stream ... endstream ბლოკებს
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match;

    while ((match = streamRegex.exec(fullContent)) !== null) {
      const streamStart = match.index + match[0].indexOf('\n') + 1;
      const rawStream = match[1];

      // ვამოწმებთ, არის თუ არა ნაკადი შეკუმშული (FlateDecode)
      const objHeader = fullContent.substring(Math.max(0, match.index - 300), match.index);
      let streamData = null;

      if (objHeader.includes('/FlateDecode')) {
        try {
          // ვიყენებთ ბრაუზერის ჩაშენებულ DecompressionStream-ს
          if (typeof DecompressionStream !== 'undefined') {
            const streamBytes = bytes.subarray(streamStart, streamStart + rawStream.length);
            const ds = new DecompressionStream('deflate');
            const writer = ds.writable.getWriter();
            writer.write(streamBytes);
            writer.close();
            const response = new Response(ds.readable);
            const decompressedBuf = await response.arrayBuffer();
            streamData = new TextDecoder('utf-8').decode(decompressedBuf);
          }
        } catch (e) {
          // შეკუმშვის დეკოდირება ვერ მოხერხდა ამ ნაკადზე
        }
      } else {
        streamData = rawStream;
      }

      if (streamData) {
        extractTextFromPdfStream(streamData, extractedLines);
      }
    }

    // თუ stream ბლოკებიდან ტექსტი ამოვიღეთ
    if (extractedLines.length > 0) {
      return extractedLines;
    }

    // ალტერნატიული პირდაპირი ტექსტური ძებნა
    extractTextFromPdfStream(fullContent, extractedLines);
    return extractedLines;
  }

  function extractTextFromPdfStream(content, linesArray) {
    // PDF ოპერატორები: (...) Tj, [...] TJ, ' (ახალი ხაზი და Tj), "
    // ასევე ვამუშავებთ BT ... ET (Begin Text ... End Text)
    const tjRegex = /\(([^)]*)\)\s*(?:Tj|'|")/g;
    let m;
    let currentLine = [];

    const tokens = content.split(/\r?\n/);
    for (const token of tokens) {
      let foundInToken = false;
      while ((m = tjRegex.exec(token)) !== null) {
        const txt = decodePdfString(m[1]);
        if (txt.trim()) {
          currentLine.push(txt);
          foundInToken = true;
        }
      }

      // TJ მასივის დამუშავება: [(T) 10 (e) 20 (xt)] TJ
      if (token.includes('TJ')) {
        const arrayMatches = token.match(/\[(.*?)\]\s*TJ/);
        if (arrayMatches) {
          const parts = arrayMatches[1].match(/\(([^)]*)\)/g);
          if (parts) {
            const joined = parts.map(p => decodePdfString(p.slice(1, -1))).join('');
            if (joined.trim()) {
              currentLine.push(joined);
              foundInToken = true;
            }
          }
        }
      }

      if (token.includes('ET') || token.includes('T*') || token.includes("'") || token.includes('TD')) {
        if (currentLine.length > 0) {
          linesArray.push(currentLine.join(' '));
          currentLine = [];
        }
      }
    }

    if (currentLine.length > 0) {
      linesArray.push(currentLine.join(' '));
    }
  }

  function decodePdfString(str) {
    return str
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\b/g, '\b')
      .replace(/\\f/g, '\f')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\')
      .replace(/\\(\d{3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
  }

  /**
   * მთავარი საჯარო ფუნქცია ტექსტის ამოსაღებად PDF ფაილიდან
   */
  async function extractTextFromPdf(arrayBuffer) {
    // 1. თუ pdfjsLib ხელმისაწვდომია და მუშაობს
    if (global.pdfjsLib && typeof global.pdfjsLib.getDocument === 'function') {
      try {
        const loadingTask = global.pdfjsLib.getDocument({
          data: new Uint8Array(arrayBuffer),
          disableWorker: true // მუშაობს Worker-ის გარეშე file://-შიც
        });
        const pdf = await loadingTask.promise;
        const allLines = [];
        const pages = [];

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const textContent = await page.getTextContent();
          
          const pageItems = textContent.items.map(item => ({
            str: item.str ? item.str.trim() : '',
            x: item.transform ? Math.round(item.transform[4]) : 0,
            y: item.transform ? Math.round(item.transform[5]) : 0,
            w: item.width ? Math.round(item.width) : 0,
            h: item.height ? Math.round(item.height) : 0
          })).filter(it => it.str && it.str.length > 0);

          pages.push({
            pageNumber: pageNum,
            items: pageItems
          });

          let lastY = null;
          let currentLineParts = [];

          for (const item of textContent.items) {
            const text = item.str;
            if (!text.trim()) continue;

            const y = item.transform ? Math.round(item.transform[5]) : null;
            if (lastY !== null && y !== null && Math.abs(y - lastY) > 5) {
              if (currentLineParts.length > 0) {
                allLines.push(currentLineParts.join(' '));
                currentLineParts = [];
              }
            }
            currentLineParts.push(text);
            lastY = y;
          }

          if (currentLineParts.length > 0) {
            allLines.push(currentLineParts.join(' '));
          }
        }

        if (allLines.length > 0) {
          allLines.pages = pages;
          return allLines;
        }
      } catch (e) {
        console.warn('pdfjsLib ექსტრაქცია ვერ მოხერხდა, გადავდივართ პირდაპირ პარსერზე:', e);
      }
    }

    // 2. სათადარიგო სუფთა JS პარსერი
    return await parsePdfDirect(arrayBuffer);
  }

  const PdfExtractor = {
    extractTextFromPdf
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PdfExtractor;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.PdfExtractor = PdfExtractor;
  }
})(typeof window !== 'undefined' ? window : globalThis);
