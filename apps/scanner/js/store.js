/* store.js — تخزين محلي بالكامل (IndexedDB). مفيش أي رفع لأي سيرفر. */
const DB_NAME = 'scanner-db', DB_VER = 1;
let _db = null;

function openDB() {
  if (_db) return Promise.resolve(_db);
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('docs')) db.createObjectStore('docs', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('folders')) db.createObjectStore('folders', { keyPath: 'id' });
    };
    r.onsuccess = () => { _db = r.result; res(_db); };
    r.onerror = () => rej(r.error);
  });
}

function reqP(req) {
  return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
}

const Store = {
  uid() { return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
  async allDocs() {
    const db = await openDB();
    const all = await reqP(db.transaction('docs').objectStore('docs').getAll());
    return all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  },
  async getDoc(id) {
    const db = await openDB();
    return reqP(db.transaction('docs').objectStore('docs').get(id));
  },
  async putDoc(doc) {
    doc.updatedAt = Date.now();
    const db = await openDB();
    await reqP(db.transaction('docs', 'readwrite').objectStore('docs').put(doc));
    return doc;
  },
  async delDoc(id) {
    const db = await openDB();
    await reqP(db.transaction('docs', 'readwrite').objectStore('docs').delete(id));
  },
  async allFolders() {
    const db = await openDB();
    return reqP(db.transaction('folders').objectStore('folders').getAll());
  },
  async putFolder(f) {
    const db = await openDB();
    await reqP(db.transaction('folders', 'readwrite').objectStore('folders').put(f));
    return f;
  },
  async delFolder(id) {
    const db = await openDB();
    await reqP(db.transaction('folders', 'readwrite').objectStore('folders').delete(id));
  }
};
