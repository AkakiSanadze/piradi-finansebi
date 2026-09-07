/**
 * პირადი ფინანსები - UI Tab Router
 */
(function (global) {
  'use strict';

  class Router {
    constructor() {
      this.activeTab = 'dashboard';
      this.tabRenderers = {};
    }

    registerTab(name, renderFn) {
      this.tabRenderers[name] = renderFn;
    }

    navigateTo(tabName) {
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
        if (btn.dataset.tab === tabName) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });

      // 3. მობილური ქვედა ნავიგაციის განახლება
      const mobileTabs = document.querySelectorAll('.bottom-nav-item');
      mobileTabs.forEach(btn => {
        if (btn.dataset.tab === tabName) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });

      // 4. გავუშვათ რენდერის ფუნქცია
      if (typeof this.tabRenderers[tabName] === 'function') {
        this.tabRenderers[tabName]();
      }

      // ეკრანის აწევა ზემოთ
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    init() {
      // ღილაკების დაჭერის მოსმენა დესკტოპზე და მობილურზე
      document.addEventListener('click', (e) => {
        const tabBtn = e.target.closest('[data-tab]');
        if (tabBtn) {
          const tabName = tabBtn.dataset.tab;
          this.navigateTo(tabName);
        }
      });

      // ბოლო აქტიური ჩანართის გახსნა (თუ შენახულია)
      const lastTab = localStorage.getItem('pf_last_tab') || 'dashboard';
      const initialTab = document.getElementById(`tab-${lastTab}`) ? lastTab : 'dashboard';
      this.navigateTo(initialTab);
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
