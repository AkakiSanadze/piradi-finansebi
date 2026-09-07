/**
 * პირადი ფინანსები - Bank Statement Import Wizard
 */
(function (global) {
  'use strict';

  const Money = global.PFApp.Money;
  const Components = global.PFApp.Components;
  const Models = global.PFApp.Models;
  const FileReaders = global.PFApp.FileReaders;
  const BankParsers = global.PFApp.BankParsers;
  const GenericMapper = global.PFApp.GenericMapper;
  const Deduplicator = global.PFApp.Deduplicator;
  const AutoCategorizer = global.PFApp.AutoCategorizer;

  let currentParsedItems = []; // დამუშავებული კანდიდატები
  let parsedFileResult = null;  // ფაილის ნედლი შედეგი
  let selectedAccountId = '';
  let selectedBank = 'BOG';

  function renderImport() {
    const state = global.PFApp.state;
    const container = document.getElementById('tab-import');
    if (!container || !state) return;

    const isDemo = state.mode === 'demo';
    const accounts = state.accounts.filter(a => !a.isArchived);

    container.innerHTML = `
      <!-- Demo Mode Guard Banner -->
      ${isDemo ? `
        <div class="card" style="border-left: 4px solid var(--color-warning); background-color: var(--color-warning-subtle); margin-bottom: 20px;">
          <h3 style="font-size: 15px; font-weight: 700; color: #92400e; margin-bottom: 6px;">
            ⚠️ იმპორტისთვის საჭიროა პირად რეჟიმზე გადასვლა
          </h3>
          <p style="font-size: 13.5px; color: #78350f; margin-bottom: 12px;">
            თქვენ იმყოფებით დემო რეჟიმში. რეალური საბანკო ამონაწერის იმპორტი დაშვებულია მხოლოდ პირად სივრცეში, რათა თქვენი მონაცემები არ აირიოს სატესტო ჩანაწერებთან.
          </p>
          <button class="btn btn-primary btn-sm" id="btn-switch-to-private-from-import">
            🚀 პირად რეჟიმზე გადასვლა
          </button>
        </div>
      ` : ''}

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">საბანკო ამონაწერის იმპორტი</h2>
          <span class="badge badge-income">100% ლოკალური და პრივატული</span>
        </div>

        <p style="font-size: 13.5px; color: var(--text-secondary); margin-bottom: 16px;">
          მხარდაჭერილი ფორმატები: <strong>CSV, XLS, XLSX</strong> და ბანკის აპლიკაციიდან ექსპორტირებული ტექსტური <strong>PDF</strong> (საქართველოს ბანკი, თიბისი ბანკი, ლიბერთი ბანკი). ფაილი იკითხება მხოლოდ თქვენი მოწყობილობის მეხსიერებაში.
        </p>

        <!-- Step 1: Select Bank & Account -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 20px;">
          <div class="form-group">
            <label class="form-label">1. აირჩიეთ ბანკი</label>
            <select id="import-bank-select" class="form-select" ${isDemo ? 'disabled' : ''}>
              <option value="BOG" ${selectedBank === 'BOG' ? 'selected' : ''}>საქართველოს ბანკი (BOG)</option>
              <option value="TBC" ${selectedBank === 'TBC' ? 'selected' : ''}>თიბისი ბანკი (TBC)</option>
              <option value="LIBERTY" ${selectedBank === 'LIBERTY' ? 'selected' : ''}>ლიბერთი ბანკი (Liberty)</option>
              <option value="GENERIC" ${selectedBank === 'GENERIC' ? 'selected' : ''}>სხვა ბანკი / ცხრილის ხელით მითითება</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">2. სამიზნე ანგარიში</label>
            <select id="import-account-select" class="form-select" ${isDemo ? 'disabled' : ''}>
              <option value="">აირჩიეთ ანგარიში...</option>
              ${accounts.map(a => `<option value="${a.id}" data-currency="${a.currency}" ${selectedAccountId === a.id ? 'selected' : ''}>${Components.escapeHtml(a.name)} (${a.currency})</option>`).join('')}
            </select>
          </div>
        </div>

        <!-- Step 2: File Upload Box -->
        <div class="form-group">
          <label class="form-label">3. აირჩიეთ ამონაწერის ფაილი</label>
          <div id="drop-zone" style="border: 2px dashed var(--border-subtle); border-radius: var(--radius-lg); padding: 36px 20px; text-align: center; background-color: var(--bg-surface); cursor: pointer; transition: all 0.2s;">
            <div style="color: var(--color-primary); margin-bottom: 8px;">
              ${Components.renderIcon('upload', 36)}
            </div>
            <div style="font-weight: 600; font-size: 15px;">ჩააგდეთ ფაილი აქ ან დააჭირეთ ასარჩევად</div>
            <div style="font-size: 12.5px; color: var(--text-muted); margin-top: 4px;">
              CSV, XLS, XLSX, PDF (ტექსტური)
            </div>
            <input type="file" id="import-file-input" accept=".csv,.txt,.xlsx,.xls,.pdf" style="display: none;" ${isDemo ? 'disabled' : ''}>
          </div>
          <div id="selected-file-info" style="margin-top: 8px; font-size: 13px; font-weight: 600; color: var(--color-primary); display: none;"></div>
        </div>

        <!-- Sample statement loader for testing -->
        <div style="margin-top: 10px; font-size: 12px; color: var(--text-muted);">
          <span>სატესტო ნიმუშის ჩატვირთვა:</span>
          <button type="button" class="btn btn-secondary btn-sm btn-load-sample" data-sample="bog" style="margin: 0 4px;">BOG CSV</button>
          <button type="button" class="btn btn-secondary btn-sm btn-load-sample" data-sample="tbc" style="margin: 0 4px;">TBC USD CSV</button>
          <button type="button" class="btn btn-secondary btn-sm btn-load-sample" data-sample="liberty" style="margin: 0 4px;">Liberty CSV</button>
        </div>
      </div>

      <!-- Step 3: Generic Column Mapping Wizard (if needed) -->
      <div id="generic-mapper-container" class="card" style="display: none;">
        <h3 class="card-title" style="margin-bottom: 12px;">სვეტების დაკავშირების ოსტატი</h3>
        <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 16px;">
          ფაილის სტრუქტურა უცნობია. გთხოვთ მიუთითოთ, რომელი სვეტი რომელ ველს შეესაბამება:
        </p>
        <div id="generic-mapper-fields" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px;">
        </div>
        <div style="margin-top: 16px;">
          <button class="btn btn-primary btn-sm" id="btn-apply-generic-mapping">ცხრილის დამუშავება</button>
        </div>
      </div>

      <!-- Step 4: Preview, Deduplication & Confirmation -->
      <div id="import-preview-container" class="card" style="display: none;">
        <div class="card-header" style="flex-wrap: wrap; gap: 10px;">
          <div>
            <h3 class="card-title">ოპერაციების გადამოწმება და იმპორტი</h3>
            <div id="import-stats-text" style="font-size: 12.5px; color: var(--text-muted); margin-top: 2px;"></div>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-secondary btn-sm" id="btn-select-all-import">ყველას მონიშვნა</button>
            <button class="btn btn-primary btn-sm" id="btn-confirm-import">
              ${Components.renderIcon('check', 16)} იმპორტის დადასტურება
            </button>
          </div>
        </div>

        <div id="import-items-list" style="display: flex; flex-direction: column; gap: 8px; max-height: 480px; overflow-y: auto; padding-right: 4px;">
        </div>
      </div>
    `;

    bindImportEvents();
  }

  function bindImportEvents() {
    const state = global.PFApp.state;

    // Switch to private mode button
    document.getElementById('btn-switch-to-private-from-import')?.addEventListener('click', async () => {
      await state.clearDemoData();
      Components.showToast('გადახვედით პირად სამუშაო სივრცეში');
      renderImport();
    });

    document.getElementById('import-bank-select')?.addEventListener('change', (e) => {
      selectedBank = e.target.value;
    });

    document.getElementById('import-account-select')?.addEventListener('change', (e) => {
      selectedAccountId = e.target.value;
    });

    // File Drag & Drop
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('import-file-input');

    dropZone?.addEventListener('click', () => {
      if (state.mode === 'demo') {
        alert('იმპორტისთვის გთხოვთ ჯერ გადახვიდეთ პირად რეჟიმზე!');
        return;
      }
      fileInput.click();
    });

    dropZone?.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.style.borderColor = 'var(--color-primary)';
      dropZone.style.backgroundColor = 'var(--color-primary-subtle)';
    });

    dropZone?.addEventListener('dragleave', () => {
      dropZone.style.borderColor = 'var(--border-subtle)';
      dropZone.style.backgroundColor = 'var(--bg-surface)';
    });

    dropZone?.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.style.borderColor = 'var(--border-subtle)';
      dropZone.style.backgroundColor = 'var(--bg-surface)';
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        processSelectedFile(e.dataTransfer.files[0]);
      }
    });

    fileInput?.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        processSelectedFile(e.target.files[0]);
      }
    });

    // Sample statement loader
    document.querySelectorAll('.btn-load-sample').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (state.mode === 'demo') {
          alert('იმპორტისთვის გთხოვთ ჯერ გადახვიდეთ პირად რეჟიმზე!');
          return;
        }

        const sampleKey = btn.dataset.sample;
        let filename = '';
        let bankKey = 'BOG';

        if (sampleKey === 'bog') {
          filename = 'bog_statement_sample.csv';
          bankKey = 'BOG';
        } else if (sampleKey === 'tbc') {
          filename = 'tbc_statement_sample.csv';
          bankKey = 'TBC';
        } else if (sampleKey === 'liberty') {
          filename = 'liberty_statement_sample.csv';
          bankKey = 'LIBERTY';
        }

        try {
          // ვკითხულობთ სატესტო ფაილს
          const resp = await fetch(`./sample-statements/${filename}`);
          const text = await resp.text();
          const rows = FileReaders.parseCSV(text);
          parsedFileResult = { format: 'CSV', filename, rows, rawText: text };

          document.getElementById('import-bank-select').value = bankKey;
          selectedBank = bankKey;

          processParsedStatement(parsedFileResult, bankKey);
        } catch (err) {
          Components.showToast('სატესტო ფაილის წაკითხვა ვერ მოხერხდა: ' + err.message, 'error');
        }
      });
    });

    // Apply Generic Mapping
    document.getElementById('btn-apply-generic-mapping')?.addEventListener('click', () => {
      if (!parsedFileResult || !parsedFileResult.rows) return;
      const dateCol = parseInt(document.getElementById('mapper-date-col')?.value, 10);
      const amountCol = parseInt(document.getElementById('mapper-amount-col')?.value, 10);
      const descCol = parseInt(document.getElementById('mapper-desc-col')?.value, 10);
      const idColVal = document.getElementById('mapper-id-col')?.value;
      const idCol = idColVal !== '' ? parseInt(idColVal, 10) : null;

      const mapping = {
        skipRows: 1,
        dateCol,
        amountCol,
        descCol,
        idCol,
        amountMode: 'SINGLE'
      };

      try {
        const transactions = GenericMapper.parseWithMapping(parsedFileResult.rows, mapping);
        preparePreview(transactions);
      } catch (e) {
        alert(e.message);
      }
    });

    // Select all / Deselect all in preview
    document.getElementById('btn-select-all-import')?.addEventListener('click', () => {
      const checkBoxes = document.querySelectorAll('.import-item-check');
      const allChecked = Array.from(checkBoxes).every(cb => cb.checked);
      checkBoxes.forEach(cb => cb.checked = !allChecked);
    });

    // Confirm Import
    document.getElementById('btn-confirm-import')?.addEventListener('click', async () => {
      await executeImport();
    });
  }

  async function processSelectedFile(file) {
    const fileInfo = document.getElementById('selected-file-info');
    if (fileInfo) {
      fileInfo.textContent = `არჩეული ფაილი: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
      fileInfo.style.display = 'block';
    }

    try {
      parsedFileResult = await FileReaders.readFile(file);
      processParsedStatement(parsedFileResult, selectedBank);
    } catch (err) {
      alert(err.message);
    }
  }

  function processParsedStatement(fileResult, bankType) {
    if (bankType === 'GENERIC' && fileResult.rows) {
      showGenericMapper(fileResult.rows);
      return;
    }

    try {
      const transactions = BankParsers.parseStatement(fileResult, bankType);
      preparePreview(transactions);
    } catch (err) {
      console.warn('სპეციალიზებული პარსინგი ვერ შესრულდა, გადავდივართ ცხრილის ოსტატზე:', err);
      if (fileResult.rows && fileResult.rows.length > 0) {
        showGenericMapper(fileResult.rows);
      } else {
        alert(err.message);
      }
    }
  }

  function showGenericMapper(rows) {
    const container = document.getElementById('generic-mapper-container');
    const fields = document.getElementById('generic-mapper-fields');
    if (!container || !fields) return;

    container.style.display = 'block';
    document.getElementById('import-preview-container').style.display = 'none';

    const headerRow = rows[0] || [];
    const options = headerRow.map((col, idx) => `<option value="${idx}">სვეტი ${idx + 1}: ${Components.escapeHtml(col || 'უცნობი')}</option>`).join('');

    fields.innerHTML = `
      <div class="form-group">
        <label class="form-label">თარიღის სვეტი</label>
        <select id="mapper-date-col" class="form-select">${options}</select>
      </div>
      <div class="form-group">
        <label class="form-label">თანხის სვეტი</label>
        <select id="mapper-amount-col" class="form-select">${options}</select>
      </div>
      <div class="form-group">
        <label class="form-label">დანიშნულების/აღწერის სვეტი</label>
        <select id="mapper-desc-col" class="form-select">${options}</select>
      </div>
      <div class="form-group">
        <label class="form-label">დოკუმენტის N (არასავალდებულო)</label>
        <select id="mapper-id-col" class="form-select">
          <option value="">არ არის</option>
          ${options}
        </select>
      </div>
    `;
  }

  function preparePreview(transactions) {
    const state = global.PFApp.state;
    const accountSelect = document.getElementById('import-account-select');
    selectedAccountId = accountSelect ? accountSelect.value : '';

    if (!selectedAccountId && state.accounts.length > 0) {
      selectedAccountId = state.accounts[0].id;
      if (accountSelect) accountSelect.value = selectedAccountId;
    }

    if (!selectedAccountId) {
      alert('გთხოვთ ჯერ შექმნათ ან აირჩიოთ ანგარიში, რომელზეც უნდა მოხდეს იმპორტი!');
      return;
    }

    // 1. დუბლიკატების ამოცნობა
    const checkedDuplicates = Deduplicator.detectDuplicates(transactions, state.transactions, selectedAccountId);

    // 2. ავტო-კატეგორიზაციის წესების მორგება
    const categorized = AutoCategorizer.applyRulesToTransactions(checkedDuplicates, state.rules, { overwriteManual: false });

    // 3. გადარიცხვის კანდიდატების შემოწმება
    const transferAnalysis = Deduplicator.detectTransferCandidates(categorized, state.accounts, state.transactions);

    currentParsedItems = transferAnalysis.map(item => ({
      ...item.transaction,
      isTransferCandidate: item.isTransferCandidate,
      suggestedToAccount: item.suggestedToAccount
    }));

    renderPreviewList();
  }

  function renderPreviewList() {
    const state = global.PFApp.state;
    const container = document.getElementById('import-preview-container');
    const list = document.getElementById('import-items-list');
    const stats = document.getElementById('import-stats-text');
    if (!container || !list) return;

    container.style.display = 'block';
    document.getElementById('generic-mapper-container').style.display = 'none';

    const dupCount = currentParsedItems.filter(t => t.isDuplicate).length;
    const totalCount = currentParsedItems.length;

    stats.textContent = `ნაპოვნია ${totalCount} ოპერაცია (მათ შორის ${dupCount} სავარაუდო დუბლიკატი)`;

    const categories = state.categories.filter(c => !c.isArchived);

    list.innerHTML = currentParsedItems.map((item, index) => {
      const isDup = item.isDuplicate;
      const isChecked = !item.skipByDefault;

      return `
        <div class="tx-item" style="border-left: 4px solid ${isDup ? 'var(--color-warning)' : (item.type === 'INCOME' ? 'var(--color-income)' : 'var(--border-color)')}; background-color: ${isDup ? 'var(--color-warning-subtle)' : 'var(--bg-card)'};">
          <div class="tx-left">
            <input type="checkbox" class="import-item-check" data-idx="${index}" ${isChecked ? 'checked' : ''} style="width: 18px; height: 18px; cursor: pointer; flex-shrink: 0;">
            
            <div class="tx-details">
              <span class="tx-desc" title="${Components.escapeHtml(item.description)}">${Components.escapeHtml(item.description)}</span>
              <div class="tx-meta">
                <span>${item.date}</span>
                <span>•</span>
                <span>${item.type === 'INCOME' ? 'შემოსავალი' : 'ხარჯი'}</span>
                ${item.bankTxId ? `<span>•</span><span>#${Components.escapeHtml(item.bankTxId)}</span>` : ''}
                ${isDup ? `<span class="badge badge-warning">⚠️ დუბლიკატი: ${Components.escapeHtml(item.duplicateReason)}</span>` : ''}
              </div>
            </div>
          </div>

          <div style="display: flex; align-items: center; gap: 12px; flex-shrink: 0;">
            <select class="form-select import-item-category" data-idx="${index}" style="min-height: 34px; padding: 4px 8px; font-size: 12.5px; width: 150px;">
              <option value="">კატეგორია...</option>
              ${categories.map(c => `<option value="${c.id}" ${item.categoryId === c.id ? 'selected' : ''}>${Components.escapeHtml(c.name)}</option>`).join('')}
            </select>

            <span class="tx-amount ${item.type === 'INCOME' ? 'income' : 'expense'}" style="min-width: 90px; text-align: right;">
              ${item.type === 'INCOME' ? '+' : '-'}${Money.format(item.amount, 'GEL')}
            </span>
          </div>
        </div>
      `;
    }).join('');
  }

  async function executeImport() {
    const state = global.PFApp.state;
    const confirmBtn = document.getElementById('btn-confirm-import');

    const accountSelect = document.getElementById('import-account-select');
    const accountId = accountSelect ? accountSelect.value : selectedAccountId;
    if (!accountId) {
      alert('გთხოვთ აირჩიოთ სამიზნე ანგარიში');
      return;
    }

    const checkBoxes = document.querySelectorAll('.import-item-check');
    const toImport = [];
    const importBatchId = Models.generateId('batch');

    checkBoxes.forEach(cb => {
      if (cb.checked) {
        const idx = parseInt(cb.dataset.idx, 10);
        const item = currentParsedItems[idx];
        const catSelect = document.querySelector(`.import-item-category[data-idx="${idx}"]`);
        const catId = catSelect ? catSelect.value : item.categoryId;

        toImport.push({
          date: item.date,
          amount: item.amount / 100, // createTransaction იღებს ათწილადს
          type: item.type,
          accountId: accountId,
          categoryId: catId || null,
          description: item.description,
          bankTxId: item.bankTxId || null,
          importBatchId: importBatchId
        });
      }
    });

    if (toImport.length === 0) {
      alert('არცერთი ოპერაცია არ არის მონიშნული იმპორტისთვის');
      return;
    }

    confirmBtn.disabled = true;
    confirmBtn.textContent = 'ინახება...';

    try {
      // ატომური პაკეტური შენახვა
      await state.saveTransactionsBatch(toImport);

      Components.showToast(`წარმატებით დაიმპორტდა ${toImport.length} ოპერაცია!`);
      // გავასუფთაოთ ფორმა
      currentParsedItems = [];
      document.getElementById('import-preview-container').style.display = 'none';
      const fileInfo = document.getElementById('selected-file-info');
      if (fileInfo) fileInfo.style.display = 'none';

      // გადავიდეთ ოპერაციების გვერდზე
      global.PFApp.Router.navigateTo('transactions');
    } catch (err) {
      alert(`იმპორტის შეცდომა: ${err.message}`);
    } finally {
      confirmBtn.disabled = false;
      confirmBtn.textContent = 'იმპორტის დადასტურება';
    }
  }

  const ImportUI = {
    render: renderImport
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ImportUI;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.ImportUI = ImportUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
