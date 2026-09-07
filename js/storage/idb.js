/**
 * პირადი ფინანსები - IndexedDB Storage Engine
 * უზრუნველყოფს 100% ლოკალურ, პრივატულ შენახვას ბრაუზერში.
 * დემო და პირადი მონაცემები ინახება ფიზიკურად იზოლირებულ ბაზებში:
 *   - PrivateFinanceDB_private (მომხმარებლის პირადი მონაცემები)
 *   - PrivateFinanceDB_demo (დემო მონაცემები)
 */
(function (global) {
  'use strict';

  const DB_VERSION = 1;
  const STORES = ['accounts', 'transactions', 'categories', 'budgets', 'goals', 'rules', 'metadata'];

  /**
   * IndexedDB ბაზაში ყველა საჭირო object store-ის შექმნა
   */
  function createAllStores(db) {
    // ანგარიშები
    if (!db.objectStoreNames.contains('accounts')) {
      const accStore = db.createObjectStore('accounts', { keyPath: 'id' });
      accStore.createIndex('bank', 'bank', { unique: false });
      accStore.createIndex('currency', 'currency', { unique: false });
    }
    // ოპერაციები
    if (!db.objectStoreNames.contains('transactions')) {
      const txStore = db.createObjectStore('transactions', { keyPath: 'id' });
      txStore.createIndex('accountId', 'accountId', { unique: false });
      txStore.createIndex('date', 'date', { unique: false });
      txStore.createIndex('type', 'type', { unique: false });
      txStore.createIndex('categoryId', 'categoryId', { unique: false });
      txStore.createIndex('bankTxId', 'bankTxId', { unique: false });
      txStore.createIndex('importBatchId', 'importBatchId', { unique: false });
    }
    // კატეგორიები
    if (!db.objectStoreNames.contains('categories')) {
      db.createObjectStore('categories', { keyPath: 'id' });
    }
    // ბიუჯეტები
    if (!db.objectStoreNames.contains('budgets')) {
      const bStore = db.createObjectStore('budgets', { keyPath: 'id' });
      bStore.createIndex('month', 'month', { unique: false });
    }
    // დანაზოგის მიზნები
    if (!db.objectStoreNames.contains('goals')) {
      db.createObjectStore('goals', { keyPath: 'id' });
    }
    // კატეგორიზაციის წესები
    if (!db.objectStoreNames.contains('rules')) {
      db.createObjectStore('rules', { keyPath: 'id' });
    }
    // მეტამონაცემები (ბოლო ექსპორტი, პარამეტრები)
    if (!db.objectStoreNames.contains('metadata')) {
      db.createObjectStore('metadata', { keyPath: 'key' });
    }
  }

  class StorageEngine {
    constructor() {
      this.mode = 'private'; // 'private' ან 'demo'
      this.db = null;
      this.isFallback = false;
      this.fallbackEngine = null;
    }

    /**
     * არჩევს სამუშაო რეჟიმს ('private' ან 'demo') და ინიციალიზებს შესაბამის ბაზას
     */
    async init(mode = 'private') {
      this.mode = mode;
      const dbName = mode === 'demo' ? 'PrivateFinanceDB_demo' : 'PrivateFinanceDB_private';

      // ვამოწმებთ, აქვს თუ არა ბრაუზერს IndexedDB მხარდაჭერა
      const idbFactory = typeof window !== 'undefined' ? window.indexedDB : (typeof indexedDB !== 'undefined' ? indexedDB : null);

      if (!idbFactory) {
        console.warn('IndexedDB არ არის ხელმისაწვდომი, ერთვება სათადარიგო საცავი');
        return this.useFallback(mode);
      }

      try {
        this.db = await new Promise((resolve, reject) => {
          const req = idbFactory.open(dbName, DB_VERSION);

          req.onupgradeneeded = (event) => {
            createAllStores(event.target.result);
          };

          req.onsuccess = (event) => {
            resolve(event.target.result);
          };

          req.onerror = (event) => {
            reject(event.target.error);
          };

          req.onblocked = () => {
            console.warn('IndexedDB დაბლოკილია სხვა ჩანართის მიერ');
          };
        });

        // უსაფრთხოების შემოწმება: თუ ბაზა გაიხსნა, მაგრამ store-ები არ არსებობს
        // (მაგ. hasPrivateData()-მა შექმნა ცარიელი ბაზა ძველ ვერსიაში),
        // წავშალოთ და თავიდან შევქმნათ
        const missingStores = STORES.filter(s => !this.db.objectStoreNames.contains(s));
        if (missingStores.length > 0) {
          console.warn('ბაზაში აკლია store-ები, ხელახლა იქმნება:', missingStores);
          this.db.close();
          this.db = null;

          // ბაზის წაშლა
          await new Promise((resolve) => {
            const delReq = idbFactory.deleteDatabase(dbName);
            delReq.onsuccess = () => resolve();
            delReq.onerror = () => resolve(); // მაინც ვაგრძელებთ
            delReq.onblocked = () => resolve();
          });

          // ხელახლა გახსნა — ახლა onupgradeneeded აუცილებლად ჩაირთვება
          this.db = await new Promise((resolve, reject) => {
            const req = idbFactory.open(dbName, DB_VERSION);
            req.onupgradeneeded = (event) => {
              createAllStores(event.target.result);
            };
            req.onsuccess = (event) => resolve(event.target.result);
            req.onerror = (event) => reject(event.target.error);
          });
        }

        this.isFallback = false;
        return true;
      } catch (err) {
        console.warn('IndexedDB ინიციალიზაციის შეცდომა (file:// ან პირადი რეჟიმი):', err);
        return this.useFallback(mode);
      }
    }

    useFallback(mode) {
      this.isFallback = true;
      const FallbackClass = (global.PFApp && global.PFApp.MemoryStorageEngine) || (typeof require !== 'undefined' ? require('./memory-fallback.js') : null);
      if (FallbackClass) {
        this.fallbackEngine = new FallbackClass(`pf_${mode}_`);
      }
      return true;
    }

    /**
     * მოწმდება, არსებობს თუ არა უკვე მომხმარებლის პირადი მონაცემები.
     * ყურადღება: არ ქმნის ბაზას თუ ის არ არსებობს!
     */
    static async hasPrivateData() {
      try {
        const idbFactory = typeof window !== 'undefined' ? window.indexedDB : null;
        if (!idbFactory) {
          const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('pf_private_data') : null;
          if (raw) {
            const parsed = JSON.parse(raw);
            return (parsed.accounts && parsed.accounts.length > 0) || (parsed.transactions && parsed.transactions.length > 0);
          }
          return false;
        }

        return await new Promise((resolve) => {
          const req = idbFactory.open('PrivateFinanceDB_private', DB_VERSION);

          req.onupgradeneeded = (event) => {
            // ბაზა არ არსებობდა ან ძველი ვერსიაა — პირადი მონაცემები არ გვაქვს.
            // ტრანზაქციის გაუქმება, რომ ცარიელი ბაზა არ შეიქმნას store-ების გარეშე.
            try {
              event.target.transaction.abort();
            } catch (e) {
              // ზოგიერთ ბრაუზერში abort შეიძლება არ იმუშაოს
            }
          };

          req.onsuccess = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains('accounts')) {
              db.close();
              resolve(false);
              return;
            }
            try {
              const tx = db.transaction(['accounts'], 'readonly');
              const store = tx.objectStore('accounts');
              const countReq = store.count();
              countReq.onsuccess = () => {
                const count = countReq.result;
                db.close();
                resolve(count > 0);
              };
              countReq.onerror = () => {
                db.close();
                resolve(false);
              };
            } catch (txErr) {
              db.close();
              resolve(false);
            }
          };
          req.onerror = () => resolve(false);
        });
      } catch (e) {
        return false;
      }
    }

    /**
     * ამოიღებს ყველა ჩანაწერს მოცემული ცხრილიდან
     */
    async getAll(storeName) {
      if (this.isFallback && this.fallbackEngine) {
        return this.fallbackEngine.getAll(storeName);
      }
      // დამცავი შემოწმება: თუ store არ არსებობს, ცარიელ მასივს ვაბრუნებთ
      if (!this.db || !this.db.objectStoreNames.contains(storeName)) {
        return [];
      }
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction([storeName], 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    }

    /**
     * ამოიღებს ერთ კონკრეტულ ჩანაწერს ID-ით
     */
    async get(storeName, id) {
      if (this.isFallback && this.fallbackEngine) {
        return this.fallbackEngine.get(storeName, id);
      }
      if (!this.db || !this.db.objectStoreNames.contains(storeName)) {
        return null;
      }
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction([storeName], 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    }

    /**
     * ჩაწერს ან ანახლებს ჩანაწერს (Insert / Update)
     */
    async put(storeName, item) {
      if (this.isFallback && this.fallbackEngine) {
        return this.fallbackEngine.put(storeName, item);
      }
      if (!this.db || !this.db.objectStoreNames.contains(storeName)) {
        console.warn(`Store "${storeName}" არ არსებობს, put გამოტოვდა`);
        return item;
      }
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction([storeName], 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.put(item);
        req.onsuccess = () => resolve(item);
        req.onerror = () => reject(req.error);
      });
    }

    /**
     * ატომური პაკეტური ჩაწერა (ერთ ტრანზაქციაში)
     */
    async putBatch(storeName, items) {
      if (!items || items.length === 0) return true;
      if (this.isFallback && this.fallbackEngine) {
        return this.fallbackEngine.putBatch(storeName, items);
      }
      if (!this.db || !this.db.objectStoreNames.contains(storeName)) {
        console.warn(`Store "${storeName}" არ არსებობს, putBatch გამოტოვდა`);
        return true;
      }
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction([storeName], 'readwrite');
        const store = tx.objectStore(storeName);
        for (const item of items) {
          store.put(item);
        }
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(new Error('ტრანზაქცია გაუქმდა'));
      });
    }

    /**
     * წაშლის ჩანაწერს ID-ით
     */
    async delete(storeName, id) {
      if (this.isFallback && this.fallbackEngine) {
        return this.fallbackEngine.delete(storeName, id);
      }
      if (!this.db || !this.db.objectStoreNames.contains(storeName)) {
        return true;
      }
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction([storeName], 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.delete(id);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    }

    /**
     * ასუფთავებს მოცემულ ცხრილს
     */
    async clearStore(storeName) {
      if (this.isFallback && this.fallbackEngine) {
        return this.fallbackEngine.clearStore(storeName);
      }
      if (!this.db || !this.db.objectStoreNames.contains(storeName)) {
        return true;
      }
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction([storeName], 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.clear();
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    }

    /**
     * სრულად შლის ყველა მონაცემს მიმდინარე ბაზიდან
     */
    async clearAllData() {
      if (this.isFallback && this.fallbackEngine) {
        return this.fallbackEngine.clearAll();
      }
      // მხოლოდ არსებული store-ების გასუფთავება
      const existingStores = STORES.filter(s => this.db && this.db.objectStoreNames.contains(s));
      if (existingStores.length === 0) return true;

      return new Promise((resolve, reject) => {
        const tx = this.db.transaction(existingStores, 'readwrite');
        for (const storeName of existingStores) {
          tx.objectStore(storeName).clear();
        }
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    }

    /**
     * დემო ბაზის სრული გასუფთავება (PrivateFinanceDB_demo)
     */
    async clearDemoDatabase() {
      if (this.isFallback && this.fallbackEngine) {
        return this.fallbackEngine.clearDemoDatabase();
      }
      const idbFactory = typeof window !== 'undefined' ? window.indexedDB : (typeof indexedDB !== 'undefined' ? indexedDB : null);
      if (!idbFactory) {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('pf_demo_data');
        }
        return true;
      }
      return new Promise((resolve) => {
        const req = idbFactory.open('PrivateFinanceDB_demo', DB_VERSION);
        req.onupgradeneeded = (event) => {
          // თუ დემო ბაზა არ არსებობდა, შევქმნათ store-ები (ცარიელი ბაზის თავიდან ასაცილებლად)
          createAllStores(event.target.result);
        };
        req.onsuccess = (e) => {
          const db = e.target.result;
          const storeNames = Array.from(db.objectStoreNames);
          if (storeNames.length === 0) {
            db.close();
            resolve(true);
            return;
          }
          const tx = db.transaction(storeNames, 'readwrite');
          for (const s of storeNames) {
            tx.objectStore(s).clear();
          }
          tx.oncomplete = () => {
            db.close();
            resolve(true);
          };
          tx.onerror = () => {
            db.close();
            resolve(false);
          };
        };
        req.onerror = () => resolve(false);
      });
    }

    /**
     * სრული მონაცემების ექსპორტი JSON ფორმატში
     */
    async exportAll() {
      if (this.isFallback && this.fallbackEngine) {
        return this.fallbackEngine.exportAll();
      }
      const data = {};
      const existingStores = STORES.filter(s => this.db && this.db.objectStoreNames.contains(s));
      if (existingStores.length === 0) {
        for (const s of STORES) data[s] = [];
        return data;
      }
      const tx = this.db.transaction(existingStores, 'readonly');
      for (const s of existingStores) {
        data[s] = await new Promise((res, rej) => {
          const req = tx.objectStore(s).getAll();
          req.onsuccess = () => res(req.result || []);
          req.onerror = () => rej(req.error);
        });
      }
      // არსებული store-ების გარეშე ცარიელი მასივი
      for (const s of STORES) {
        if (!data[s]) data[s] = [];
      }
      return data;
    }

    /**
     * ატომური იმპორტი და აღდგენა ("ყველაფერი ან არაფერი")
     */
    async importAll(data) {
      if (this.isFallback && this.fallbackEngine) {
        return this.fallbackEngine.importAll(data);
      }
      const existingStores = STORES.filter(s => this.db && this.db.objectStoreNames.contains(s));
      if (existingStores.length === 0) {
        console.warn('ბაზაში store-ები არ არსებობს, იმპორტი ვერ განხორციელდა');
        return false;
      }
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction(existingStores, 'readwrite');
        for (const s of existingStores) {
          const store = tx.objectStore(s);
          store.clear();
          if (Array.isArray(data[s])) {
            for (const item of data[s]) {
              store.put(item);
            }
          }
        }
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(new Error('მონაცემთა აღდგენა გაუქმდა შეცდომის გამო'));
      });
    }
  }

  const Storage = {
    StorageEngine,
    STORES
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Storage;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.Storage = Storage;
  }
})(typeof window !== 'undefined' ? window : globalThis);
