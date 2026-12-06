# -*- coding: utf-8 -*-
"""
Thần Số Học - Cỗ Máy Kiếm Tiền: máy chủ nhỏ chạy trên máy của bạn.
- Lấy kết quả Vietlott (Power 6/55, Mega 6/45) và Xổ số miền Nam từ 2 nguồn công khai độc lập.
- Đối chiếu từng kỳ giữa 2 nguồn. Chỉ giữ những kỳ 2 nguồn trùng khớp hoàn toàn.
- Nếu có kỳ lệch nhau, hoặc không đủ 100 kỳ đã xác thực, trạng thái là ❌ và app sẽ dừng phân tích.
Chỉ dùng thư viện chuẩn của Python 3 (không cần cài thêm gì).
"""
import concurrent.futures as cf
import datetime as dt
import html
import json
import os
import re
import sys
import threading
import unicodedata
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

BASE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE, "data")
os.makedirs(DATA_DIR, exist_ok=True)
PORT = int(os.environ.get("CMKT_PORT", "8655"))
MIN_KY = 100
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")

SOURCES = {
    "p655": [
        {"name": "Kho dữ liệu vietvudanh/vietlott-data (thu thập từ vietlott.vn)",
         "url": "https://raw.githubusercontent.com/vietvudanh/vietlott-data/master/data/power655.jsonl"},
        {"name": "ketquadientoan.com",
         "url": "https://www.ketquadientoan.com/tat-ca-ky-xo-so-power-655.html"},
    ],
    "m645": [
        {"name": "Kho dữ liệu vietvudanh/vietlott-data (thu thập từ vietlott.vn)",
         "url": "https://raw.githubusercontent.com/vietvudanh/vietlott-data/master/data/power645.jsonl"},
        {"name": "ketquadientoan.com",
         "url": "https://www.ketquadientoan.com/tat-ca-ky-xo-so-mega-6-45.html"},
    ],
    "xsmn": [
        {"name": "minhngoc.net.vn", "url": "https://www.minhngoc.net.vn/ket-qua-xo-so/mien-nam/{dd}-{mm}-{yyyy}.html"},
        {"name": "xskt.com.vn", "url": "https://xskt.com.vn/xsmn/200-ngay"},
    ],
}

LOCK = threading.Lock()
PROGRESS = {"running": False, "msg": "", "log": []}


def log(msg):
    stamp = dt.datetime.now().strftime("%H:%M:%S")
    PROGRESS["msg"] = msg
    PROGRESS["log"].append(f"[{stamp}] {msg}")
    PROGRESS["log"] = PROGRESS["log"][-200:]
    print(f"[{stamp}] {msg}", flush=True)


def now_iso():
    return dt.datetime.now().astimezone().isoformat(timespec="seconds")


def get(url, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "vi,en;q=0.8"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
    return raw.decode("utf-8", errors="replace")


def load_json(name, default):
    p = os.path.join(DATA_DIR, name)
    if os.path.exists(p):
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    return default


def save_json(name, obj):
    p = os.path.join(DATA_DIR, name)
    tmp = p + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, p)


# ---------------------------------------------------------------- Vietlott
def vl_source1(game):
    """Cùng một kho dữ liệu, thử lần lượt các đường tải (một số nhà mạng chặn raw.githubusercontent.com)."""
    fname = SOURCES[game][0]["url"].rsplit("/", 1)[-1]
    mirrors = [
        SOURCES[game][0]["url"],
        f"https://cdn.jsdelivr.net/gh/vietvudanh/vietlott-data@master/data/{fname}",
        f"https://api.github.com/repos/vietvudanh/vietlott-data/contents/data/{fname}",
    ]
    txt, errs = None, []
    for u in mirrors:
        try:
            if "api.github.com" in u:
                req = urllib.request.Request(u, headers={"User-Agent": UA, "Accept": "application/vnd.github.raw"})
                with urllib.request.urlopen(req, timeout=30) as r:
                    txt = r.read().decode("utf-8", errors="replace")
            else:
                txt = get(u)
            if txt and txt.lstrip().startswith("{"):
                if u != mirrors[0]:
                    log(f"Nguồn 1: dùng đường tải dự phòng {u}")
                break
            txt = None
        except Exception as e:  # noqa
            errs.append(f"{u}: {e}")
    if txt is None:
        raise RuntimeError("không tải được nguồn 1 – " + " | ".join(errs))
    out = {}
    for line in txt.splitlines():
        line = line.strip()
        if not line:
            continue
        r = json.loads(line)
        res = r["result"]
        main = sorted(res[:6])
        bonus = res[6] if game == "p655" and len(res) > 6 else None
        out[r["date"]] = {"id": int(r["id"]), "nums": main, "bonus": bonus}
    return out


