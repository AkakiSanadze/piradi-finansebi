/**
 * პირადი ფინანსები - Settings, Backups, Categories & Rules Management
 */
(function (global) {
  'use strict';

  const Components = global.PFApp.Components;
  const Models = global.PFApp.Models;

  let documentClickBound = false;

  function renderSettings() {
    const state = global.PFApp.state;
    const container = document.getElementById('tab-settings');
    if (!container || !state) return;

    const isDemo = state.mode === 'demo';
    const isFallback = state.storage.isFallback;
    const lastExport = localStorage.getItem('pf_last_export_date');

    const categories = state.categories;
    const rules = state.rules;
    const currentThemeMode = (Components.getThemeMode && Components.getThemeMode()) || (typeof localStorage !== 'undefined' ? localStorage.getItem('pf_theme_mode') : 'system') || 'system';

    container.innerHTML = `
      <!-- Appearance & Theme Card -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">გაფორმება და თემა</h2>
        </div>
        <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 14px;">
          აირჩიეთ აპლიკაციის ვიზუალური თემა ან მიაბით თქვენი მოწყობილობის სისტემურ რეჟიმს.
        </p>
        <div class="theme-selector-group" style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" class="btn ${currentThemeMode === 'system' ? 'btn-primary active' : 'btn-secondary'} theme-choice-btn" data-theme-mode="system" style="flex: 1; min-width: 120px; justify-content: center; gap: 8px;">
            ${Components.renderIcon('monitor', 17)} <span>სისტემური</span>
          </button>
          <button type="button" class="btn ${currentThemeMode === 'light' ? 'btn-primary active' : 'btn-secondary'} theme-choice-btn" data-theme-mode="light" style="flex: 1; min-width: 120px; justify-content: center; gap: 8px;">
            ${Components.renderIcon('sun', 17)} <span>ღია</span>
          </button>
          <button type="button" class="btn ${currentThemeMode === 'dark' ? 'btn-primary active' : 'btn-secondary'} theme-choice-btn" data-theme-mode="dark" style="flex: 1; min-width: 120px; justify-content: center; gap: 8px;">
            ${Components.renderIcon('moon', 17)} <span>მუქი</span>
          </button>
        </div>
      </div>

      <!-- Storage Status Card -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">საცავის სტატუსი და კონფიდენციალურობა</h2>
          <span class="badge ${isFallback ? 'badge-warning' : 'badge-income'}">
            ${isFallback ? '⚠️ შეზღუდული რეჟიმი (Fallback)' : '✓ IndexedDB (მუდმივი საცავი)'}
          </span>
        </div>

        <div style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.6;">
          ${isFallback ? `
            <div style="color: #b45309; background-color: var(--color-warning-subtle); padding: 10px 14px; border-radius: var(--radius-md); margin-bottom: 12px;">
              თქვენი ბრაუზერი ზღუდავს IndexedDB-ს file:// რეჟიმში. მონაცემები ინახება მეხსიერებაში/LocalStorage-ში. ცვლილებების დასაცავად რეგულარულად ჩამოტვირთეთ სარეზერვო JSON ასლი!
            </div>
          ` : `
            <div>
              ყველა ფინანსური მონაცემი ინახება <strong>მხოლოდ თქვენს ბრაუზერში</strong> (IndexedDB-ში). მონაცემები არასოდეს იგზავნება ინტერნეტში ან გარე სერვერზე.
            </div>
          `}
          <ul style="margin: 8px 0 8px 20px;">
            <li>მონაცემები მიბმულია ამ კონკრეტულ ბრაუზერსა და მოწყობილობაზე;</li>
            <li>სხვა მოწყობილობაში მონაცემების გადასატანად გამოიყენეთ <strong>სარეზერვო ასლი (JSON)</strong>;</li>
            <li>ბრაუზერის ქეშისა და მონაცემების წაშლამ შეიძლება გააქროს ჩანაწერები;</li>
            <li>ჰოსტინგის ჩატვირთვის ტექნიკური მეტამონაცემები (HTTP GET) ფინანსურ მონაცემებს არ შეიცავს.</li>
          </ul>
        </div>
      </div>

      <!-- Backup & Restore Card -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">სარეზერვო ასლები (Backup & Restore)</h2>
        </div>

        <div style="display: flex; flex-direction: column; gap: 14px;">
          <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; background-color: var(--bg-surface); padding: 14px; border-radius: var(--radius-md);">
            <div>
              <div style="font-weight: 600; font-size: 14.5px;">სრული სარეზერვო ასლის ექსპორტი</div>
              <div style="font-size: 12.5px; color: var(--text-muted);">
                ბოლო წარმატებული ექსპორტი: <strong>${lastExport ? new Date(lastExport).toLocaleString('ka-GE') : 'არ განხორციელებულა'}</strong>
              </div>
            </div>
            <button class="btn btn-primary btn-sm" id="btn-export-backup">
              ${Components.renderIcon('download', 16)} ასლის ჩამოტვირთვა (JSON)
            </button>
          </div>

          <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; background-color: var(--bg-surface); padding: 14px; border-radius: var(--radius-md);">
            <div>
              <div style="font-weight: 600; font-size: 14.5px;">მონაცემების აღდგენა ასლიდან</div>
              <div style="font-size: 12.5px; color: var(--text-muted);">
                JSON ფაილის სტრუქტურისა და მთლიანობის მკაცრი შემოწმებით
              </div>
            </div>
            <div>
              <input type="file" id="backup-file-input" accept=".json" style="display: none;">
              <button class="btn btn-secondary btn-sm" id="btn-import-backup">
                ${Components.renderIcon('upload', 16)} ფაილიდან აღდგენა
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Categories Management -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">კატეგორიების მართვა (${categories.length})</h2>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-secondary btn-sm" id="btn-sync-default-categories" title="14 ძირითადი კატეგორიის სინქრონიზაცია">
              ${Components.renderIcon('repeat', 15)} კატეგორიების აღდგენა
            </button>
            <button class="btn btn-primary btn-sm" id="btn-add-category">
              ${Components.renderIcon('plus', 16)} ახალი კატეგორია
            </button>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px;">
          ${categories.map(c => `
            <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; background-color: var(--bg-surface); border-radius: var(--radius-md); opacity: ${c.isArchived ? 0.6 : 1};">
              <div style="display: flex; align-items: center; gap: 8px;">
                ${Components.renderCategoryBadge(c)}
                <span class="badge ${c.type === 'INCOME' ? 'badge-income' : 'badge-expense'}" style="font-size: 10px;">
                  ${c.type === 'INCOME' ? 'შემოსავალი' : 'ხარჯი'}
                </span>
              </div>
              <button class="btn-icon btn-delete-cat" data-id="${c.id}" title="წაშლა / დაარქივება" style="width: 28px; height: 28px; min-width: 28px; min-height: 28px; color: var(--color-expense);">
                ${Components.renderIcon('trash', 14)}
              </button>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Categorization Rules Management -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">ავტო-კატეგორიზაციის წესები (${rules.length})</h2>
          <div style="display: flex; gap: 8px;">
            ${rules.length > 0 ? `
              <button class="btn btn-secondary btn-sm" id="btn-clear-all-rules" style="color: var(--color-expense);">
                ${Components.renderIcon('trash', 14)} წესების გასუფთავება
              </button>
            ` : ''}
            <button class="btn btn-primary btn-sm" id="btn-add-rule">
              ${Components.renderIcon('plus', 16)} ახალი წესი
            </button>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${rules.length === 0 ? `
            <div style="text-align: center; color: var(--text-muted); padding: 16px;">ავტო-კატეგორიზაციის წესები არ არის დამატებული. ახალი წესის შესაქმნელად გამოიყენეთ ღილაკი "ახალი წესი".</div>
          ` : rules.map(r => {
            const cat = state.categories.find(c => c.id === r.categoryId) || { name: 'უცნობი', color: '#64748b' };
            return `
              <div style="display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background-color: var(--bg-surface); border-radius: var(--radius-md); font-size: 13px;">
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                  <span>საკვანძო სიტყვა: <strong>"${Components.escapeHtml(r.keyword)}"</strong> ➔</span>
                  ${Components.renderCategoryBadge(cat)}
                </div>
                <button class="btn-icon btn-delete-rule" data-id="${r.id}" title="წაშლა" style="width: 26px; height: 26px; min-width: 26px; min-height: 26px; color: var(--color-expense);">
                  ${Components.renderIcon('trash', 13)}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Mode & Danger Zone -->
      <div class="card" style="border-left: 4px solid var(--color-expense);">
        <h2 class="card-title" style="color: var(--color-expense); margin-bottom: 8px;">საშიში ზონა</h2>
        <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 16px;">
          ${isDemo ? 'თქვენ იმყოფებით დემო რეჟიმში. შეგიძლიათ გადახვიდეთ ცარიელ პირად სივრცეში.' : 'მონაცემთა წაშლა შეუქცევადია. წაშლამდე გირჩევთ სარეზერვო ასლის ჩამოტვირთვას.'}
        </p>

        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          ${isDemo ? `
            <button class="btn btn-primary btn-sm" id="btn-switch-to-private">
              🚀 საკუთარი მონაცემებით დაწყება (ცარიელი პირადი სივრცე)
            </button>
            <button class="btn btn-danger btn-sm" id="btn-clear-demo-data">
              ${Components.renderIcon('trash', 16)} დემო მონაცემების სრული წაშლა
            </button>
          ` : `
            <button class="btn btn-secondary btn-sm" id="btn-switch-to-demo">
              ⚡ დემო რეჟიმის ჩატვირთვა
            </button>
          `}
          <button class="btn btn-danger btn-sm" id="btn-wipe-all-data">
            ${Components.renderIcon('trash', 16)} ყველა მონაცემის წაშლა
          </button>
        </div>
      </div>

      <!-- Add Category Modal -->
      ${renderAddCategoryModal()}

      <!-- Add Rule Modal -->
      ${renderAddRuleModal(categories)}
    `;

    bindSettingsEvents();
  }

  function renderAddCategoryModal() {
    return `
      <div id="modal-category" class="modal-overlay">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3 class="modal-title">ახალი კატეგორია</h3>
            <button class="modal-close" id="btn-close-cat-modal">${Components.renderIcon('x', 20)}</button>
          </div>

          <form id="form-category">
            <div class="modal-body">
              <div class="form-group">
                <label class="form-label">კატეგორიის სახელი</label>
                <input type="text" id="cat-name" class="form-input" placeholder="მაგ: სპორტი, საჩუქრები..." required>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">ტიპი</label>
                  <select id="cat-type" class="form-select">
                    <option value="EXPENSE">ხარჯი</option>
                    <option value="INCOME">შემოსავალი</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">ფერი</label>
                  <input type="color" id="cat-color" class="form-input" value="#4f46e5" style="height: 44px; padding: 4px;">
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="btn-cancel-cat">გაუქმება</button>
              <button type="submit" class="btn btn-primary" id="btn-save-cat">შენახვა</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function renderAddRuleModal(categories) {
    return `
      <div id="modal-rule" class="modal-overlay">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3 class="modal-title">ახალი ავტო-კატეგორიზაციის წესი</h3>
            <button class="modal-close" id="btn-close-rule-modal">${Components.renderIcon('x', 20)}</button>
          </div>

          <form id="form-rule">
            <div class="modal-body">
              <div class="form-group">
                <label class="form-label">საკვანძო სიტყვა (რომელიც უნდა შედიოდეს ამონაწერის აღწერაში)</label>
                <input type="text" id="rule-keyword" class="form-input" placeholder="მაგ: nikora, wolt, psp, ხელფას..." required>
              </div>

              <div class="form-group">
                <label class="form-label">მისანიჭებელი კატეგორია</label>
                <select id="rule-category" class="form-select" required>
                  <option value="">აირჩიეთ კატეგორია...</option>
                  ${categories.map(c => `<option value="${c.id}">${Components.escapeHtml(c.name)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="btn-cancel-rule">გაუქმება</button>
              <button type="submit" class="btn btn-primary" id="btn-save-rule">შენახვა</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function bindSettingsEvents() {
    const state = global.PFApp.state;

    // Theme Switcher buttons
    document.querySelectorAll('.theme-choice-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.themeMode;
        if (mode && global.PFApp.Components) {
          global.PFApp.Components.setTheme(mode, true);
        }
      });
    });

    // Export Backup
    document.getElementById('btn-export-backup')?.addEventListener('click', async () => {
      try {
        const rawData = await state.storage.exportAll();
        const exportObj = {
          version: 1,
          app: 'PrivateFinanceApp',
          exportedAt: new Date().toISOString(),
          mode: state.mode,
          data: rawData
        };

        const jsonStr = JSON.stringify(exportObj, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const dateStr = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `piradi_finansebi_backup_${dateStr}.json`;
        a.click();
        URL.revokeObjectURL(url);

        localStorage.setItem('pf_last_export_date', new Date().toISOString());
        Components.showToast('სარეზერვო ასლი წარმატებით ჩამოიტვირთა');
        renderSettings();
      } catch (err) {
        alert('ექსპორტის შეცდომა: ' + err.message);
      }
    });

    // Import Backup
    const fileInput = document.getElementById('backup-file-input');
    document.getElementById('btn-import-backup')?.addEventListener('click', () => {
      fileInput?.click();
    });

    fileInput?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      if (!confirm('ჩანაცვლებამდე გსურთ არსებული მონაცემების გადაწერა? დარწმუნდით, რომ გაქვთ მიმდინარე სარეზერვო ასლი.')) {
        return;
      }

      try {
        const text = await file.text();
        const parsed = JSON.parse(text);

        // მკაცრი სტრუქტურული შემოწმება
        if (!parsed.version || !parsed.data || typeof parsed.data !== 'object') {
          throw new Error('არასწორი ან დაზიანებული სარეზერვო ფაილი');
        }

        // ატომური აღდგენა
        await state.storage.importAll(parsed.data);
        await state.loadAll();
        Components.showToast('მონაცემები წარმატებით აღდგა!');
        renderSettings();
      } catch (err) {
        alert('აღდგენის შეცდომა: ' + err.message);
      }
    });

    // Category Modal
    document.getElementById('btn-add-category')?.addEventListener('click', () => {
      document.getElementById('cat-name').value = '';
      Components.openModal('modal-category');
    });
    document.getElementById('btn-close-cat-modal')?.addEventListener('click', () => Components.closeModal('modal-category'));
    document.getElementById('btn-cancel-cat')?.addEventListener('click', () => Components.closeModal('modal-category'));

    document.getElementById('btn-sync-default-categories')?.addEventListener('click', async () => {
      const btn = document.getElementById('btn-sync-default-categories');
      try {
        if (btn) btn.disabled = true;
        await state.ensureDefaultCategoriesAndRules();
        await state.loadAll();
        Components.showToast('კატეგორიები და წესები წარმატებით განახლდა');
        renderSettings();
      } catch (err) {
        alert(err.message);
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.getElementById('form-category')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const name = document.getElementById('cat-name').value;
        const type = document.getElementById('cat-type').value;
        const color = document.getElementById('cat-color').value;

        await state.saveCategory({ name, type, color });
        Components.closeModal('modal-category');
        Components.showToast('კატეგორია დაემატა');
        renderSettings();
      } catch (err) {
        alert(err.message);
      }
    });

    // Global document clicks (registered only once)
    if (!documentClickBound) {
      documentClickBound = true;

      // Delete Category
      document.addEventListener('click', async (e) => {
        const delCatBtn = e.target.closest('.btn-delete-cat');
        if (delCatBtn) {
          const id = delCatBtn.dataset.id;
          const cat = state.categories.find(c => c.id === id);
          if (!cat) return;

          const usedCount = state.transactions.filter(t => t.categoryId === id).length;
          if (usedCount > 0) {
            if (confirm(`ეს კატეგორია გამოყენებულია ${usedCount} ოპერაციაში. გსურთ მისი დაარქივება ისტორიის შესანარჩუნებლად?`)) {
              await state.deleteOrArchiveCategory(id, null);
              Components.showToast('კატეგორია დაარქივდა');
              renderSettings();
            }
          } else {
            if (confirm(`ნამდვილად გსურთ კატეგორიის "${cat.name}" წაშლა?`)) {
              await state.deleteOrArchiveCategory(id, null);
              Components.showToast('კატეგორია წაიშალა');
              renderSettings();
            }
          }
        }

        // Delete Rule
        const delRuleBtn = e.target.closest('.btn-delete-rule');
        if (delRuleBtn) {
          const id = delRuleBtn.dataset.id;
          if (confirm('ნამდვილად გსურთ ამ წესის წაშლა?')) {
            await state.deleteRule(id);
            Components.showToast('წესი წაიშალა');
            renderSettings();
          }
        }
      });
    }

    // Clear All Rules
    document.getElementById('btn-clear-all-rules')?.addEventListener('click', async () => {
      if (confirm('ნამდვილად გსურთ ყველა ავტო-კატეგორიზაციის წესის წაშლა?')) {
        await state.clearAllRules();
        Components.showToast('ყველა წესი წარმატებით წაიშალა');
        renderSettings();
      }
    });

    // Rule Modal
    document.getElementById('btn-add-rule')?.addEventListener('click', () => {
      document.getElementById('rule-keyword').value = '';
      Components.openModal('modal-rule');
    });
    document.getElementById('btn-close-rule-modal')?.addEventListener('click', () => Components.closeModal('modal-rule'));
    document.getElementById('btn-cancel-rule')?.addEventListener('click', () => Components.closeModal('modal-rule'));

    document.getElementById('form-rule')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const keyword = document.getElementById('rule-keyword').value;
        const categoryId = document.getElementById('rule-category').value;

        await state.saveRule({ keyword, categoryId });
        Components.closeModal('modal-rule');
        Components.showToast('წესი დაემატა');
        renderSettings();
      } catch (err) {
        alert(err.message);
      }
    });

    // Switch to Private (Clear demo and switch)
    document.getElementById('btn-switch-to-private')?.addEventListener('click', async () => {
      if (confirm('ნამდვილად გსურთ გადახვიდეთ პირად რეჟიმზე? დემო მონაცემები გასუფთავდება და დაიწყებთ სუფთა პირადი სივრცით.')) {
        await state.clearDemoData();
        Components.showToast('დემო მონაცემები გასუფთავდა და გადახვედით პირად სამუშაო სივრცეში');
        global.PFApp.Router.navigateTo('dashboard');
      }
    });

    // Clear Demo Data explicitly
    document.getElementById('btn-clear-demo-data')?.addEventListener('click', async () => {
      if (confirm('ნამდვილად გსურთ დემო მონაცემების სრული წაშლა და პირად სივრცეში გადასვლა?')) {
        await state.clearDemoData();
        Components.showToast('დემო მონაცემები სრულად წაიშალა');
        global.PFApp.Router.navigateTo('dashboard');
      }
    });

    // Switch to Demo (Load/Reset demo data)
    document.getElementById('btn-switch-to-demo')?.addEventListener('click', async () => {
      if (confirm('გსურთ დემო რეჟიმის ჩატვირთვა სატესტო მონაცემებით? (თქვენი პირადი მონაცემები შენახული დარჩება ცალკე).')) {
        await state.resetDemoData();
        Components.showToast('ჩაიტვირთა დემო რეჟიმი');
        global.PFApp.Router.navigateTo('dashboard');
      }
    });

    // Wipe All Data
    document.getElementById('btn-wipe-all-data')?.addEventListener('click', async () => {
      const promptText = prompt('ყველა მონაცემის წასაშლელად ჩაწერეთ: წაშლა');
      if (promptText === 'წაშლა') {
        await state.clearAllData();
        Components.showToast('ყველა მონაცემი სრულად წაიშალა');
        renderSettings();
      }
    });
  }

  const BackupUI = {
    render: renderSettings
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BackupUI;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.BackupUI = BackupUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
