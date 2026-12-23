#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
سحب مكتبة الإذاعة من API إذاعة القرآن الكريم الرسمية (misrquran.gov.eg)،
نسخ الصوت على حساب archive.org بتاع صاحب التطبيق، وبناء ملفات الداتا
اللي التطبيق بيقراها.

مراحل التشغيل (كل مرحلة لوحدها):
  fetch   : تنزيل قوايم البرامج والحلقات وتسجيلات القرآن من الـAPI
  plan    : مقارنة اللي في الـAPI باللي في الداتا المنشورة، وتحديد الجديد
  copy    : تنزيل الصوت من مصدر الإذاعة ورفعه نسخة على archive.org (محتاج مفاتيح)
  build   : كتابة ملفات الداتا (سور باسم السورة، وربطها بالقارئ أو المبتهل)

مفيش أي رابط خارجي بيتكتب في الداتا: كل مقطع لازم يكون نسخة على حساب
archive.org بتاع التطبيق، والمرحلة copy هي اللي بتعمل النسخة دي.

قاعدة قسم الإذاعة (مهمة — أي إضافة جديدة لازم تمشي عليها):
قسم الإذاعة = تسجيلات بث حقيقية بس: قرآن الصلوات (فجر/ظهر/عصر/مغرب/عشاء)،
الجمعة، الأمسيات، والمقاطع المجودة. المصحف الكامل (مرتل أو مجرد أو معلم)
ممنوع يدخل هنا بأي شكل، لأن مكانه قسم «المصحف الكامل» (data/moshaf) وأي نسخة
منه هنا بتبقى تكرار لنفس التسجيل في القسمين. القاعدة متطبقة في stage_build
(بترفض المقطع وقت الإدخال) وفي stage_purge (بتمسح أي حاجة دخلت قبل كده).
"""
import argparse
import glob
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request

API = "https://API.misrquran.gov.eg/api"
UA = "Mozilla/5.0 (compatible; quraa-radio/1.0)"
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # quraa/
DATA = os.path.join(ROOT, "data")
WORK = os.environ.get("QURAA_WORK", "/tmp/quraa-radio")

# ---------------------------------------------------------------- helpers


def http_json(url, method="GET", body=None, tries=3):
    """طلب JSON من الـAPI مع إعادة محاولة."""
    last = None
    for i in range(tries):
        try:
            data = json.dumps(body or {}).encode() if method == "POST" else None
            req = urllib.request.Request(url, data=data, method=method)
            req.add_header("User-Agent", UA)
            req.add_header("Referer", "https://misrquran.gov.eg/")
            req.add_header("Origin", "https://misrquran.gov.eg")
            if data:
                req.add_header("Content-Type", "application/json")
            with urllib.request.urlopen(req, timeout=45) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError("request failed: %s (%s)" % (url, last))


def read_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def norm(s):
    """تطبيع عربي بسيط للمقارنة (همزات، تشكيل، ة/ه، ى/ي)."""
    s = (s or "").replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ٱ", "ا")
    s = re.sub(r"[\u064B-\u065F\u0670\u0640]", "", s)
    return re.sub(r"\s+", " ", s.replace("ة", "ه").replace("ى", "ي")).strip()


# ---------------------------------------------------------------- قاعدة الإذاعة

# علامات المصحف الكامل اللي ممنوع تدخل قسم الإذاعة. لو العنوان فيه واحدة منها
# يبقى ده مصحف كامل مش تسجيل بث، ومكانه قسم المصاحف.
FULL_MUSHAF_MARKERS = (
    "المصحف المرتل",   # المصحف المرتل: مقاطع من المصحف الكامل بالمرتل
    "المصحف المجرد",   # نفس الحكاية بالاسم التاني
    "المصحف المعلم",   # المصحف المعلم (بترديد المعلم)
    "مصحف معلم",       # نفس المعلم بعنوان قصير
    "مقسم اثمان",      # القرآن مقسم أثمان = مصحف كامل بس مقسّم
)


def is_full_mushaf(it):
    """المقطع ده مصحف كامل (مرتل/مجرد/معلم)؟ لو أيوه ممنوع في قسم الإذاعة."""
    title = (it or {}).get("title") or ""
    if (it or {}).get("section") == "moshaf":
        return True
    if "دعاء" in title:          # أدعية ختم القرآن مذكورة في عنوانها «المصحف المرتل»
        return False
    if "مرتل" in title and "مجود" not in title:
        return True
    return any(m in title for m in FULL_MUSHAF_MARKERS)


TITLES = ("الشيخ", "القارئ", "القارىء", "د", "دكتور", "فضيلة", "الاستاذ", "الأستاذ")


def person_key(name):
    """اسم الشخص من غير ألقابه، عشان نطابق أسماء الـAPI بأسماء الداتا."""
    n = norm(name)
    for t in TITLES:
        n = re.sub(r"^" + re.escape(norm(t)) + r"\s+", "", n)
    return n


def slug_for(name, prefix="off"):
    """نفس نمط السلاجات الموجودة: off + الاسم من غير مسافات."""
    return prefix + re.sub(r"\s+", "", (name or "").strip())


def load_surahs():
    """أسماء السور الـ١١٤ من ملف الفهرس اللي التطبيق بيستخدمه."""
    raw = open(os.path.join(DATA, "index.js"), encoding="utf-8").read()
    m = re.search(r'"surahs":\[(.*?)\]', raw)
    return [x.strip('"') for x in m.group(1).split(",")]


# ---------------------------------------------------------------- fetch


def stage_fetch(args):
    os.makedirs(WORK, exist_ok=True)
    print("• برامج الإذاعة…")
    progs = http_json(API + "/Programs/GetAll?pageSize=500&pageNumber=0").get("data") or []
    print("  %d برنامج" % len(progs))

    print("• حلقات كل برنامج…")
    episodes = {}
    for p in progs:
        pid = p["id"]
        got, page = [], 1
        while True:
            url = "%s/Episodes/GetAllEpisodes?firstItemId=%s&&first=&second=&pageSize=100&pageNumber=%d" % (API, pid, page)
            d = http_json(url)
            items = ((d.get("response") or {}).get("data")) or []
            if not items:
                break
            got += items
            if len(got) >= (d.get("count") or 0):
                break
            page += 1
            if page > 80:
                break
        episodes[pid] = got
        print("  %-45s %4d" % (p.get("title", "")[:45], len(got)))

    print("• تسجيلات القرآن في الإذاعة…")
    recs, page = [], 0
    while True:
        url = "%s/QuraanRecordings/GetAll?pageSize=100&pageNumber=%d&pioneerId=&recitationId=&narrationId=" % (API, page)
        d = http_json(url, method="POST", body={})
        items = ((d.get("data") or {}).get("responseObject")) or []
        if not items:
            break
        recs += items
        page += 1
        if page > 80:
            break
    print("  %d تسجيل" % len(recs))

    write_json(os.path.join(WORK, "cache.json"), {"programs": progs, "episodes": episodes, "recordings": recs})
    print("اتحفظ في %s" % os.path.join(WORK, "cache.json"))


# ---------------------------------------------------------------- plan


def existing_refs():
    """كل الـrefs والـids الموجودة في الداتا المنشورة (عشان مفيش تكرار)."""
    refs, ids = set(), set()
    for base, _dirs, files in os.walk(os.path.join(DATA, "radio")):
        for f in files:
            if not f.endswith(".json"):
                continue
            d = read_json(os.path.join(base, f))
            items = (d or {}).get("items") or []
            for it in items:
                if it.get("ref"):
                    refs.add(str(it["ref"]))
                if it.get("id"):
                    ids.add(it["id"])
    seg = read_json(os.path.join(DATA, "radio", "segments.json"), {}) or {}
    for it in seg.get("items") or []:
        ids.add(it.get("id"))
    return refs, ids


def stage_plan(args):
    cache = read_json(os.path.join(WORK, "cache.json"))
    if not cache:
        sys.exit("محتاج تشغّل المرحلة fetch الأول")
    refs, ids = existing_refs()
    surahs = load_surahs()
    snorm = [(i + 1, s, norm(s)) for i, s in enumerate(surahs)]

    def surah_of(title):
        t = norm(title)
        found = [n for n, s, sn in snorm if sn and sn in t]
        return found[0] if found else None

    new_quran = []
    for r in cache["recordings"]:
        ref = str((r.get("mediaService") or {}).get("audioRef") or "")
        if not ref or ref in refs:
            continue
        new_quran.append({
            "api_id": r["id"],
            "ref": ref,
            "reciter": ((r.get("pioneer") or {}).get("name") or "").strip(),
            "title": (r.get("title") or "").strip(),
            "narration": ((r.get("narration") or {}).get("name") or "").strip(),
            "duration_sec": (r.get("mediaService") or {}).get("durationInSec") or 0,
            "surah": surah_of(r.get("title") or ""),
        })

    new_eps = []
    for p in cache["programs"]:
        pid = p["id"]
        for e in cache["episodes"].get(pid, []):
            eid = "ep_" + e["id"]
            if eid in ids:
                continue
            new_eps.append({
                "api_id": e["id"],
                "program": (p.get("title") or "").strip(),
                "title": (e.get("title") or "").strip(),
                "host": (e.get("host") or "").strip(),
                "date": (e.get("date") or "")[:10],
                "duration_sec": (e.get("mediaService") or {}).get("durationInSec") or 0,
                "ref": str((e.get("mediaService") or {}).get("audioRef") or ""),
                "surah": surah_of(e.get("title") or ""),
            })

    plan = {"quran": new_quran, "episodes": new_eps}
    write_json(os.path.join(WORK, "plan.json"), plan)
    hrs_q = sum(x["duration_sec"] for x in new_quran) / 3600.0
    hrs_e = sum(x["duration_sec"] for x in new_eps) / 3600.0
    print("جديد: %d تسجيل قرآن (%.0f ساعة) + %d حلقة برامج (%.0f ساعة)" % (len(new_quran), hrs_q, len(new_eps), hrs_e))
    print("تقدير الحجم على ١٢٨ ك.ب/ث: %.0f جيجا" % ((hrs_q + hrs_e) * 3600 * 128000 / 8 / 1e9))
    print("خطط في %s" % os.path.join(WORK, "plan.json"))


# ---------------------------------------------------------------- copy


def hls_url(ref):
    """رابط الصوت للمرجع. بيرجع فاضي لو الـAPI رفض المرجع (مش بنكسر الدفعة)."""
    try:
        d = http_json("%s/MediaService/GetVideoHlsUrl?videoRefno=%s" % (API, urllib.parse.quote(str(ref))), tries=2)
        return ((d.get("response") or {}).get("video_url")) or ""
    except Exception:
        return ""


def ia_put(identifier, path, meta):
    """رفع ملف على archive.org بالـS3 API (محتاج IA_ACCESS_KEY و IA_SECRET_KEY)."""
    access = os.environ.get("IA_ACCESS_KEY")
    secret = os.environ.get("IA_SECRET_KEY")
    if not access or not secret:
        raise RuntimeError("مفيش مفاتيح archive.org (IA_ACCESS_KEY / IA_SECRET_KEY)")
    url = "https://s3.us.archive.org/%s/%s" % (identifier, urllib.parse.quote(os.path.basename(path)))
    with open(path, "rb") as f:
        payload = f.read()
    req = urllib.request.Request(url, data=payload, method="PUT")
    req.add_header("Authorization", "LOW %s:%s" % (access, secret))
    req.add_header("x-archive-auto-make-bucket", "1")
    req.add_header("x-archive-meta-mediatype", "audio")
    req.add_header("x-archive-meta-collection", "opensource_audio")
    for k, v in meta.items():
        # هيدرات HTTP بتتبعت latin-1، فبنمرّر بايتات UTF-8 زي ما هي عشان العربي ما يكسرش
        req.add_header("x-archive-meta-" + k, str(v).encode("utf-8").decode("latin-1"))
    req.add_header("Content-Type", "audio/mpeg")
    with open(path, "rb") as f:
        with urllib.request.urlopen(req, timeout=600) as r:
            return r.status


def download(ref, out, duration=0):
    """تنزيل صوت المقطع من الإذاعة كما هو.

    الصوت أصلاً mp3، فبننسخه من غير تحويل (أسرع وجودة الأصل). وبنحدد -t بمدة
    المقطع لأن بلاي ليست الإذاعة مفتوحة، فمن غير حد أعلى ffmpeg يفضل سامع للأبد.
    """
    url = hls_url(ref)
    if not url:
        raise RuntimeError("مفيش رابط صوت للمرجع %s" % ref)
    base = ["ffmpeg", "-y", "-loglevel", "error", "-i", url, "-vn"]
    if duration:
        base += ["-t", str(int(duration) + 2)]
    # الأول: نسخ الصوت كما هو (أسرع بكتير). لو المصدر مش mp3 صافي، نحوله ٦٤ ك.ب مونو.
    try:
        subprocess.run(base + ["-c:a", "copy", out], check=True, capture_output=True)
        return out
    except subprocess.CalledProcessError:
        subprocess.run(base + ["-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", out], check=True)
        return out


def verify(url):
    """التأكد إن الرابط ٢٠٠ وصوته حقيقي مش صفحة HTML."""
    req = urllib.request.Request(url, method="HEAD")
    req.add_header("User-Agent", UA)
    with urllib.request.urlopen(req, timeout=45) as r:
        return r.status == 200 and "audio" in (r.headers.get("Content-Type") or "")



def _slugify_ar(name):
    """سلاج ASCII لآيتم archive.org: حروف وأرقام، وإلا بصمة قصيرة من الاسم."""
    s = re.sub(r"[^A-Za-z0-9]+", "-", (name or "")).strip("-").lower()
    if not s:
        import hashlib
        s = "p" + hashlib.md5((name or "").encode("utf-8")).hexdigest()[:8]
    return s[:60]


def item_id_for(kind, it):
    """آيتم واحد لكل برنامج (أو لكل قارئ في حالة تلاوات الإذاعة).

    archive.org بحدد إنشاء الآيتمات الجديدة، مش الملفات جوه الآيتم، فنجمع
    عشرات المقاطع في آيتم واحد: إنشاء واحد وملفات كتير.
    """
    if kind == "programs":
        return "quraa-radio-" + _slugify_ar(it.get("program") or "program")
    return "quraa-radio-quran-" + _slugify_ar(it.get("reciter") or "quran")


def item_title_for(kind, it):
    if kind == "programs":
        return (it.get("program") or "").strip() or "برامج إذاعة القرآن الكريم"
    return "تلاوات إذاعة القرآن الكريم — " + (it.get("reciter") or "").strip()


def stage_copy(args):
    plan = read_json(os.path.join(WORK, "plan.json"))
    if not plan:
        sys.exit("محتاج تشغّل المرحلة plan الأول")
    cool_path = os.path.join(WORK, "cooldown.json")
    cool = read_json(cool_path, {}) or {}
    if cool.get("until", 0) > time.time():
        print("⏸ في فترة تهدئة لحد %s — مفيش رفع في الدورة دي"
              % time.strftime("%H:%M", time.localtime(cool["until"])))
        return
    done = read_json(os.path.join(WORK, "copied.json"), {}) or {}
    failed = read_json(os.path.join(WORK, "failed.json"), {}) or {}
    todo = [("quran", x) for x in plan["quran"]] + [("programs", x) for x in plan["episodes"]]
    todo = [t for t in todo if t[1]["ref"] not in done and failed.get(t[1]["ref"], 0) < 2]
    # الأولوية: ابتهالات الإذاعة (عشان قسم الابتهالات يتعمر بأسماء أصحابها)،
    # وبعدها الأقصر: الدورة تخلص حاجة كاملة بدل ما تقطع مقطع طويل.
    IBT = re.compile(r"ابتهال|تسابيح|أمسيات|امسيات")
    todo.sort(key=lambda t: (0 if (t[0] == "programs" and IBT.search(t[1].get("program") or "")) else 1,
                             t[1].get("duration_sec") or 10**9))
    print("محتاج نسخ: %d مقطع" % len(todo))
    for kind, it in todo[: args.limit]:
        ref = it["ref"]
        ident = item_id_for(kind, it)
        mp3 = os.path.join(WORK, "audio", ref + ".mp3")
        os.makedirs(os.path.dirname(mp3), exist_ok=True)
        try:
            if not it.get("duration_sec"):
                raise RuntimeError("مدة غير معروفة")
            download(ref, mp3, it.get("duration_sec") or 0)
            ia_put(ident, mp3, {"title": item_title_for(kind, it)[:200], "identifier": ident})
            url = "https://archive.org/download/%s/%s" % (ident, urllib.parse.quote(os.path.basename(mp3)))
            if not verify(url):
                print("  ✗ %s: الملف مرفوع بس مش بيتحمّل" % ref)
                continue
            done[ref] = {"identifier": ident, "url": url, "kind": kind, "api_id": it["api_id"]}
            print("  ✓ %s" % ref)
        except Exception as e:  # noqa: BLE001
            msg = str(e)
            print("  ✗ %s: %s" % (ref, msg))
            if "503" in msg or "Slow Down" in msg:
                mins = int(os.environ.get("QURAA_COOLDOWN_MIN", "30"))
                write_json(cool_path, {"until": time.time() + mins * 60})
                print("  ⏸ archive.org بيرفض الرفع (rate limit) — تهدئة %d دقيقة" % mins)
                break
            failed[ref] = failed.get(ref, 0) + 1
            write_json(os.path.join(WORK, "failed.json"), failed)
        finally:
            if os.path.exists(mp3):
                os.remove(mp3)
        write_json(os.path.join(WORK, "copied.json"), done)



# ---------------------------------------------------------------- hours


def stage_hours(args):
    """أرشيف البث بالساعة: بنقارن بالساعات اللي على السيرفر فعلاً (تاريخ + ساعة)، مش بعدد.

    كده أي ساعة فاتت في دورة سابقة بتتصلّح لوحدها بدل ما تفضل فجوة دايمة.
    """
    import datetime
    path = os.path.join(DATA, "radio", "hours.json")
    d = read_json(path) or {"dates": [], "items": []}
    have = {(it.get("date"), it.get("hour")) for it in d.get("items", [])}
    now = datetime.datetime.now()
    added = 0
    for back in range(0, args.days):
        day = now - datetime.timedelta(days=back)
        date = day.strftime("%d-%m-%Y")
        for h in range(0, 24):
            hour = datetime.datetime(2000, 1, 1, h).strftime("%I:%M:%S %p")
            if (date, hour) in have:
                continue
            if back == 0 and h >= now.hour:      # الساعة الحالية لسه بتتسجل
                continue
            url = "https://elamal.zahcode.online/radio_app/recordings/%s/%s.mp3" % (date, urllib.parse.quote(hour))
            head = subprocess.run(["curl", "-s", "-I", "-m", "20", url], capture_output=True, text=True).stdout
            size = 0
            for line in head.splitlines():
                if line.lower().startswith("content-length:"):
                    size = int((line.split(":", 1)[1].strip() or 0))
            if size < 100000:
                continue
            d["items"].append({
                "id": "arc_%s_%s%s" % (date, hour.replace(":", "")[:6], "AM" if "AM" in hour else "PM"),
                "title": "تسجيل البث %s — %s" % (hour, date),
                "date": date, "hour": hour, "size_mb": round(size / 1048576, 2),
                "url": url, "type": "أرشيف البث", "duration_sec": 3600, "section": "radio",
            })
            added += 1
    if added:
        def secs(h):
            pp = h.split(":")
            hh = int(pp[0]) % 12; mm = int(pp[1]); ss = int(pp[2][:2])
            if h.strip().split()[-1].upper() == "PM":
                hh += 12
            return hh * 3600 + mm * 60 + ss
        d["items"].sort(key=lambda it: (it["date"][6:], it["date"][3:5], it["date"][:2], secs(it["hour"])), reverse=True)
        dates = []
        for it in d["items"]:
            if it["date"] not in dates:
                dates.append(it["date"])
        d["dates"] = dates
        d["version"] = now.strftime("%Y-%m-%d-%H%M") + "-h"
        write_json(path, d)
    print("أرشيف البث: اتضاف %d ساعة (إجمالي %d)" % (added, len(d["items"])))



# ---------------------------------------------------------------- mirror


def stage_mirror(args):
    """نسخ تسجيلات الإذاعة الموجودة (اللي بتشاور على سيرفر الإذاعة) على archive.org."""
    cool = read_json(os.path.join(WORK, "cooldown.json"), {}) or {}
    if cool.get("until", 0) > time.time():
        print("cooldown حتى %s — مفيش رفع في الدورة دي" % time.strftime("%H:%M", time.localtime(cool["until"])))
        return
    plan = read_json(os.path.join(WORK, "mirror_plan.json")) or []
    done = read_json(os.path.join(WORK, "mirrored.json"), {}) or {}
    todo = [x for x in plan if x["ref"] not in done]
    print("للمرايا: %d من %d" % (len(todo), len(plan)))
    n = 0
    for it in todo[: args.limit]:
        ref = it["ref"]
        ident = "quraa-radio-quran-" + _slugify_ar(it.get("reciter") or "quran")
        mp3 = os.path.join(WORK, "audio", "m_" + ref + ".mp3")
        os.makedirs(os.path.dirname(mp3), exist_ok=True)
        try:
            download(ref, mp3, it.get("duration_sec") or 0)
            ia_put(ident, mp3, {"title": item_title_for("quran", {"reciter": it.get("reciter")}), "identifier": ident})
            url = "https://archive.org/download/%s/%s" % (ident, urllib.parse.quote(os.path.basename(mp3)))
            if not verify(url):
                raise RuntimeError("الملف مرفوع بس مش بيتحمّل")
            done[ref] = {"identifier": ident, "url": url, "page": it.get("slug"), "id": it.get("id")}
            write_json(os.path.join(WORK, "mirrored.json"), done)
            n += 1
            print("  ok %s" % ref)
        except Exception as e:  # noqa: BLE001
            msg = str(e)
            print("  fail %s: %s" % (ref, msg))
            if "503" in msg or "Slow Down" in msg:
                write_json(os.path.join(WORK, "cooldown.json"), {"until": time.time() + 20 * 60})
                break
        finally:
            if os.path.exists(mp3):
                os.remove(mp3)
    print("اتنسخ %d" % n)


# ---------------------------------------------------------------- build


def stage_purge(args):
    """مسح أي مصحف كامل دخل قسم الإذاعة بالغلط.

    قاعدة القسم: تسجيلات بث حقيقية بس (صلوات، جمعة، أمسيات، مقاطع مجودة). أي
    مقطع عنوانه مصحف كامل (مرتل/مجرد/معلم/مقسوم أثمان) بيتشال من هنا، ومكانه
    قسم المصاحف. الملفات الصوتية على archive.org مابتتمسحش — بنشيل السجل من
    الداتا بس، فالصوت موجود لو احتجناه في قسم المصاحف.
    """
    base = os.path.join(DATA, "radio")
    idx_path = os.path.join(base, "index.json")
    idx = read_json(idx_path) or {"groups": [], "reciters": []}
    total_out = 0
    for slug in sorted(os.listdir(base)):
        folder = os.path.join(base, slug)
        if not os.path.isdir(folder):
            continue
        pages = sorted([p for p in os.listdir(folder) if re.match(r"page-\d+\.json$", p)],
                       key=lambda p: int(p.split("-")[1].split(".")[0]))
        items = []
        for p in pages:
            items += (read_json(os.path.join(folder, p)) or {}).get("items", [])
        keep = [it for it in items if not is_full_mushaf(it)]
        if len(keep) == len(items):
            continue
        print("  %s: %d → %d" % (slug, len(items), len(keep)))
        total_out += len(items) - len(keep)
        if args.dry_run:
            continue
        for p in pages:
            os.remove(os.path.join(folder, p))
        for i in range(0, len(keep), 300):
            n = i // 300 + 1
            write_json(os.path.join(folder, "page-%d.json" % n),
                       {"total": len(keep), "page": n, "items": keep[i:i + 300]})
    if args.dry_run:
        print("dry-run: هيتشال %d مقطع" % total_out)
        return
    if not total_out:
        print("مفيش مصاحف كاملة في الإذاعة — نضيف")
        return
    # العدادات بتتظبط من الواقع: عدد مقاطع كل قارئ، وإجمالي جروب القرآن
    for rec in idx.get("reciters", []):
        n = 0
        for p in glob.glob(os.path.join(base, rec["slug"], "page-*.json")):
            n += len((read_json(p) or {}).get("items", []))
        rec["count"] = n
    idx["reciters"] = [r for r in idx.get("reciters", []) if r["count"]]
    idx["count"] = sum(r["count"] for r in idx["reciters"])
    for g in idx.get("groups", []):
        if g.get("id") == "quran":
            g["count"] = idx["count"]
    idx["version"] = time.strftime("%Y-%m-%d") + "-p"
    write_json(idx_path, idx)
    print("اتشال %d مقطع — الإذاعة بقت %d تسجيل / %d قارئ"
          % (total_out, idx["count"], len(idx["reciters"])))


def stage_build(args):
    """بناء ملفات الداتا من المقاطع اللي اترفعت خلاص (نسخ archive.org)."""
    plan = read_json(os.path.join(WORK, "plan.json")) or {}
    copied = read_json(os.path.join(WORK, "copied.json")) or {}
    idx_path = os.path.join(DATA, "radio", "index.json")
    idx = read_json(idx_path) or {"groups": [], "reciters": []}
    by_name = {person_key(r["name"]): r for r in idx.get("reciters", [])}

    added = 0
    pages = {}
    for it in plan.get("quran", []):
        c = copied.get(it["ref"])
        if not c:
            continue
        name = it["reciter"]
        key = person_key(name)
        rec = by_name.get(key)
        if not rec:
            rec = {"slug": slug_for(name), "name": name, "count": 0, "gen": "القرآن الكريم"}
            idx.setdefault("reciters", []).append(rec)
            by_name[key] = rec
        slug = rec["slug"]
        page = pages.setdefault(slug, read_json(os.path.join(DATA, "radio", slug, "page-1.json")) or {"total": 0, "page": 1, "items": []})
        item = {
            "id": "off_" + it["api_id"],
            "title": name + " — " + it["title"],
            "reciter": name,
            "type": "تسجيل إذاعي",
            "narration": it["narration"],
            "duration_sec": it["duration_sec"],
            "size_bytes": 0,
            "quality": "",
            "url": c["url"],
            "ref": it["ref"],
            "src": "misrquran",
            "section": "radio",
            "surah": it["surah"] or "",
        }
        # قاعدة القسم: ممنوع مصحف كامل في الإذاعة — مكانه قسم المصاحف
        if is_full_mushaf(item):
            print("  ✗ %s: مصحف كامل — مش بتاع الإذاعة" % it["ref"])
            continue
        page["items"].append(item)
        page["total"] = len(page["items"])
        rec["count"] = page["total"]
        added += 1

    for slug, page in pages.items():
        write_json(os.path.join(DATA, "radio", slug, "page-1.json"), page)

    if added:
        idx["version"] = time.strftime("%Y-%m-%d") + "-r"
        write_json(idx_path, idx)
    print("اتضاف %d تسجيل قرآن" % added)

    # ---- ابتهالات الإذاعة: مبتهل -> ابتهالاته باسم الابتهال ----
    IBT = re.compile(r"ابتهال|تسابيح|أمسيات|امسيات")
    mub = {}
    for it in plan.get("episodes", []):
        c = copied.get(it["ref"])
        if not c or not IBT.search(it.get("program") or ""):
            continue
        name = (it.get("host") or "").strip()
        if not name or "مقرؤة" in name or "مادة" in name:
            name = (it.get("guest") or "").strip()
        name = re.sub(r"^(المبتهل|الشيخ|القارئ)\s*/?\s*", "", name).strip()
        if not name or "مقرؤة" in name:
            continue
        slug = slug_for(name, "ibt-")
        rec = mub.setdefault(slug, {"slug": slug, "name": name, "items": []})
        rec["items"].append({
            "id": "ep_" + it["api_id"],
            "title": it["title"],
            "reciter": name,
            "type": "ابتهال إذاعي",
            "place": "إذاعة القرآن الكريم",
            "duration_sec": it["duration_sec"],
            "size_bytes": 0,
            "url": c["url"],
            "section": "radio",
            "group": "ibtihalat",
        })
    if mub:
        out = {"version": time.strftime("%Y-%m-%d") + "-i", "count": 0, "mubtahilin": []}
        for slug, rec in mub.items():
            items = rec["items"]
            write_json(os.path.join(DATA, "radio", "ibtihal", slug, "page-1.json"),
                       {"total": len(items), "page": 1, "items": items})
            out["mubtahilin"].append({"slug": slug, "name": rec["name"], "count": len(items)})
            out["count"] += len(items)
        out["mubtahilin"].sort(key=lambda x: -x["count"])
        write_json(os.path.join(DATA, "radio", "ibtihal.json"), out)
        print("ابتهالات الإذاعة: %d مبتهل، %d ابتهال" % (len(out["mubtahilin"]), out["count"]))


def main():
    ap = argparse.ArgumentParser(description="مكتبة الإذاعة: سحب، تخطيط، نسخ على archive.org، بناء الداتا")
    ap.add_argument("stage", choices=["fetch", "plan", "copy", "build", "purge", "hours", "mirror"])
    ap.add_argument("--limit", type=int, default=5, help="أقصى عدد مقاطع في دورة النسخ الواحدة")
    ap.add_argument("--days", type=int, default=2, help="عدد أيام أرشيف البث اللي نفحصها")
    ap.add_argument("--dry-run", action="store_true", help="للـpurge: اعرض اللي هيتشال من غير ما تكتب")
    args = ap.parse_args()
    {"fetch": stage_fetch, "plan": stage_plan, "copy": stage_copy, "build": stage_build, "purge": stage_purge,
     "hours": stage_hours, "mirror": stage_mirror}[args.stage](args)


if __name__ == "__main__":
    main()