ROW_RE = re.compile(r"<tr[^>]*>(.*?)</tr>", re.S | re.I)
TD_RE = re.compile(r"<td[^>]*>(.*?)</td>", re.S | re.I)
BALL_RE = re.compile(r'<span class="home-mini-whiteball[^"]*">\s*(\d+)\s*</span>', re.I)


def vl_source2(game):
    today = dt.date.today()
    start = today - dt.timedelta(days=500)
    url = SOURCES[game][1]["url"] + f"?datef={start:%d-%m-%Y}&datet={today:%d-%m-%Y}"
    txt = get(url)
    out = {}
    for row in ROW_RE.findall(txt):
        tds = TD_RE.findall(row)
        if len(tds) < 2:
            continue
        m = re.search(r"(\d\d)/(\d\d)/(\d{4})", tds[0])
        if not m:
            continue
        balls = [int(x) for x in BALL_RE.findall(tds[1])]
        if len(balls) < 6:
            continue
        date = f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
        out[date] = {"nums": sorted(balls[:6]), "bonus": balls[6] if game == "p655" and len(balls) > 6 else None}
    return out


def update_vietlott(game):
    label = {"p655": "Power 6/55", "m645": "Mega 6/45"}[game]
    log(f"{label}: tải nguồn 1…")
    s1 = vl_source1(game)
    t1 = now_iso()
    log(f"{label}: nguồn 1 có {len(s1)} kỳ. Tải nguồn 2…")
    s2 = vl_source2(game)
    t2 = now_iso()
    log(f"{label}: nguồn 2 có {len(s2)} kỳ. Đang đối chiếu…")
    common = sorted(set(s1) & set(s2))
    mism, draws = [], []
    for d in common:
        a, b = s1[d], s2[d]
        if a["nums"] != b["nums"] or (game == "p655" and a["bonus"] != b["bonus"]):
            mism.append({"date": d, "nguon1": a["nums"] + ([a["bonus"]] if a["bonus"] else []),
                         "nguon2": b["nums"] + ([b["bonus"]] if b["bonus"] else [])})
        else:
            draws.append([a["id"], d] + a["nums"] + ([a["bonus"]] if game == "p655" else []))
    only1 = [d for d in s1 if d not in s2 and d >= (min(s2) if s2 else "9")]
    only2 = [d for d in s2 if d not in s1]
    status = "ok"
    note = f"{len(draws)} kỳ trùng khớp giữa 2 nguồn."
    if mism:
        status = "fail"
        note = f"Phát hiện {len(mism)} kỳ KHÔNG khớp giữa 2 nguồn. Dừng phân tích."
    elif len(draws) < MIN_KY:
        status = "insufficient"
        note = f"Chỉ có {len(draws)} kỳ được xác thực (< {MIN_KY}). Dừng phân tích."
    if only2:
        note += f" Có {len(only2)} kỳ mới chỉ có ở nguồn 2 ({', '.join(sorted(only2)[-3:])}) nên chưa dùng."
    if only1:
        note += f" Có {len(only1)} kỳ chỉ có ở nguồn 1 nên chưa dùng."
    res = {
        "game": game, "draws": draws, "status": status, "note": note, "mismatches": mism,
        "sources": [
            {"name": SOURCES[game][0]["name"], "url": SOURCES[game][0]["url"], "count": len(s1), "fetchedAt": t1},
            {"name": SOURCES[game][1]["name"], "url": SOURCES[game][1]["url"], "count": len(s2), "fetchedAt": t2},
        ],
        "verifiedAt": now_iso(),
    }
    save_json(f"{game}.json", res)
    log(f"{label}: {note}")
    return res


