#!/usr/bin/env python3
"""So avg Kinetiq đã lưu (scores.kind='stress', 1.3.0) với phương án A0 của stress-backtest.py và với Garmin.

Dùng: stress-stored-vs-backtest.py <thư-mục-csv-từ-extract.sh>
Cần thêm `stored_stress.csv` trong thư mục đó (chỉ đọc):
  docker exec kinetiq-postgres psql -U postgres -d kinetiq_e3_real -c "\\copy (select score_date, value,
    components->>'sleepAvg' sleep_avg, components->>'max' mx, components->>'coverage' cov,
    components->'durationSec' dur, confidence, components->'flags' flags from scores
    where kind='stress' and algo_version='1.3.0' order by score_date) to stdout with csv header" > <thư-mục>/stored_stress.csv
Chỉ đọc, không ghi database.
"""
import csv, json, sys, importlib.util, os, statistics as st
from datetime import date

CSV = sys.argv[1]
sys.argv = ["stress-backtest.py", CSV]
spec = importlib.util.spec_from_file_location(
    "bt", os.path.join(os.path.dirname(os.path.abspath(__file__)), "stress-backtest.py"))
bt = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bt)

A0 = dict(x0=.04, x1=.26, thr=.30, smooth=5)
res, rows = bt.evaluate(A0)
stored = {}
for r in csv.DictReader(open(f"{CSV}/stored_stress.csv")):
    if r["value"] != "":
        stored[date.fromisoformat(r["score_date"])] = dict(avg=float(r["value"]), dur=json.loads(r["dur"]), cov=float(r["cov"]))

print(f"Ngày dùng được của backtest A0: n={res['n']} (Spearman thức {res['rho_awake']:.3f}, 24g {res['rho_24']:.3f})")
ds, a0, st_, g, miss = [], [], [], [], 0
band_mismatch = 0
for d, a, _ in rows:
    if d not in stored:
        miss += 1
        continue
    ds.append(d)
    k0 = a["ssum"] / a["nscored"]
    a0.append(k0)
    st_.append(stored[d]["avg"])
    g.append(bt.garmin[d]["avg_level"])
    for band in ("rest", "low", "medium", "high", "activity"):
        if stored[d]["dur"][band] != a["cnt"][band] * 120:
            band_mismatch += 1
print(f"Ngày của backtest có avg đã lưu: {len(ds)}/{len(rows)} (thiếu {miss})")
diffs = [abs(x - y) for x, y in zip(a0, st_)]
print(f"Chênh |avg lưu - avg A0|: lớn nhất {max(diffs):.6f}, trung bình {st.mean(diffs):.6f}")
print(f"Số ô (ngày x dải) lệch thời gian dải: {band_mismatch}")
print(f"Spearman avg A0 vs Garmin (thức): {bt.spearman(a0, g):.4f}")
print(f"Spearman avg ĐÃ LƯU vs Garmin (thức): {bt.spearman(st_, g):.4f}")
print(f"Garmin avg trung bình {st.mean(g):.1f}; Kinetiq lưu trung bình {st.mean(st_):.1f}; MAE {st.mean(abs(x-y) for x,y in zip(st_,g)):.1f}")
# dải cao: tỷ lệ thời gian trên cửa sổ 24 giờ như backtest (Garmin tính cả ngày lịch) không áp dụng cho dải thức;
# chỉ so tỷ lệ dải cao theo ngày sinh lý với Garmin cùng ngày.
hi_k = [stored[d]["dur"]["high"] / 86400 * 100 for d in ds]
hi_g = [bt.garmin[d]["high_ms"] / 86400000 * 100 for d in ds]
print(f"Dải cao: Kinetiq (cửa sổ thức) {st.mean(hi_k):.1f}% ngày, Garmin {st.mean(hi_g):.1f}% ngày; chênh có dấu {st.mean(x-y for x,y in zip(hi_k,hi_g)):+.1f}, tuyệt đối {st.mean(abs(x-y) for x,y in zip(hi_k,hi_g)):.1f} điểm %")

for d,a,x in zip(ds,a0,st_):
    if abs(a-x)>1e-6: print("lệch", d, round(a,4), round(x,4))
for d, a, _ in rows:
    if d in stored:
        for band in ("rest","low","medium","high","activity"):
            if stored[d]["dur"][band] != a["cnt"][band]*120: print("dải lệch", d, band, stored[d]["dur"][band]//120, a["cnt"][band])

drop = date(2026, 12, 11)
keep = [i for i, d in enumerate(ds) if d != drop]
a71 = [a0[i] for i in keep]; s71 = [st_[i] for i in keep]; g71 = [g[i] for i in keep]
print(f"Bỏ 11/12 (chưa đủ dữ liệu lúc backtest): n={len(keep)}; Spearman A0 {bt.spearman(a71, g71):.4f}; Spearman ĐÃ LƯU {bt.spearman(s71, g71):.4f}")
hk = [stored[ds[i]]["dur"]["high"] / 86400 * 100 for i in keep]
hg = [bt.garmin[ds[i]]["high_ms"] / 86400000 * 100 for i in keep]
print(f"n=71 dải cao: Kinetiq {st.mean(hk):.1f}% Garmin {st.mean(hg):.1f}% chênh {st.mean(x-y for x,y in zip(hk,hg)):+.1f} tuyệt đối {st.mean(abs(x-y) for x,y in zip(hk,hg)):.1f}")
