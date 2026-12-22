#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بيبني content.json لتطبيق على المركز: بصمة وحجم كل ملف + اللي يعتبر «محتوى» واللي «كود».

التشغيل من جوّه مجلد التطبيق:
    python3 tools/make-content.py --app shafa --version-json version.json

- بيقرا content.json القديم لو موجود، وبيحافظ على بلوك «builtin» (نسخة المحتوى اللي جوّه
  التطبيق نفسه) وبلوك «prev» (نسخة التطبيق السابقة للرجوع). دول ما بيتغيّروش لوحدهم.
- «إيه الجديد» بييجي من release-notes.json لو موجود، وإلا من notes/changes في version.json.
- بيحسب bytes = الحجم الحقيقي للملف (السيرفر بيخدم من غير ضغط) وsha256.
"""
import argparse, hashlib, json, os, sys

CONTENT_SETS = {
    'shafa': {
        'js': ['catalog-1.js', 'catalog-2.js', 'catalog-3.js', 'catalog-meta.js',
               'drugs.js', 'searchdata.js', 'searchix.js', 'search.js',
               'ddinter.js', 'dd_expl.js', 'interdata.js', 'firstaid.js',
               'uses-data.js', 'extra-dis.js', 'alts-data.js', 'alt.js',
               'flow.js', 'ingmap.js', 'ixcats.js', 'drugindex.js', 'fa-consult.js'],
        'html_all_except': ['index.html', 'settings.html', 'drugsearch.html'],
    },
    'shaghly': {
        'js': [],
        'files': ['jobs.json', 'desc.json', 'desc.js', 'applied.json', 'applied.js',
                  'freelance.json', 'accounts.json'],
        'html_all_except': ['index.html'],
    },
}

SKIP_DIRS = {'.git', 'tools', 'prev', 'node_modules'}


def is_content(app, name):
    c = CONTENT_SETS.get(app, {})
    if name in c.get('files', []):
        return True
    if name in c.get('js', []):
        return True
    if name.endswith('.html') and name not in c.get('html_all_except', ['index.html']):
        return True
    return False


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--app', required=True)
    ap.add_argument('--version-json', default='version.json')
    ap.add_argument('--out', default='content.json')
    a = ap.parse_args()

    root = os.getcwd()
    files = {}
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in filenames:
            full = os.path.join(dirpath, fn)
            rel = os.path.relpath(full, root).replace(os.sep, '/')
            if rel in ('content.json', 'version.json', 'release-notes.json') or rel.startswith('tools/'):
                continue
            if fn.endswith(('.apk', '.zip', '.md')):
                continue
            item = {'b': os.path.getsize(full), 'h': sha256(full)}
            if is_content(a.app, rel):
                item['c'] = 1
            files[rel] = item

    old = {}
    if os.path.exists(a.out):
        try:
            old = json.load(open(a.out, encoding='utf-8'))
        except Exception:
            old = {}

    vj = {}
    if os.path.exists(a.version_json):
        try:
            vj = json.load(open(a.version_json, encoding='utf-8'))
        except Exception:
            vj = {}

    notes = {}
    if os.path.exists('release-notes.json'):
        notes = json.load(open('release-notes.json', encoding='utf-8'))

    content_version = vj.get('contentVersion') or vj.get('dataVersion') or (old.get('contentVersion') or '')
    app_version = vj.get('version') or vj.get('appVersion') or (old.get('appVersion') or '')

    builtin = old.get('builtin')
    if not builtin:
        builtin = {
            'contentVersion': content_version,
            'appVersion': app_version,
            'files': dict((k, v['h']) for k, v in files.items() if v.get('c')),
        }

    app_url = vj.get('apk') or old.get('appUrl') or ''
    app_bytes = vj.get('apk_size') or vj.get('apkSize') or old.get('appBytes') or 0
    app_sha = vj.get('apk_sha256') or vj.get('sha256') or vj.get('apkSha256') or old.get('appSha256') or ''

    out = {
        'app': a.app,
        'contentVersion': content_version,
        'contentNotes': notes.get('contentNotes') or vj.get('notes') or old.get('contentNotes') or [],
        'appVersion': app_version,
        'appUrl': app_url,
        'appBytes': app_bytes,
        'appSha256': app_sha,
        'appNotes': notes.get('appNotes') or vj.get('changes') or vj.get('notes') or old.get('appNotes') or [],
        'builtin': builtin,
        'prev': old.get('prev') or {},
        'files': files,
    }
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    c = [k for k, v in files.items() if v.get('c')]
    print('files=%d content=%d bytes=%d content_bytes=%d -> %s'
          % (len(files), len(c), sum(v['b'] for v in files.values()),
             sum(v['b'] for v in files.values() if v.get('c')), a.out))


if __name__ == '__main__':
    main()
