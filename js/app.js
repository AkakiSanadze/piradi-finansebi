/**
 * პირადი ფინანსები - Application Bootstrap
 */
(function (global) {
  'use strict';

  async function bootstrap() {
    const Components = global.PFApp.Components;
    const Storage = global.PFApp.Storage;
    const State = global.PFApp.State;
    const Router = global.PFApp.Router;

    // 1. თემის ინიციალიზაცია
    Components.initTheme();
    document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
      Components.toggleTheme();
    });

    // 2. საცავისა და მდგომარეობის ინიციალიზაცია
    const storageEngine = new Storage.StorageEngine();
    const appState = new State.AppState(storageEngine);
    global.PFApp.state = appState;

    await appState.init();

    // 3. ჩანართების რეგისტრაცია როუტერში
    Router.registerTab('dashboard', () => global.PFApp.Dashboard.render());
    Router.registerTab('transactions', () => global.PFApp.TransactionsUI.render());
    Router.registerTab('accounts', () => global.PFApp.AccountsUI.render());
    Router.registerTab('budgets', () => global.PFApp.BudgetsUI.render());
    Router.registerTab('goals', () => global.PFApp.GoalsUI.render());
    Router.registerTab('import', () => global.PFApp.ImportUI.render());
    Router.registerTab('settings', () => global.PFApp.BackupUI.render());

    // 4. დემო ბანერის მართვა
    function updateDemoBanner() {
      const banner = document.getElementById('demo-banner');
      if (banner) {
        banner.style.display = appState.mode === 'demo' ? 'flex' : 'none';
      }
    }
    updateDemoBanner();

    document.getElementById('btn-switch-to-own-data')?.addEventListener('click', async () => {
      if (confirm('გსურთ გადახვიდეთ პირად რეჟიმზე? დემო მონაცემები გასუფთავდება და დაიწყებთ სუფთა პირადი სივრცით.')) {
        await appState.clearDemoData();
        updateDemoBanner();
        Components.showToast('დემო მონაცემები გასუფთავდა და გადახვედით პირად სივრცეში');
        Router.navigateTo('dashboard');
      }
    });

    // 5. მდგომარეობის ცვლილებისას მიმდინარე ჩანართის განახლება
    appState.subscribe((state, event) => {
      updateDemoBanner();
      // გადავარენდეროთ აქტიური ჩანართი
      if (Router.tabRenderers[Router.activeTab]) {
        Router.tabRenderers[Router.activeTab]();
      }
    });

    // 6. როუტერის ჩართვა
    Router.init();

    // 7. FAB ღილაკი "+ ახალი ოპერაცია"
    document.getElementById('fab-new-tx')?.addEventListener('click', () => {
      if (global.PFApp.TransactionsUI) {
        global.PFApp.TransactionsUI.openNewModal();
      }
    });

    // 8. PWA ინსტალაციის მართვა
    initPWAFeatures();

    console.log('პირადი ფინანსების აპლიკაცია წარმატებით ჩაიტვირთა.');
  }

  function initPWAFeatures() {
    let deferredPrompt = null;
    const pwaBtn = document.getElementById('btn-install-pwa');

    // ამოწმებს არის თუ არა უკვე standalone რეჟიმში
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isStandalone && pwaBtn) {
      pwaBtn.style.display = 'none';
    }

    // Android/Chrome install prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (pwaBtn && !isStandalone) {
        pwaBtn.style.display = 'inline-flex';
      }
    });

    pwaBtn?.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          pwaBtn.style.display = 'none';
        }
        deferredPrompt = null;
      } else {
        // iOS Safari ინსტრუქცია
        showIOSInstallInstructions();
      }
    });

    // Service Worker რეგისტრაცია მხოლოდ HTTP/S ჰოსტინგზე (არა file://-ზე)
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(err => {
        console.log('SW registration notice:', err);
      });
    }
  }

  function showIOSInstallInstructions() {
    alert('iPhone / iPad-ზე აპლიკაციის დასამატებლად:\n\n1. Safari-ს ქვედა მენიუში დააჭირეთ გაზიარების (Share) ღილაკს;\n2. მენიუში ჩამოწიეთ და აირჩიეთ "Add to Home Screen" (მთავარ ეკრანზე დამატება);\n3. ზედა კუთხეში დააჭირეთ "Add".');
  }

  // როცა DOM მზად არის
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(typeof window !== 'undefined' ? window : globalThis);
