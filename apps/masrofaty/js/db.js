/* db.js — تخزين محلي بالكامل (IndexedDB) بدون أي سيرفر. */
const DB = (function () {
  const NAME = 'masrofaty', VER = 1;
  const STORES = ['merchants', 'tx', 'expenses', 'categories', 'settings', 'images', 'backups'];
  let _db = null;

  function open() {
    if (_db) return Promise.resolve(_db);
    return new Promise(function (res, rej) {
      let r;
      try { r = indexedDB.open(NAME, VER); } catch (e) { rej(e); return; }
      r.onupgradeneeded = function (e) {
        const db = e.target.result;
        STORES.forEach(function (n) {
          if (!db.objectStoreNames.contains(n)) db.createObjectStore(n, { keyPath: 'id' });
        });
      };
      r.onsuccess = function (e) { _db = e.target.result; res(_db); };
      r.onerror = function (e) { rej(e.target.error); };
    });
  }
  function p(req) {
    return new Promise(function (res, rej) {
      req.onsuccess = function () { res(req.result); };
      req.onerror = function () { rej(req.error); };
    });
  }
  async function store(name, mode) {
    const db = await open();
    return db.transaction(name, mode).objectStore(name);
  }
  return {
    open: open,
    all: async function (name) { return p((await store(name, 'readonly')).getAll()); },
    get: async function (name, id) { return p((await store(name, 'readonly')).get(id)); },
    put: async function (name, obj) { return p((await store(name, 'readwrite')).put(obj)); },
    del: async function (name, id) { return p((await store(name, 'readwrite')).delete(id)); },
    clear: async function (name) { return p((await store(name, 'readwrite')).clear()); },
    putMany: async function (name, arr) {
      const db = await open();
      const t = db.transaction(name, 'readwrite');
      const s = t.objectStore(name);
      arr.forEach(function (o) { s.put(o); });
      return new Promise(function (res, rej) { t.oncomplete = function () { res(true); }; t.onerror = function () { rej(t.error); }; });
    }
  };
})();

/* البيانات في الذاكرة بعد التحميل — كل قراءة فورية، والكتابة بتتحفظ على الجهاز. */
const Data = {
  merchants: [], tx: [], expenses: [], categories: [], settings: {}, images: {},

  async load() {
    await DB.open();
    const [merchants, tx, expenses, categories, settings] = await Promise.all([
      DB.all('merchants'), DB.all('tx'), DB.all('expenses'), DB.all('categories'), DB.all('settings')
    ]);
    this.merchants = merchants || [];
    this.tx = tx || [];
    this.expenses = expenses || [];
    this.categories = categories || [];
    this.settings = {};
    (settings || []).forEach(function (s) { Data.settings[s.id] = s.value; });
    if (!this.categories.length) await this.seedCategories();
    if (this.settings.installed === undefined) {
      this.settings.installed = new Date().toISOString();
      await DB.put('settings', { id: 'installed', value: this.settings.installed });
    }
  },

  async seedCategories() {
    const defs = [
      ['أكل وشرب', 'expense'], ['مواصلات', 'expense'], ['البيت', 'expense'], ['كهربا ومياه', 'expense'],
      ['إنترنت وموبايل', 'expense'], ['صحة', 'expense'], ['تعليم', 'expense'], ['ملابس', 'expense'],
      ['ترفيه', 'expense'], ['صيانة', 'expense'], ['أخرى', 'expense'],
      ['المرتب', 'income'], ['بيع حاجة', 'income'], ['دخل إضافي', 'income']
    ];
    this.categories = defs.map(function (d, i) {
      return { id: 'cat' + i + '-' + Date.now().toString(36), name: d[0], kind: d[1], builtin: true };
    });
    await DB.putMany('categories', this.categories);
  },

  async set(key, value) {
    this.settings[key] = value;
    await DB.put('settings', { id: key, value: value });
  },

  async saveImage(id, dataUrl) {
    this.images[id] = dataUrl;
    await DB.put('images', { id: id, data: dataUrl });
  },
  async getImage(id) {
    if (this.images[id]) return this.images[id];
    const rec = await DB.get('images', id);
    if (rec) this.images[id] = rec.data;
    return rec ? rec.data : null;
  },
  async delImage(id) {
    delete this.images[id];
    await DB.del('images', id);
  },

  merchant(id) { return this.merchants.find(function (m) { return m.id === id; }) || null; },
  category(id) { return this.categories.find(function (c) { return c.id === id; }) || null; }
};