# ---------------------------------------------------------------- Xổ số miền Nam
GIAI = ["g8", "g7", "g6", "g5", "g4", "g3", "g2", "g1", "db"]
GIAI_COUNT = {"g8": 1, "g7": 1, "g6": 3, "g5": 1, "g4": 7, "g3": 2, "g2": 1, "g1": 1, "db": 1}
GIAI_DIGITS = {"g8": 2, "g7": 3, "g6": 4, "g5": 4, "g4": 5, "g3": 5, "g2": 5, "g1": 5, "db": 6}


def strip_tags(s):
    return html.unescape(re.sub(r"<[^>]+>", " ", s)).strip()


def norm_name(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").replace("đ", "d").replace("Đ", "D").lower()
    s = re.sub(r"[^a-z]", "", s)
    alias = {"tphcm": "hcm", "hochiminh": "hcm", "tphochiminh": "hcm", "thanhphohochiminh": "hcm",
             "dalat": "lamdong", "lamdongdalat": "lamdong"}
    return alias.get(s, s)


def parse_minhngoc(txt):
    i = txt.find('class="bkqmiennam"')
    if i < 0:
        return []
    j = txt.find('class="bkqmiennam"', i + 10)
    block = txt[i:j if j > 0 else len(txt)]
    provinces = []
    for t in re.findall(r'<table[^>]*class="rightcl"[^>]*>(.*?)</table>', block, re.S):
        nm = re.search(r'<td class="tinh">(.*?)</td>', t, re.S)
        if not nm:
            continue
        p = {"name": strip_tags(nm.group(1)), "prizes": {}}
        for g in GIAI:
            cls = "giaidb" if g == "db" else "giai" + g[1:]
            c = re.search(rf'<td class="{cls}">(.*?)</td>', t, re.S)
            p["prizes"][g] = re.findall(r"\d+", strip_tags(c.group(1))) if c else []
        provinces.append(p)
    return provinces


def parse_xskt_table(t):
    rows = ROW_RE.findall(t)
    if not rows:
        return None, []
    head = re.findall(r"<th[^>]*>(.*?)</th>", rows[0], re.S)
    m = re.search(r"(\d\d)/(\d\d)", strip_tags(head[0]))
    if not m:
        return None, []
    names = [strip_tags(h) for h in head[1:]]
    provinces = [{"name": n, "prizes": {}} for n in names]
    lab = {"G.8": "g8", "G.7": "g7", "G.6": "g6", "G.5": "g5", "G.4": "g4", "G.3": "g3", "G.2": "g2",
           "G.1": "g1", "ĐB": "db"}
    for r in rows[1:]:
        cells = TD_RE.findall(r)
        if not cells:
            continue
        g = lab.get(strip_tags(cells[0]))
        if not g:
            continue
        for i, c in enumerate(cells[1:1 + len(provinces)]):
            provinces[i]["prizes"][g] = re.findall(r"\d+", strip_tags(c))
    return (int(m.group(1)), int(m.group(2))), provinces


def parse_xskt_many(txt, today):
    """Trang xskt.com.vn/xsmn/200-ngay: nhiều bảng, tiêu đề dạng 'Thứ 7 05/12' (không có năm)."""
    out = {}
    for t in re.findall(r'<table class="tbl-xsmn[^"]*"[^>]*>(.*?)</table>', txt, re.S):
        dm, provs = parse_xskt_table(t)
        if not dm:
            continue
        d, m = dm
        y = today.year
        try:
            day = dt.date(y, m, d)
            if day > today + dt.timedelta(days=1):
                day = dt.date(y - 1, m, d)
        except ValueError:
            continue
        out[day.isoformat()] = provs
    return out


def valid_province(p):
    for g in GIAI:
        v = p["prizes"].get(g, [])
        if len(v) != GIAI_COUNT[g] or any(len(x) != GIAI_DIGITS[g] for x in v):
            return False
    return True


def fetch_minhngoc_day(date_iso):
    day = dt.date.fromisoformat(date_iso)
    url = SOURCES["xsmn"][0]["url"].format(dd=f"{day:%d}", mm=f"{day:%m}", yyyy=day.year)
    try:
        txt = get(url)
    except Exception as e:  # noqa
        return date_iso, None, f"nguồn 1: {e}"
    m = re.search(r'<td class="ngay">(.*?)</td>', txt, re.S)
    if not m or f"{day:%d/%m/%Y}" not in strip_tags(m.group(1)):
        return date_iso, None, "nguồn 1: chưa có kết quả ngày này"
    return date_iso, parse_minhngoc(txt), None


def compare_day(date, a, b):
    """Trả về (provinces_khop, danh_sach_loi)."""
    if not a or not b:
        return None, ["thiếu dữ liệu ở " + ("nguồn 1" if not a else "nguồn 2")]
    ma = {norm_name(p["name"]): p for p in a}
    mb = {norm_name(p["name"]): p for p in b}
    problems, ok = [], []
    if set(ma) != set(mb):
        problems.append(f"danh sách đài khác nhau: {sorted(p['name'] for p in a)} / {sorted(p['name'] for p in b)}")
    for k in ma:
        if k not in mb:
            continue
        pa, pb = ma[k], mb[k]
        if not valid_province(pa) or not valid_province(pb):
            problems.append(f"{pa['name']}: thiếu giải")
            continue
        if pa["prizes"] != pb["prizes"]:
            diff = [g for g in GIAI if pa["prizes"][g] != pb["prizes"][g]]
            problems.append(f"{pa['name']}: lệch ở {', '.join(diff)}")
            continue
        ok.append({"name": pa["name"], "prizes": pa["prizes"]})
    return ok, problems


def update_xsmn():
    store = load_json("xsmn.json", {"days": {}})
    known = store.get("days", {})
    today = dt.date.today()
    log("Miền Nam: tải nguồn 2 (xskt.com.vn, 200 ngày gần nhất)…")
    s2 = parse_xskt_many(get(SOURCES["xsmn"][1]["url"]), today)
    t2 = now_iso()
    if not s2:
        raise RuntimeError("không đọc được dữ liệu nguồn 2")
    dates = sorted(s2)[-120:]
    todo = [d for d in dates if d not in known]
    log(f"Miền Nam: nguồn 2 có {len(s2)} ngày. Tải nguồn 1 (minhngoc.net.vn) cho {len(todo)} ngày chưa xác thực…")
    t1 = now_iso()
    failures, done = [], 0
    with cf.ThreadPoolExecutor(max_workers=6) as ex:
        for date, a, err in ex.map(fetch_minhngoc_day, todo):
            done += 1
            if done % 10 == 0:
                log(f"Miền Nam: nguồn 1 đã tải {done}/{len(todo)} ngày…")
            if err:
                failures.append({"date": date, "problems": [err], "missing": True})
                continue
            ok, problems = compare_day(date, a, s2[date])
            if problems:
                failures.append({"date": date, "problems": problems})
            elif ok:
                known[date] = ok
    # Kiểm tra lại các ngày đã lưu nằm trong cửa sổ của nguồn 2 (phát hiện nếu nguồn sửa dữ liệu)
    for d in dates:
        if d in known and d not in todo:
            ok, problems = compare_day(d, known[d], s2[d])
            if problems:
                failures.append({"date": d, "problems": problems})
                known.pop(d, None)
    keep = sorted(known)[-400:]
    store["days"] = {k: known[k] for k in keep}
    real_fail = [f for f in failures if not f.get("missing")]
    missing = [f for f in failures if f.get("missing")]
    n = len(store["days"])
    status, note = "ok", f"{n} ngày (kỳ) miền Nam trùng khớp hoàn toàn giữa 2 nguồn."
    if real_fail:
        status = "fail"
        note = f"Phát hiện {len(real_fail)} ngày dữ liệu 2 nguồn KHÔNG khớp. Dừng phân tích."
    elif n < MIN_KY:
        status = "insufficient"
        note = f"Chỉ có {n} ngày được xác thực (< {MIN_KY}). Dừng phân tích."
    if missing:
        note += f" {len(missing)} ngày nguồn 1 chưa có/không tải được nên chưa dùng: " + ", ".join(sorted(f['date'] for f in missing)[-5:])
    store.update({
        "status": status, "note": note, "mismatches": real_fail[:30], "verifiedAt": now_iso(),
        "sources": [
            {"name": SOURCES["xsmn"][0]["name"], "url": "https://www.minhngoc.net.vn/ket-qua-xo-so/mien-nam.html", "fetchedAt": t1},
            {"name": SOURCES["xsmn"][1]["name"], "url": SOURCES["xsmn"][1]["url"], "fetchedAt": t2},
        ],
    })
    save_json("xsmn.json", store)
    log(f"Miền Nam: {note}")
    return store


def run_update(which):
    with LOCK:
        if PROGRESS["running"]:
            return
        PROGRESS["running"] = True
    try:
        for g in which:
            try:
                if g == "xsmn":
                    update_xsmn()
                else:
                    update_vietlott(g)
            except Exception as e:  # noqa
                log(f"{g}: LỖI khi tải dữ liệu: {e}")
                old = load_json(f"{g}.json", {})
                has_old = bool(old.get("draws") or old.get("days")) and old.get("status") == "ok"
                if has_old:
                    # Giữ nguyên dữ liệu đã xác thực trước đó, chỉ ghi chú lần cập nhật lỗi
                    old["note"] = (old.get("note", "").split(" ⚠️")[0] +
                                   f" ⚠️ Lần cập nhật lúc {dt.datetime.now():%H:%M %d/%m/%Y} lỗi ({e}); đang dùng dữ liệu đã xác thực trước đó.")
                    old["lastError"] = str(e)
                else:
                    old = {"status": "fail", "note": f"Không tải được dữ liệu ({e}). Dừng phân tích.",
                           "verifiedAt": now_iso(), "mismatches": [], "sources": old.get("sources", [])}
                save_json(f"{g}.json", old)
        log("Hoàn tất cập nhật.")
    finally:
        PROGRESS["running"] = False


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=BASE, **kw)

    def log_message(self, *a):
        pass

    def _json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.startswith("/api/data"):
            return self._json({g: load_json(f"{g}.json", None) for g in ("p655", "m645", "xsmn")})
        if self.path.startswith("/api/progress"):
            return self._json(PROGRESS)
        if self.path.startswith("/api/update"):
            m = re.search(r"games=([a-z0-9,]+)", self.path)
            which = m.group(1).split(",") if m else ["p655", "m645", "xsmn"]
            which = [w for w in which if w in ("p655", "m645", "xsmn")]
            threading.Thread(target=run_update, args=(which,), daemon=True).start()
            return self._json({"started": True})
        if self.path in ("/", ""):
            self.path = "/app.html"
        return super().do_GET()


def main():
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    url = f"http://127.0.0.1:{PORT}/"
    print("=" * 60)
    print(" THẦN SỐ HỌC - CỖ MÁY KIẾM TIỀN đang chạy tại", url)
    print(" Đóng cửa sổ này để tắt app.")
    print("=" * 60, flush=True)
    if "--no-update" not in sys.argv:
        threading.Thread(target=run_update, args=(["p655", "m645", "xsmn"],), daemon=True).start()
    if "--no-browser" not in sys.argv:
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    if "--update-only" in sys.argv:
        run_update(["p655", "m645", "xsmn"])
    else:
        main()
