#!/usr/bin/env python3
"""Báo cáo Sẵn sàng tập đã lưu (scores.kind = 'readiness') trên kinetiq_e3_real. CHỈ ĐỌC.

Dùng: READINESS_PSQL_URL=<url-DB> readiness-report.py [algo_version]
URL do lớp gọi truyền qua biến môi trường (không in ra). Đối chiếu với backtest ở training-backtest-output.txt:
trung vị 67,2, P25-P75 52,9-77,8, Spearman với Hồi phục 0,793 và với Body Battery 0,772.
"""
import csv, io, json, os, statistics as st, subprocess, sys
from datetime import date

URL = os.environ['READINESS_PSQL_URL']
ALGO = sys.argv[1] if len(sys.argv) > 1 else '1.5.0'
BACKTEST_END = date(2026, 12, 11)  # 84 ngày của backtest: 19/09 -> 11/12
FIRST_WITH_LOAD = date(2026, 10, 17)  # ngày đầu có chuỗi tải trước D đủ 28 ngày (chuỗi bắt đầu 19/09)


def q(sql):
    out = subprocess.run(['psql', URL, '-v', 'ON_ERROR_STOP=1', '-c', f'\\copy ({sql}) to stdout with csv header'],
                         check=True, capture_output=True, text=True).stdout
    return list(csv.DictReader(io.StringIO(out)))


def ranks(v):
    order = sorted(range(len(v)), key=lambda i: v[i])
    r = [0.0] * len(v)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]:
            j += 1
        for k in range(i, j + 1):
            r[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return r


def spearman(a, b):
    ra, rb = ranks(a), ranks(b)
    ma, mb = st.mean(ra), st.mean(rb)
    num = sum((x - ma) * (y - mb) for x, y in zip(ra, rb))
    den = (sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb)) ** 0.5
    return num / den


rd = q(f"select score_date, value, confidence, components from scores where kind='readiness' and algo_version='{ALGO}' order by score_date")
rec = {r['score_date']: float(r['value']) for r in q(f"select score_date, value from scores where kind='recovery' and algo_version='{ALGO}' and value is not null")}
bb = {r['metric_date']: float(r['body_battery_max']) for r in q('select metric_date, body_battery_max from daily_metrics where body_battery_max is not null')}
days = {r['score_date']: {'v': float(r['value']), 'conf': r['confidence'], 'c': json.loads(r['components'])} for r in rd}
all_scored = sorted(q(f"select score_date from scores where kind='recovery' and algo_version='{ALGO}' and value is not null"), key=lambda r: r['score_date'])

NAMES = {'recovery': 'Hồi phục', 'sleep_score': 'Sleep Score', 'sleep_debt': 'Nợ ngủ', 'load': 'Tải ACWR', 'recovery_time': 'Hồi phục (giờ)', 'stress': 'Căng thẳng hôm qua'}
BAND = lambda v: 'Rất sẵn sàng (>= 80)' if round(v) >= 80 else 'Sẵn sàng (60-79)' if round(v) >= 60 else 'Vừa phải (40-59)' if round(v) >= 40 else 'Nên nhẹ tay (< 40)'


