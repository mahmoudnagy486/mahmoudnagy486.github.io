/* ملخصاتي — تخزين محلي (IndexedDB). مفيش أي سيرفر. */
var M = (typeof globalThis.M !== 'undefined') ? globalThis.M : (globalThis.M = {});

(function () {
  'use strict';
  var DB_NAME = 'molakhasaty';
  var DB_VER = 1;
  var dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains('books')) {
          var b = db.createObjectStore('books', { keyPath: 'id' });
          b.createIndex('addedAt', 'addedAt');
          b.createIndex('category', 'category');
        }
        if (!db.objectStoreNames.contains('summaries')) {
          var s = db.createObjectStore('summaries', { keyPath: 'id' });
          s.createIndex('bookId', 'bookId');
          s.createIndex('createdAt', 'createdAt');
        }
        if (!db.objectStoreNames.contains('notes')) {
          var n = db.createObjectStore('notes', { keyPath: 'id' });
          n.createIndex('bookId', 'bookId');
        }
        if (!db.objectStoreNames.contains('highlights')) {
          var h = db.createObjectStore('highlights', { keyPath: 'id' });
          h.createIndex('bookId', 'bookId');
        }
        if (!db.objectStoreNames.contains('sessions')) {
          var ss = db.createObjectStore('sessions', { keyPath: 'id' });
          ss.createIndex('day', 'day');
        }
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'k' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbp;
  }

  function tx(store, mode) {
    return open().then(function (db) {
      return db.transaction(store, mode).objectStore(store);
    });
  }

  function reqp(request) {
    return new Promise(function (res, rej) {
      request.onsuccess = function () { res(request.result); };
      request.onerror = function () { rej(request.error); };
    });
  }

  function put(store, val) { return tx(store, 'readwrite').then(function (s) { return reqp(s.put(val)); }); }
  function get(store, key) { return tx(store, 'readonly').then(function (s) { return reqp(s.get(key)); }); }
  function del(store, key) { return tx(store, 'readwrite').then(function (s) { return reqp(s.delete(key)); }); }
  function all(store) { return tx(store, 'readonly').then(function (s) { return reqp(s.getAll()); }); }
  function byIndex(store, index, value) { return tx(store, 'readonly').then(function (s) { return reqp(s.index(index).getAll(value)); }); }

  function kvGet(k, dflt) { return get('kv', k).then(function (r) { return r ? r.v : dflt; }); }
  function kvSet(k, v) { return put('kv', { k: k, v: v }); }

  function newId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  M.db = {
    open: open, put: put, get: get, del: del, all: all, byIndex: byIndex,
    kvGet: kvGet, kvSet: kvSet, newId: newId
  };
})();
