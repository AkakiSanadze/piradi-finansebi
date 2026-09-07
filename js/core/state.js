/**
 * პირადი ფინანსები - Application State & Financial Calculations Engine
 * მართავს აპლიკაციის მდგომარეობას, ნაშთების გადაანგარიშებას და რეჟიმების იზოლაციას.
 */
(function (global) {
  'use strict';

  const Money = (global.PFApp && global.PFApp.Money) || (typeof require !== 'undefined' ? require('./money.js') : null);
  const Models = (global.PFApp && global.PFApp.Models) || (typeof require !== 'undefined' ? require('./models.js') : null);

  // ნაგულისხმევი კატეგორიები მომხმარებლის მოთხოვნის მიხედვით
  const DEFAULT_CATEGORIES = [
    // შემოსავალი
    { id: 'cat_inc_salary', name: 'ხელფასი', type: 'INCOME', color: '#10b981', bgColor: '#d1fae5', textColor: '#065f46', icon: 'briefcase', isArchived: false },
    { id: 'cat_inc_other', name: 'სხვა შემოსავალი', type: 'INCOME', color: '#06b6d4', bgColor: '#cffafe', textColor: '#155e75', icon: 'plus-circle', isArchived: false },

    // ხარჯი (14 კატეგორია)
    { id: 'cat_exp_groceries', name: 'სურსათი', type: 'EXPENSE', color: '#2c481f', bgColor: '#dce9cb', textColor: '#2c481f', icon: 'shopping-cart', isArchived: false },
    { id: 'cat_exp_medical', name: 'სამედიცინო', type: 'EXPENSE', color: '#2a3243', bgColor: '#ddebff', textColor: '#2a3243', icon: 'activity', isArchived: false },
    { id: 'cat_exp_pharmacy', name: 'აფთიაქი', type: 'EXPENSE', color: '#133819', bgColor: '#dbeeef', textColor: '#133819', icon: 'activity', isArchived: false },
    { id: 'cat_exp_shipping', name: 'უცხოეთიდან ჩამოტანა', type: 'EXPENSE', color: '#3f4170', bgColor: '#c0e1ff', textColor: '#3f4170', icon: 'package', isArchived: false },
    { id: 'cat_exp_veg', name: 'ხილ-ბოსტანი', type: 'EXPENSE', color: '#3f4528', bgColor: '#bbe1ba', textColor: '#3f4528', icon: 'shopping-cart', isArchived: false },
    { id: 'cat_exp_utilities', name: 'კომუნალური', type: 'EXPENSE', color: '#131d38', bgColor: '#bac9e5', textColor: '#131d38', icon: 'zap', isArchived: false },
    { id: 'cat_exp_mobile', name: 'მობილური', type: 'EXPENSE', color: '#20444f', bgColor: '#ccddcc', textColor: '#20444f', icon: 'phone', isArchived: false },
    { id: 'cat_exp_household', name: 'საყოფაცხოვრებო', type: 'EXPENSE', color: '#153137', bgColor: '#92bbe0', textColor: '#153137', icon: 'home', isArchived: false },
    { id: 'cat_exp_parking', name: 'პარკინგი', type: 'EXPENSE', color: '#292e4b', bgColor: '#a3afdc', textColor: '#292e4b', icon: 'map-pin', isArchived: false },
    { id: 'cat_exp_transport', name: 'ტრანსპორტირება', type: 'EXPENSE', color: '#153a1f', bgColor: '#becead', textColor: '#153a1f', icon: 'truck', isArchived: false },
    { id: 'cat_exp_bank_fee', name: 'საპაკეტო ტარიფი (ბანკი)', type: 'EXPENSE', color: '#1f1f1f', bgColor: '#e9e8e8', textColor: '#1f1f1f', icon: 'bank', isArchived: false },
    { id: 'cat_exp_other', name: 'სხვადასხვა', type: 'EXPENSE', color: '#0a53a8', bgColor: '#0a53a8', textColor: '#ffffff', icon: 'tag', isArchived: false },
    { id: 'cat_exp_tech', name: 'ტექნიკა', type: 'EXPENSE', color: '#b10202', bgColor: '#b10202', textColor: '#ffffff', icon: 'laptop', isArchived: false },
    { id: 'cat_exp_renovation', name: 'რემონტი', type: 'EXPENSE', color: '#473822', bgColor: '#473822', textColor: '#dedcd8', icon: 'tool', isArchived: false }
  ];

  // ნაგულისხმევი ავტო-კატეგორიზაციის წესები
  const DEFAULT_RULES = [
    { id: 'rule_def_groceries_1', keyword: 'ნიკორა', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
    { id: 'rule_def_groceries_2', keyword: 'აგროჰაბი', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
    { id: 'rule_def_groceries_3', keyword: 'კარფურ', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
    { id: 'rule_def_groceries_4', keyword: 'ორი ნაბიჯი', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
    { id: 'rule_def_groceries_5', keyword: 'სპარ', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
    { id: 'rule_def_groceries_6', keyword: 'ფრესკო', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
    { id: 'rule_def_groceries_7', keyword: 'spar', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
    { id: 'rule_def_groceries_8', keyword: 'carrefour', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
    { id: 'rule_def_groceries_9', keyword: 'goodwill', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
    { id: 'rule_def_groceries_10', keyword: 'გუდვილ', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
    { id: 'rule_def_groceries_11', keyword: 'მადაგონ', categoryId: 'cat_exp_groceries', matchType: 'CONTAINS' },
    { id: 'rule_def_med_1', keyword: 'კლინიკა', categoryId: 'cat_exp_medical', matchType: 'CONTAINS' },
    { id: 'rule_def_med_2', keyword: 'ევექსი', categoryId: 'cat_exp_medical', matchType: 'CONTAINS' },
    { id: 'rule_def_med_3', keyword: 'თოდუა', categoryId: 'cat_exp_medical', matchType: 'CONTAINS' },
    { id: 'rule_def_med_4', keyword: 'evex', categoryId: 'cat_exp_medical', matchType: 'CONTAINS' },
    { id: 'rule_def_med_5', keyword: 'სტომატოლოგ', categoryId: 'cat_exp_medical', matchType: 'CONTAINS' },
    { id: 'rule_def_pharm_1', keyword: 'psp', categoryId: 'cat_exp_pharmacy', matchType: 'CONTAINS' },
    { id: 'rule_def_pharm_2', keyword: 'პსპ', categoryId: 'cat_exp_pharmacy', matchType: 'CONTAINS' },
    { id: 'rule_def_pharm_3', keyword: 'ავერსი', categoryId: 'cat_exp_pharmacy', matchType: 'CONTAINS' },
    { id: 'rule_def_pharm_4', keyword: 'aversi', categoryId: 'cat_exp_pharmacy', matchType: 'CONTAINS' },
    { id: 'rule_def_pharm_5', keyword: 'ფარმადეპო', categoryId: 'cat_exp_pharmacy', matchType: 'CONTAINS' },
    { id: 'rule_def_pharm_6', keyword: 'pharmadepo', categoryId: 'cat_exp_pharmacy', matchType: 'CONTAINS' },
    { id: 'rule_def_pharm_7', keyword: 'gpc', categoryId: 'cat_exp_pharmacy', matchType: 'CONTAINS' },
    { id: 'rule_def_pharm_8', keyword: 'ჯპს', categoryId: 'cat_exp_pharmacy', matchType: 'CONTAINS' },
    { id: 'rule_def_ship_1', keyword: 'usa2georgia', categoryId: 'cat_exp_shipping', matchType: 'CONTAINS' },
    { id: 'rule_def_ship_2', keyword: 'camex', categoryId: 'cat_exp_shipping', matchType: 'CONTAINS' },
    { id: 'rule_def_ship_3', keyword: 'inex', categoryId: 'cat_exp_shipping', matchType: 'CONTAINS' },
    { id: 'rule_def_ship_4', keyword: 'kiwi post', categoryId: 'cat_exp_shipping', matchType: 'CONTAINS' },
    { id: 'rule_def_ship_5', keyword: 'space cargo', categoryId: 'cat_exp_shipping', matchType: 'CONTAINS' },
    { id: 'rule_def_ship_6', keyword: 'barami', categoryId: 'cat_exp_shipping', matchType: 'CONTAINS' },
    { id: 'rule_def_ship_7', keyword: 'maleo', categoryId: 'cat_exp_shipping', matchType: 'CONTAINS' },
    { id: 'rule_def_ship_8', keyword: 'ამანათ', categoryId: 'cat_exp_shipping', matchType: 'CONTAINS' },
    { id: 'rule_def_veg_1', keyword: 'ხილ-ბოსტან', categoryId: 'cat_exp_veg', matchType: 'CONTAINS' },
    { id: 'rule_def_veg_2', keyword: 'ბოსტნეულ', categoryId: 'cat_exp_veg', matchType: 'CONTAINS' },
    { id: 'rule_def_util_1', keyword: 'თელასი', categoryId: 'cat_exp_utilities', matchType: 'CONTAINS' },
    { id: 'rule_def_util_2', keyword: 'თელმიკო', categoryId: 'cat_exp_utilities', matchType: 'CONTAINS' },
    { id: 'rule_def_util_3', keyword: 'ენერგი', categoryId: 'cat_exp_utilities', matchType: 'CONTAINS' },
    { id: 'rule_def_util_4', keyword: 'energo-pro', categoryId: 'cat_exp_utilities', matchType: 'CONTAINS' },
    { id: 'rule_def_util_5', keyword: 'gwp', categoryId: 'cat_exp_utilities', matchType: 'CONTAINS' },
    { id: 'rule_def_util_6', keyword: 'წყალკანალ', categoryId: 'cat_exp_utilities', matchType: 'CONTAINS' },
    { id: 'rule_def_mob_1', keyword: 'მაგთი', categoryId: 'cat_exp_mobile', matchType: 'CONTAINS' },
    { id: 'rule_def_mob_2', keyword: 'magti', categoryId: 'cat_exp_mobile', matchType: 'CONTAINS' },
    { id: 'rule_def_mob_3', keyword: 'სილქნეტ', categoryId: 'cat_exp_mobile', matchType: 'CONTAINS' },
    { id: 'rule_def_mob_4', keyword: 'silknet', categoryId: 'cat_exp_mobile', matchType: 'CONTAINS' },
    { id: 'rule_def_mob_5', keyword: 'cellfie', categoryId: 'cat_exp_mobile', matchType: 'CONTAINS' },
    { id: 'rule_def_mob_6', keyword: 'სელფი', categoryId: 'cat_exp_mobile', matchType: 'CONTAINS' },
    { id: 'rule_def_house_1', keyword: 'გორგია', categoryId: 'cat_exp_household', matchType: 'CONTAINS' },
    { id: 'rule_def_house_2', keyword: 'gorgia', categoryId: 'cat_exp_household', matchType: 'CONTAINS' },
    { id: 'rule_def_house_3', keyword: 'დომინო', categoryId: 'cat_exp_household', matchType: 'CONTAINS' },
    { id: 'rule_def_house_4', keyword: 'domino', categoryId: 'cat_exp_household', matchType: 'CONTAINS' },
    { id: 'rule_def_house_5', keyword: 'jysk', categoryId: 'cat_exp_household', matchType: 'CONTAINS' },
    { id: 'rule_def_house_6', keyword: 'zarahome', categoryId: 'cat_exp_household', matchType: 'CONTAINS' },
    { id: 'rule_def_park_1', keyword: 'პარკინგ', categoryId: 'cat_exp_parking', matchType: 'CONTAINS' },
    { id: 'rule_def_park_2', keyword: 'parking', categoryId: 'cat_exp_parking', matchType: 'CONTAINS' },
    { id: 'rule_def_trans_1', keyword: 'სატრანსპორტო', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
    { id: 'rule_def_trans_2', keyword: 'bolt', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
    { id: 'rule_def_trans_3', keyword: 'yandex', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
    { id: 'rule_def_trans_4', keyword: 'მეტრო', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
    { id: 'rule_def_trans_5', keyword: 'ავტობუსი', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
    { id: 'rule_def_trans_6', keyword: 'socar', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
    { id: 'rule_def_trans_7', keyword: 'gulf', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
    { id: 'rule_def_trans_8', keyword: 'wissol', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
    { id: 'rule_def_trans_9', keyword: 'ვისოლ', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
    { id: 'rule_def_trans_10', keyword: 'რომპეტროლ', categoryId: 'cat_exp_transport', matchType: 'CONTAINS' },
    { id: 'rule_def_fee_1', keyword: 'საპაკეტო', categoryId: 'cat_exp_bank_fee', matchType: 'CONTAINS' },
    { id: 'rule_def_fee_2', keyword: 'საკომისიო', categoryId: 'cat_exp_bank_fee', matchType: 'CONTAINS' },
    { id: 'rule_def_fee_3', keyword: 'მომსახურების საკომისიო', categoryId: 'cat_exp_bank_fee', matchType: 'CONTAINS' },
    { id: 'rule_def_fee_4', keyword: 'ყოველთვიური საკომისიო', categoryId: 'cat_exp_bank_fee', matchType: 'CONTAINS' },
    { id: 'rule_def_fee_5', keyword: 'sms მომსახურება', categoryId: 'cat_exp_bank_fee', matchType: 'CONTAINS' },
    { id: 'rule_def_fee_6', keyword: 'sms service', categoryId: 'cat_exp_bank_fee', matchType: 'CONTAINS' },
    { id: 'rule_def_tech_1', keyword: 'ალტა', categoryId: 'cat_exp_tech', matchType: 'CONTAINS' },
    { id: 'rule_def_tech_2', keyword: 'alta', categoryId: 'cat_exp_tech', matchType: 'CONTAINS' },
    { id: 'rule_def_tech_3', keyword: 'ზუმერ', categoryId: 'cat_exp_tech', matchType: 'CONTAINS' },
    { id: 'rule_def_tech_4', keyword: 'zoommer', categoryId: 'cat_exp_tech', matchType: 'CONTAINS' },
    { id: 'rule_def_tech_5', keyword: 'ელიტ ელექტრონიქს', categoryId: 'cat_exp_tech', matchType: 'CONTAINS' },
    { id: 'rule_def_renov_1', keyword: 'მეტრომარტ', categoryId: 'cat_exp_renovation', matchType: 'CONTAINS' },
    { id: 'rule_def_renov_2', keyword: 'ბრიკორამა', categoryId: 'cat_exp_renovation', matchType: 'CONTAINS' },
    { id: 'rule_def_renov_3', keyword: 'bricorama', categoryId: 'cat_exp_renovation', matchType: 'CONTAINS' },
    { id: 'rule_def_renov_4', keyword: 'სარემონტო', categoryId: 'cat_exp_renovation', matchType: 'CONTAINS' },
    { id: 'rule_def_sal_1', keyword: 'ხელფას', categoryId: 'cat_inc_salary', matchType: 'CONTAINS' },
    { id: 'rule_def_sal_2', keyword: 'salary', categoryId: 'cat_inc_salary', matchType: 'CONTAINS' }
  ];

  class AppState {
    constructor(storage) {
      this.storage = storage;
      this.mode = 'demo'; // 'demo' ან 'private'
      this.accounts = [];
      this.transactions = [];
      this.categories = [];
      this.budgets = [];
      this.goals = [];
      this.rules = [];
      this.metadata = [];
      this.listeners = new Set();
    }

    /**
     * მსმენელის რეგისტრაცია (UI რეაქტიულობისთვის)
     */
    subscribe(listener) {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }

    notify(event = {}) {
      for (const listener of this.listeners) {
        try {
          listener(this, event);
        } catch (e) {
          console.error('State listener error:', e);
        }
      }
    }

    /**
     * ინიციალიზაცია
     */
    async init() {
      let activeMode = null;
      let isDemoCleared = false;
      try {
        if (typeof localStorage !== 'undefined') {
          activeMode = localStorage.getItem('pf_active_mode');
          isDemoCleared = localStorage.getItem('pf_demo_cleared') === 'true';
        }
      } catch (e) {}

      // თუ მომხმარებელმა აირჩია პირადი რეჟიმი ან დემო გაასუფთავა, ვხსნით პირადში
      if (activeMode === 'private' || isDemoCleared) {
        await this.setMode('private');
        return;
      }

      // თუ აშკარად არჩეულია დემო
      if (activeMode === 'demo') {
        await this.setMode('demo');
        return;
      }

      // პირველი ვიზიტი: ვამოწმებთ, აქვს თუ არა მომხმარებელს უკვე პირადი მონაცემები
      const StorageClass = this.storage.constructor;
      const hasPrivate = await StorageClass.hasPrivateData();
      const preferredMode = hasPrivate ? 'private' : 'demo';
      await this.setMode(preferredMode);
    }

    /**
     * რეჟიმის შეცვლა ('private' ან 'demo')
     */
    async setMode(mode, options = {}) {
      this.mode = mode;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('pf_active_mode', mode);
        }
      } catch (e) {}

      await this.storage.init(mode);

      // თუ დემოა და ცარიელია, ჩავტვირთოთ დემო მონაცემები (თუ დემო შეგნებულად არ გაუსუფთავებია)
      if (mode === 'demo') {
        let isDemoCleared = false;
        try {
          if (typeof localStorage !== 'undefined') {
            isDemoCleared = localStorage.getItem('pf_demo_cleared') === 'true';
          }
        } catch (e) {}

        const existingAccounts = await this.storage.getAll('accounts');
        if (existingAccounts.length === 0 && (!isDemoCleared || options.forceSeed)) {
          const DemoModule = (global.PFApp && global.PFApp.Demo) || (typeof require !== 'undefined' ? require('../demo/demo-data.js') : null);
          if (DemoModule) {
            const demoData = DemoModule.getDemoData();
            await this.storage.importAll(demoData);
            try {
              if (typeof localStorage !== 'undefined') {
                localStorage.removeItem('pf_demo_cleared');
              }
            } catch (e) {}
          }
        }
      } else if (mode === 'private') {
        // თუ პირადია და ცარიელია, შევქმნათ ნაგულისხმევი კატეგორიები
        const existingCats = await this.storage.getAll('categories');
        if (existingCats.length === 0) {
          await this.storage.putBatch('categories', DEFAULT_CATEGORIES);
        }
      }

      await this.ensureDefaultCategoriesAndRules();
      await this.loadAll();
      this.notify({ type: 'MODE_CHANGED', mode });
    }

    /**
     * უზრუნველყოფს მოთხოვნილი კატეგორიების და წესების არსებობას ბაზაში
     */
    async ensureDefaultCategoriesAndRules() {
      try {
        const existingCats = await this.storage.getAll('categories');
        const catMapByName = new Map(existingCats.map(c => [c.name.trim(), c]));

        // ძველი სახელების მიგრაცია ახალ სახელებზე და ფერებზე
        const legacyRenames = {
          'სასურსათო პროდუქტები': { name: 'სურსათი', color: '#2c481f', bgColor: '#dce9cb', textColor: '#2c481f' },
          'კომუნალურები და კავშირი': { name: 'კომუნალური', color: '#131d38', bgColor: '#bac9e5', textColor: '#131d38' },
          'ტრანსპორტი და საწვავი': { name: 'ტრანსპორტირება', color: '#153a1f', bgColor: '#becead', textColor: '#153a1f' },
          'ჯანმრთელობა და აფთიაქი': { name: 'აფთიაქი', color: '#133819', bgColor: '#dbeeef', textColor: '#133819' },
          'სხვადასხვა ხარჯი': { name: 'სხვადასხვა', color: '#0a53a8', bgColor: '#0a53a8', textColor: '#ffffff' }
        };

        for (const cat of existingCats) {
          if (legacyRenames[cat.name]) {
            const renameInfo = legacyRenames[cat.name];
            cat.name = renameInfo.name;
            cat.color = renameInfo.color;
            cat.bgColor = renameInfo.bgColor;
            cat.textColor = renameInfo.textColor;
            await this.storage.put('categories', cat);
            catMapByName.set(cat.name, cat);
          } else {
            const defMatch = DEFAULT_CATEGORIES.find(d => d.name.trim() === cat.name.trim());
            if (defMatch && (!cat.bgColor || !cat.textColor || cat.bgColor !== defMatch.bgColor)) {
              cat.color = defMatch.color;
              cat.bgColor = defMatch.bgColor;
              cat.textColor = defMatch.textColor;
              await this.storage.put('categories', cat);
            }
          }
        }

        // ნებისმიერი კატეგორია, რომელიც ჯერ არ არსებობს, დავამატოთ
        const toAdd = [];
        for (const def of DEFAULT_CATEGORIES) {
          if (!catMapByName.has(def.name.trim())) {
            toAdd.push({ ...def });
          }
        }
        if (toAdd.length > 0) {
          await this.storage.putBatch('categories', toAdd);
        }

        // ავტო-კატეგორიზაციის წესების განახლება
        const existingRules = await this.storage.getAll('rules');
        const existingKeywords = new Set(existingRules.map(r => (r.keyword || '').toLowerCase().trim()));
        const updatedCats = await this.storage.getAll('categories');
        const catMap = new Map(updatedCats.map(c => [c.name.trim(), c.id]));

        const rulesToAdd = [];
        for (const r of DEFAULT_RULES) {
          if (!existingKeywords.has(r.keyword.toLowerCase().trim())) {
            const targetCat = DEFAULT_CATEGORIES.find(d => d.id === r.categoryId);
            const resolvedCatId = targetCat && catMap.get(targetCat.name) ? catMap.get(targetCat.name) : r.categoryId;
            rulesToAdd.push({
              id: r.id,
              keyword: r.keyword,
              categoryId: resolvedCatId,
              matchType: r.matchType || 'CONTAINS'
            });
          }
        }
        if (rulesToAdd.length > 0) {
          await this.storage.putBatch('rules', rulesToAdd);
        }
      } catch (err) {
        console.warn('ensureDefaultCategoriesAndRules error:', err);
      }
    }

    /**
     * მონაცემების ჩატვირთვა საცავიდან მეხსიერებაში
     */
    async loadAll() {
      this.accounts = await this.storage.getAll('accounts');
      this.transactions = await this.storage.getAll('transactions');
      this.categories = await this.storage.getAll('categories');
      this.budgets = await this.storage.getAll('budgets');
      this.goals = await this.storage.getAll('goals');
      this.rules = await this.storage.getAll('rules');
      this.metadata = await this.storage.getAll('metadata');

      // დავალაგოთ ტრანზაქციები თარიღის კლებადობით (უახლესი ზემოთ)
      this.transactions.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });

      this.notify({ type: 'DATA_LOADED' });
    }

    // ==========================================
    // ფინანსური გამოთვლები და ნაშთები
    // ==========================================

    /**
     * ითვლის კონკრეტული ანგარიშის მიმდინარე ნაშთს (მთელ თეთრებში/ცენტებში)
     * საწყისი ნაშთი + შემოსავლები - ხარჯები +/- გადარიცხვები - საკომისიო
     */
    getAccountBalance(accountId) {
      const acc = this.accounts.find(a => a.id === accountId);
      if (!acc) return 0;

      let balance = acc.initialBalance || 0;

      for (const tx of this.transactions) {
        if (tx.isArchived) continue;

        if (tx.accountId === accountId) {
          if (tx.type === 'INCOME') {
            balance += tx.amount;
          } else if (tx.type === 'EXPENSE') {
            balance -= tx.amount;
          } else if (tx.type === 'TRANSFER') {
            // გადამრიცხველი ანგარიშიდან გადის თანხა
            balance -= tx.amount;
            // თუ საკომისიოა მითითებული
            if (tx.transferFee) {
              balance -= tx.transferFee;
            }
          }
        } else if (tx.toAccountId === accountId && tx.type === 'TRANSFER') {
          // მიმღებ ანგარიშზე ჯდება თანხა (სხვა ვალუტის შემთხვევაში - toAmount)
          const receivedAmount = (tx.toAmount !== undefined && tx.toAmount !== null) ? tx.toAmount : tx.amount;
          balance += receivedAmount;
        }
      }

      return balance;
    }

    /**
     * ამოწმებს, ხომ არ არის ოპერაციები ანგარიშის საწყის თარიღამდე
     */
    getPreInitialDateTransactions(accountId) {
      const acc = this.accounts.find(a => a.id === accountId);
      if (!acc || !acc.initialDate) return [];
      return this.transactions.filter(tx =>
        (tx.accountId === accountId || tx.toAccountId === accountId) &&
        tx.date < acc.initialDate
      );
    }

    /**
     * ითვლის საერთო ნაშთებს ვალუტების მიხედვით (ლარი და დოლარი მკაცრად ცალ-ცალკე!)
     */
    getTotalBalances() {
      const totals = { GEL: 0, USD: 0 };
      for (const acc of this.accounts) {
        if (acc.isArchived) continue;
        const bal = this.getAccountBalance(acc.id);
        const curr = (acc.currency || 'GEL').toUpperCase();
        if (totals[curr] !== undefined) {
          totals[curr] += bal;
        }
      }
      return totals;
    }

    /**
     * ითვლის თვის შემოსავლებსა და ხარჯებს ვალუტების მიხედვით
     * ყურადღება: გადარიცხვები არ ითვლება შემოსავლად ან ხარჯად!
     */
    getMonthTotals(monthStr) {
      // monthStr: YYYY-MM
      const res = {
        GEL: { income: 0, expense: 0 },
        USD: { income: 0, expense: 0 }
      };

      const accountsMap = new Map(this.accounts.map(a => [a.id, a]));

      for (const tx of this.transactions) {
        if (tx.isArchived) continue;
        if (!tx.date.startsWith(monthStr)) continue;
        if (tx.type === 'TRANSFER') continue; // გადარიცხვები გამორიცხულია!

        const acc = accountsMap.get(tx.accountId);
        if (!acc) continue;
        const curr = (acc.currency || 'GEL').toUpperCase();
        if (!res[curr]) continue;

        if (tx.type === 'INCOME') {
          res[curr].income += tx.amount;
        } else if (tx.type === 'EXPENSE') {
          res[curr].expense += tx.amount;
        }
      }

      return res;
    }

    /**
     * ითვლის ხარჯების განაწილებას კატეგორიების მიხედვით კონკრეტულ თვეში და ვალუტაში
     */
    getMonthCategoryExpenses(monthStr, currency = 'GEL') {
      const expensesByCat = {};
      const accountsMap = new Map(this.accounts.map(a => [a.id, a]));

      for (const tx of this.transactions) {
        if (tx.isArchived || tx.type !== 'EXPENSE') continue;
        if (!tx.date.startsWith(monthStr)) continue;

        const acc = accountsMap.get(tx.accountId);
        if (!acc || (acc.currency || 'GEL').toUpperCase() !== currency.toUpperCase()) continue;

        const catId = tx.categoryId || 'uncategorized';
        expensesByCat[catId] = (expensesByCat[catId] || 0) + tx.amount;
      }

      return expensesByCat;
    }

    /**
     * ითვლის ბიუჯეტის მდგომარეობას კონკრეტული თვისთვის
     */
    getBudgetStatuses(monthStr) {
      const budgetsForMonth = this.budgets.filter(b => b.month === monthStr);
      const categoriesMap = new Map(this.categories.map(c => [c.id, c]));

      return budgetsForMonth.map(b => {
        const cat = categoriesMap.get(b.categoryId) || { name: 'უცნობი კატეგორია', color: '#64748b' };
        const catExpenses = this.getMonthCategoryExpenses(monthStr, b.currency);
        const spent = catExpenses[b.categoryId] || 0;
        const remaining = b.limitAmount - spent;
        const percent = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;
        const isOver = spent > b.limitAmount;

        return {
          ...b,
          categoryName: cat.name,
          categoryColor: cat.color,
          spent,
          remaining,
          percent,
          isOver
        };
      });
    }

    /**
     * კოპირებს წინა თვის ბიუჯეტებს მიმდინარე თვეში დუბლირების გარეშე
     */
    async copyBudgetsFromPreviousMonth(targetMonth) {
      const [year, month] = targetMonth.split('-').map(Number);
      const prevDate = new Date(year, month - 2, 1);
      const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

      const prevBudgets = this.budgets.filter(b => b.month === prevMonth);
      if (prevBudgets.length === 0) {
        throw new Error('წინა თვის ბიუჯეტები ვერ მოიძებნა');
      }

      const existingCurrentKeys = new Set(
        this.budgets.filter(b => b.month === targetMonth).map(b => `${b.categoryId}_${b.currency}`)
      );

      const toAdd = [];
      for (const pb of prevBudgets) {
        const key = `${pb.categoryId}_${pb.currency}`;
        if (!existingCurrentKeys.has(key)) {
          toAdd.push(Models.createBudget({
            month: targetMonth,
            categoryId: pb.categoryId,
            currency: pb.currency,
            limitAmount: pb.limitAmount / 100
          }));
        }
      }

      if (toAdd.length === 0) {
        return 0;
      }

      await this.storage.putBatch('budgets', toAdd);
      await this.loadAll();
      this.notify({ type: 'BUDGETS_UPDATED' });
      return toAdd.length;
    }

    // ==========================================
    // CRUD ოპერაციები
    // ==========================================

    async saveAccount(accountData) {
      const acc = Models.createAccount(accountData);
      await this.storage.put('accounts', acc);
      await this.loadAll();
      this.notify({ type: 'ACCOUNT_SAVED', account: acc });
      return acc;
    }

    async archiveAccount(accountId, isArchived = true) {
      const acc = this.accounts.find(a => a.id === accountId);
      if (!acc) throw new Error('ანგარიში ვერ მოიძებნა');
      acc.isArchived = isArchived;
      await this.storage.put('accounts', acc);
      await this.loadAll();
      this.notify({ type: 'ACCOUNT_UPDATED', account: acc });
    }

    async saveTransaction(txData) {
      const tx = Models.createTransaction(txData);
      await this.storage.put('transactions', tx);
      await this.loadAll();
      this.notify({ type: 'TRANSACTION_SAVED', transaction: tx });
      return tx;
    }

    async saveTransactionsBatch(txList) {
      const validated = txList.map(item => Models.createTransaction(item));
      await this.storage.putBatch('transactions', validated);
      await this.loadAll();
      this.notify({ type: 'TRANSACTIONS_BATCH_SAVED', count: validated.length });
      return validated;
    }

    async deleteTransaction(id) {
      await this.storage.delete('transactions', id);
      await this.loadAll();
      this.notify({ type: 'TRANSACTION_DELETED', id });
    }

    async deleteTransactionsBatch(ids) {
      if (!ids || ids.length === 0) return 0;
      for (const id of ids) {
        await this.storage.delete('transactions', id);
      }
      await this.loadAll();
      this.notify({ type: 'TRANSACTIONS_BATCH_DELETED', count: ids.length });
      return ids.length;
    }

    async batchAssignCategory(transactionIds, categoryId) {
      const toUpdate = [];
      for (const id of transactionIds) {
        const tx = this.transactions.find(t => t.id === id);
        if (tx) {
          tx.categoryId = categoryId;
          toUpdate.push(tx);
        }
      }
      if (toUpdate.length > 0) {
        await this.storage.putBatch('transactions', toUpdate);
        await this.loadAll();
        this.notify({ type: 'TRANSACTIONS_CATEGORIZED', count: toUpdate.length });
      }
      return toUpdate.length;
    }

    async saveCategory(catData) {
      const cat = Models.createCategory(catData);
      await this.storage.put('categories', cat);
      await this.loadAll();
      this.notify({ type: 'CATEGORY_SAVED', category: cat });
      return cat;
    }

    /**
     * კატეგორიის წაშლა: მოითხოვს ჩანაცვლებას ან დაარქივებას
     */
    async deleteOrArchiveCategory(categoryId, replacementCategoryId = null) {
      const usedCount = this.transactions.filter(t => t.categoryId === categoryId).length;
      if (usedCount > 0 && !replacementCategoryId) {
        // თუ ჩანაცვლება არ არის მითითებული, ვაარქივებთ
        const cat = this.categories.find(c => c.id === categoryId);
        if (cat) {
          cat.isArchived = true;
          await this.storage.put('categories', cat);
          await this.loadAll();
          this.notify({ type: 'CATEGORY_ARCHIVED', category: cat });
          return { action: 'archived' };
        }
      }

      if (usedCount > 0 && replacementCategoryId) {
        // ჩავანაცვლოთ ყველა ოპერაციაში
        const toUpdate = this.transactions
          .filter(t => t.categoryId === categoryId)
          .map(t => ({ ...t, categoryId: replacementCategoryId }));
        await this.storage.putBatch('transactions', toUpdate);
      }

      await this.storage.delete('categories', categoryId);
      await this.loadAll();
      this.notify({ type: 'CATEGORY_DELETED', categoryId });
      return { action: 'deleted' };
    }

    async saveBudget(budgetData) {
      const b = Models.createBudget(budgetData);
      await this.storage.put('budgets', b);
      await this.loadAll();
      this.notify({ type: 'BUDGET_SAVED', budget: b });
      return b;
    }

    async deleteBudget(id) {
      await this.storage.delete('budgets', id);
      await this.loadAll();
      this.notify({ type: 'BUDGET_DELETED', id });
    }

    async saveGoal(goalData) {
      const g = Models.createGoal(goalData);
      await this.storage.put('goals', g);
      await this.loadAll();
      this.notify({ type: 'GOAL_SAVED', goal: g });
      return g;
    }

    /**
     * დანაზოგის მიზნის პროგრესის ჩანაწერი (შენატანი ან გამოტანა)
     * ყურადღება: ეს ჩანაწერი ცვლის მხოლოდ მიზნის პროგრესს და არ ცვლის ანგარიშის ნაშთს!
     */
    async addGoalLog(goalId, amountStr, type = 'DEPOSIT', note = '') {
      const goal = this.goals.find(g => g.id === goalId);
      if (!goal) throw new Error('მიზანი ვერ მოიძებნა');

      const amountCents = Money ? Money.toCents(amountStr) : Math.round(Number(amountStr) * 100);
      if (amountCents <= 0) throw new Error('თანხა უნდა იყოს დადებითი');

      const logEntry = {
        id: Models.generateId('log'),
        date: Models.getLocalDateString(),
        amount: amountCents,
        type: type.toUpperCase(),
        note: note ? note.trim() : ''
      };

      goal.logs = goal.logs || [];
      goal.logs.push(logEntry);

      if (logEntry.type === 'DEPOSIT') {
        goal.currentAmount = (goal.currentAmount || 0) + amountCents;
      } else {
        goal.currentAmount = Math.max(0, (goal.currentAmount || 0) - amountCents);
      }

      await this.storage.put('goals', goal);
      await this.loadAll();
      this.notify({ type: 'GOAL_LOG_ADDED', goal });
      return goal;
    }

    async deleteGoal(id) {
      await this.storage.delete('goals', id);
      await this.loadAll();
      this.notify({ type: 'GOAL_DELETED', id });
    }

    async saveRule(ruleData) {
      const rule = Models.createRule(ruleData);
      await this.storage.put('rules', rule);
      await this.loadAll();
      this.notify({ type: 'RULE_SAVED', rule });
      return rule;
    }

    async deleteRule(id) {
      await this.storage.delete('rules', id);
      await this.loadAll();
      this.notify({ type: 'RULE_DELETED', id });
    }

    /**
     * ავტო-კატეგორიის პოვნა აღწერის მიხედვით
     */
    matchCategory(description) {
      if (!description) return null;
      const lower = description.toLowerCase();
      for (const rule of this.rules) {
        if (rule.matchType === 'EXACT') {
          if (lower === rule.keyword) return rule.categoryId;
        } else {
          if (lower.includes(rule.keyword)) return rule.categoryId;
        }
      }
      return null;
    }

    /**
     * დემო მონაცემების სრული გასუფთავება და პირად სივრცეში გადასვლა
     */
    async clearDemoData() {
      if (typeof this.storage.clearDemoDatabase === 'function') {
        await this.storage.clearDemoDatabase();
      }
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('pf_demo_cleared', 'true');
          localStorage.setItem('pf_active_mode', 'private');
        }
      } catch (e) {}

      await this.setMode('private');
      this.notify({ type: 'DEMO_CLEARED' });
    }

    /**
     * დემო მონაცემების თავიდან ჩატვირთვა / გადატვირთვა
     */
    async resetDemoData() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('pf_demo_cleared');
          localStorage.setItem('pf_active_mode', 'demo');
        }
      } catch (e) {}

      await this.setMode('demo', { forceSeed: true });
      this.notify({ type: 'DEMO_RESET' });
    }

    /**
     * მიმდინარე მონაცემების სრული წაშლა
     */
    async clearAllData() {
      await this.storage.clearAllData();
      if (this.mode === 'private') {
        await this.storage.putBatch('categories', DEFAULT_CATEGORIES);
        await this.storage.putBatch('rules', DEFAULT_RULES);
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('pf_active_mode', 'private');
          }
        } catch (e) {}
      } else if (this.mode === 'demo') {
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('pf_demo_cleared', 'true');
          }
        } catch (e) {}
      }
      await this.loadAll();
      this.notify({ type: 'ALL_DATA_CLEARED' });
    }
  }

  const State = {
    AppState,
    DEFAULT_CATEGORIES,
    DEFAULT_RULES
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = State;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.State = State;
  }
})(typeof window !== 'undefined' ? window : globalThis);