def summary(title, keys):
    vals = [days[k]['v'] for k in keys]
    qs = st.quantiles(vals, n=4)
    print(f'\n## {title}\n')
    print(f'Số ngày có điểm: {len(vals)}. Trung vị {st.median(vals):.1f}, P25 {qs[0]:.1f}, P75 {qs[2]:.1f}, nhỏ nhất {min(vals):.1f}, lớn nhất {max(vals):.1f}')
    bl = [BAND(v) for v in vals]
    print('Phân bố dải: ' + ', '.join(f'{b} {bl.count(b)} ({100 * bl.count(b) / len(bl):.0f}%)' for b in ['Rất sẵn sàng (>= 80)', 'Sẵn sàng (60-79)', 'Vừa phải (40-59)', 'Nên nhẹ tay (< 40)']))
    r_keys = [k for k in keys if k in rec]
    b_keys = [k for k in keys if k in bb]
    rb_keys = [k for k in b_keys if k in rec]
    print(f'Spearman Sẵn sàng ↔ Hồi phục: {spearman([days[k]["v"] for k in r_keys], [rec[k] for k in r_keys]):.3f} (n={len(r_keys)})')
    print(f'Spearman Sẵn sàng ↔ Body Battery cao nhất: {spearman([days[k]["v"] for k in b_keys], [bb[k] for k in b_keys]):.3f} (n={len(b_keys)})')
    print(f'Spearman Hồi phục ↔ Body Battery cao nhất (cùng các ngày): {spearman([rec[k] for k in rb_keys], [bb[k] for k in rb_keys]):.3f} (n={len(rb_keys)})')
    full = sum(len(days[k]['c']['parts']) == 6 for k in keys)
    pos = sum(days[k]['c']['recoveryHours'] > 0 for k in keys)
    print(f'Đủ cả 6 thành phần: {full}/{len(keys)}. Ngày còn giờ hồi phục > 0: {pos}/{len(keys)}')
    miss = {}
    for k in keys:
        for m in days[k]['c']['missing']:
            miss[m] = miss.get(m, 0) + 1
    print('Thành phần thiếu (số ngày): ' + (', '.join(f'{NAMES[m]} {n}' for m, n in sorted(miss.items())) or 'không'))
    conf = {}
    for k in keys:
        conf[days[k]['conf']] = conf.get(days[k]['conf'], 0) + 1
    print('Độ tin cậy: ' + ', '.join(f'{c} {n}' for c, n in sorted(conf.items())))


print(f'Sẵn sàng tập từng ngày, kinetiq_e3_real, algo_version {ALGO}.')
print(f'Ngày có điểm Hồi phục: {len(all_scored)}; ngày có điểm Sẵn sàng tập: {len(days)}.')
keys_all = sorted(days)
summary('Toàn bộ ngày có điểm', keys_all)
keys_bt = [k for k in keys_all if date.fromisoformat(k) <= BACKTEST_END]
summary('Các ngày trong khoảng của backtest (19/09 - 11/12/2026)', keys_bt)
keys_ld = [k for k in keys_bt if date.fromisoformat(k) >= FIRST_WITH_LOAD]
summary('Các ngày trong khoảng của backtest có thành phần tải (từ 17/10/2026, chuỗi tải trước D >= 28 ngày)', keys_ld)

print('\n## Mười ngày lệch nhiều nhất giữa Sẵn sàng tập và Hồi phục (Sẵn sàng − Hồi phục)\n')
diffs = sorted(((days[k]['v'] - rec[k], k) for k in keys_all if k in rec), key=lambda t: -abs(t[0]))
for dv, k in diffs[:10]:
    c = days[k]['c']
    parts = {p['key']: p for p in c['parts']}
    print(f'{k}: Hồi phục {rec[k]:.1f}, Sẵn sàng {days[k]["v"]:.1f} (lệch {dv:+.1f}). ' +
          '; '.join(f'{NAMES[p["key"]]} {p["score"]:.0f} (góp {p["contribution"]:.1f})' for p in c['parts']) +
          f'. Giờ hồi phục {c["recoveryHours"]:.1f}' + (f'; thiếu: {", ".join(NAMES[m] for m in c["missing"])}' if c['missing'] else ''))

print('\n## Từng ngày\n')
print('| Ngày | Hồi phục | Sẵn sàng | Dải | Body Battery | ACWR hôm trước | Giờ hồi phục | Thành phần thiếu | Điểm từng thành phần (R / Sleep / Nợ / Tải / Giờ HP / Stress) |')
print('|---|---|---|---|---|---|---|---|---|')
for k in keys_all:
    c = days[k]['c']
    parts = {p['key']: p for p in c['parts']}
    cell = lambda key: f'{parts[key]["score"]:.0f}' if key in parts else '-'
    acwr = f'{parts["load"]["value"]:.2f}' if 'load' in parts else '-'
    print(f'| {k} | {rec[k]:.0f} | {days[k]["v"]:.1f} | {BAND(days[k]["v"])} | {bb.get(k, float("nan")):.0f} | {acwr} | {c["recoveryHours"]:.1f} | {", ".join(NAMES[m] for m in c["missing"]) or "-"} | '
          + ' / '.join(cell(x) for x in ['recovery', 'sleep_score', 'sleep_debt', 'load', 'recovery_time', 'stress']) + ' |')
