/**
 * პირადი ფინანსები - Memory / Local Storage Fallback
 * გამოიყენება იმ იშვიათ შემთხვევებში, როდესაც ბრაუზერი ზღუდავს IndexedDB-ს file:// რეჟიმში.
 */
(function (global) {
  'use strict';

  class MemoryStorageEngine {
    constructor(prefix = 'pf_fallback_') {
      this.prefix = prefix;
      this.isFallback = true;
      this.memory = {
        accounts: [],
        transactions: [],
        categories: [],
        budgets: [],
        goals: [],
        rules: [],
        metadata: []
      };
      this.loadFromLocalStorage();
    }

    loadFromLocalStorage() {
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(this.prefix + 'data');
          if (raw) {
            const parsed = JSON.parse(raw);
            Object.assign(this.memory, parsed);
          }
        }
      } catch (e) {
        console.warn('LocalStorage-დან ჩატვირთვა ვერ მოხერხდა', e);
      }
    }

    async init(mode = 'private') {
      this.mode = mode;
      this.prefix = `pf_${mode}_`;
      this.memory = {
        accounts: [],
        transactions: [],
        categories: [],
        budgets: [],
        goals: [],
        rules: [],
        metadata: []
      };
      this.loadFromLocalStorage();
      return true;
    }

    persist() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(this.prefix + 'data', JSON.stringify(this.memory));
        }
      } catch (e) {
        console.warn('LocalStorage-ში შენახვა ვერ მოხერხდა', e);
      }
    }

    async getAll(storeName) {
      return [...(this.memory[storeName] || [])];
    }

    async get(storeName, id) {
      const list = this.memory[storeName] || [];
      return list.find(item => item.id === id || item.key === id) || null;
    }

    async put(storeName, item) {
      const list = this.memory[storeName] || (this.memory[storeName] = []);
      const keyProp = item.id !== undefined ? 'id' : 'key';
      const idx = list.findIndex(x => x[keyProp] === item[keyProp]);
      if (idx >= 0) {
        list[idx] = item;
      } else {
        list.push(item);
      }
      this.persist();
      return item;
    }

    async putBatch(storeName, items) {
      const list = this.memory[storeName] || (this.memory[storeName] = []);
      for (const item of items) {
        const keyProp = item.id !== undefined ? 'id' : 'key';
        const idx = list.findIndex(x => x[keyProp] === item[keyProp]);
        if (idx >= 0) {
          list[idx] = item;
        } else {
          list.push(item);
        }
      }
      this.persist();
      return true;
    }

    async delete(storeName, id) {
      const list = this.memory[storeName] || [];
      const keyProp = list.some(x => x.key !== undefined) ? 'key' : 'id';
      this.memory[storeName] = list.filter(item => item[keyProp] !== id);
      this.persist();
      return true;
    }

    async clearStore(storeName) {
      this.memory[storeName] = [];
      this.persist();
      return true;
    }

    async clearAll() {
      for (const k of Object.keys(this.memory)) {
        this.memory[k] = [];
      }
      this.persist();
      return true;
    }

    async clearAllData() {
      return this.clearAll();
    }

    async clearDemoDatabase() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('pf_demo_data');
        }
      } catch (e) {}
      if (this.prefix === 'pf_demo_') {
        return this.clearAll();
      }
      return true;
    }

    async exportAll() {
      return JSON.parse(JSON.stringify(this.memory));
    }

    async importAll(data) {
      for (const key of Object.keys(this.memory)) {
        if (Array.isArray(data[key])) {
          this.memory[key] = [...data[key]];
        }
      }
      this.persist();
      return true;
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MemoryStorageEngine;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.MemoryStorageEngine = MemoryStorageEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
