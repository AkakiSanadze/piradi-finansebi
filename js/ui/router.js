/**
 * პირადი ფინანსები - UI Tab Router
 */
(function (global) {
  'use strict';

  const VALID_TABS = ['dashboard', 'transactions', 'accounts', 'budgets', 'goals', 'import', 'settings'];

  class Router {
    constructor() {
      this.activeTab = 'dashboard';
      this.tabRenderers = {};
      this.initialized = false;
    }

    registerTab(name, renderFn) {
      this.tabRenderers[name] = renderFn;
    }

    getTabFromLocation() {
      if (typeof window === 'undefined') return 'dashboard';

      // 1. file:// პროტოკოლისას ვიყენებთ Hash-ს (#transactions)
      if (window.location.protocol === 'file:') {
        const hash = (window.location.hash || '').replace(/^#\/?/, '').trim().toLowerCase();
        if (VALID_TABS.includes(hash)) return hash;
      }

      // 2. HTTP/HTTPS რეჟიმში (Vercel) ვამოწმებთ URL Path-ს (/transactions)
      const pathSegment = (window.location.pathname || '')
        .replace(/^\/+/, '')
        .split('/')[0]
        .trim()
        .toLowerCase();

      if (VALID_TABS.includes(pathSegment)) {
        return pathSegment;
      }

      // 3. შევამოწმოთ Hash-იც
      const hash = (window.location.hash || '').replace(/^#\/?/, '').trim().toLowerCase();
      if (VALID_TABS.includes(hash)) {
        return hash;
      }

      // 4. ბოლოს ნანახი ტაბი localStorage-დან
      try {
        const lastTab = localStorage.getItem('pf_last_tab');
        if (lastTab && VALID_TABS.includes(lastTab)) {
          return lastTab;
        }
      } catch (e) {}

      return 'dashboard';
    }

    navigateTo(tabName, options = {}) {
      const {
        pushState = true,
        scroll = true,
        force = false
      } = options;

      if (!VALID_TABS.includes(tabName)) {
        tabName = 'dashboard';
      }

      const isTabChanged = (this.activeTab !== tabName);
      this.activeTab = tabName;

      try {
        localStorage.setItem('pf_last_tab', tabName);
      } catch (e) {}

      // 1. ვმალავთ ყველა ჩანართის შიგთავსს და ვაჩვენებთ არჩეულს
      const allTabs = document.querySelectorAll('.tab-content');
      allTabs.forEach(el => el.classList.remove('active'));

      const targetEl = document.getElementById(`tab-${tabName}`);
      if (targetEl) {
        targetEl.classList.add('active');
      }

      // 2. დესკტოპ ნავიგაციის განახლება
      const desktopTabs = document.querySelectorAll('.nav-tab');
      desktopTabs.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
      });

      // 3. მობილური ქვედა ნავიგაციის განახლება
      const mobileTabs = document.querySelectorAll('.bottom-nav-item');
      mobileTabs.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
      });

      // 4. URL-ის განახლება (SPA History API ან file:// hash)
      if (pushState && typeof window !== 'undefined' && window.history) {
        if (window.location.protocol === 'file:') {
          const targetHash = '#' + tabName;
          if (window.location.hash !== targetHash) {
            window.location.hash = targetHash;
          }
        } else {
          const targetPath = tabName === 'dashboard' ? '/' : '/' + tabName;
          if (window.location.pathname !== targetPath) {
            try {
              window.history.pushState({ tab: tabName }, '', targetPath);
            } catch (e) {
              window.location.hash = '#' + tabName;
            }
          }
        }
      }

      // 5. გავუშვათ რენდერის ფუნქცია
      if (typeof this.tabRenderers[tabName] === 'function') {
        this.tabRenderers[tabName]();
      }

      // 6. ეკრანის აწევა ზემოთ მხოლოდ ტაბის რეალური შეცვლისას
      if (scroll && isTabChanged) {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    }

    init() {
      if (this.initialized) return;
      this.initialized = true;

      // ღილაკების დაჭერის მოსმენა დესკტოპზე და მობილურზე
      document.addEventListener('click', (e) => {
        const tabBtn = e.target.closest('[data-tab]');
        if (tabBtn) {
          const tabName = tabBtn.dataset.tab;
          if (VALID_TABS.includes(tabName)) {
            this.navigateTo(tabName);
          }
        }
      });

      // ბრაუზერის უკან/წინ ისრების (Back/Forward) მხარდაჭერა
      window.addEventListener('popstate', (e) => {
        let tab = 'dashboard';
        if (e.state && e.state.tab && VALID_TABS.includes(e.state.tab)) {
          tab = e.state.tab;
        } else {
          tab = this.getTabFromLocation();
        }
        this.navigateTo(tab, { pushState: false, scroll: true });
      });

      // Hash ცვლილების მხარდაჭერა (file:// ან hash routing)
      window.addEventListener('hashchange', () => {
        const tab = this.getTabFromLocation();
        if (tab !== this.activeTab) {
          this.navigateTo(tab, { pushState: false, scroll: true });
        }
      });

      // საწყისი ჩანართის გახსნა URL-ის მიხედვით
      const initialTab = this.getTabFromLocation();
      this.navigateTo(initialTab, { pushState: false, scroll: false, force: true });
    }
  }

  const routerInstance = new Router();

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = routerInstance;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.Router = routerInstance;
  }
})(typeof window !== 'undefined' ? window : globalThis);
