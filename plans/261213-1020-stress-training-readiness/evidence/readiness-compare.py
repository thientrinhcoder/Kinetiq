#!/usr/bin/env python3
"""Đối chiếu Sẵn sàng tập đã lưu (scoring TypeScript, algo_version 1.5.0) với backtest §20 trong training-backtest.py.

Dùng: readiness-compare.py <thư-mục-csv>
Thư mục chứa các CSV của extract.sh và stored_readiness.csv (score_date, value, components; xuất từ bảng scores,
kind = readiness). Backtest được chạy lại nguyên khối mã "Sẵn sàng tập §20" của training-backtest.py (phương án
thời gian hồi phục theo tải, trọng số A), chỉ in ra phần so sánh dưới đây. Khác biệt có chủ ý của bản cài đặt:
  - thành phần tải chỉ có khi chuỗi tải trước D dài ít nhất 28 ngày (Spec §20.8); backtest tính ACWR từ ngày đầu;
  - nền căng thẳng 28 ngày dựng từ điểm `stress` đã lưu (cùng nguồn nhịp tim) và có hệ số 1,5 cho sàn σ khi nền 7-13 ngày;
  - nợ ngủ lấy từ Giấc ngủ vừa tính; giờ dậy lấy từ giờ dậy của giấc ngủ chính.
"""
import contextlib, csv, importlib.util, io, json, os, re, statistics as st, sys, textwrap
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('tb', os.path.join(HERE, 'training-backtest.py'))
tb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tb)  # dùng sys.argv[1] làm thư mục CSV
DIR = sys.argv[1]

# Chạy lại khối "Sẵn sàng tập §20" (định nghĩa hàm, in tiêu đề) trong không gian tên của backtest, bỏ phần in.
src = open(os.path.join(HERE, 'training-backtest.py'), encoding='utf-8').read()
start = src.index("    # --- Sẵn sàng tập §20")
end = src.index("    print('### So sánh phương án")
block = textwrap.dedent(src[start:end])
with contextlib.redirect_stdout(io.StringIO()):
    exec(block, tb.__dict__)
W, mode = tb.W_A, 'load'

stored = {}
for r in csv.DictReader(open(os.path.join(DIR, 'stored_readiness.csv'), encoding='utf-8')):
    stored[date.fromisoformat(r['score_date'])] = {'v': float(r['value']), 'c': json.loads(r['components'])}

bt = {}
for d in tb.days:
    v, f = tb.readiness(d, W, mode)
    if v is not None:
        bt[d] = (v, f)

both = sorted(set(bt) & set(stored))
print(f'Ngày backtest có điểm: {len(bt)}; ngày bản lưu có điểm trong cùng khoảng: {len([d for d in stored if d <= tb.days[-1]])}; chung: {len(both)}')
only_bt = sorted(set(bt) - set(stored))
only_st = sorted(d for d in set(stored) - set(bt) if d <= tb.days[-1])
print(f'Chỉ backtest có: {[d.isoformat() for d in only_bt]}; chỉ bản lưu có: {[d.isoformat() for d in only_st]}')

FIRST_LOAD = date(2026, 10, 17)


def compare(title, keys):
    diffs = [stored[d]['v'] - bt[d][0] for d in keys]
    print(f'\n## {title} ({len(keys)} ngày)\n')
    print(f'Lệch Sẵn sàng (bản lưu − backtest): trung vị {st.median(diffs):+.2f}, trung bình {st.mean(diffs):+.2f}, |lệch| lớn nhất {max(abs(x) for x in diffs):.2f}, '
          f'số ngày lệch quá 1 điểm: {sum(abs(x) > 1 for x in diffs)}')
    print(f'Spearman bản lưu ↔ backtest: {tb.sb.spearman([stored[d]["v"] for d in keys], [bt[d][0] for d in keys]):.4f}')
    for label, vals in (('backtest', [bt[d][0] for d in keys]), ('bản lưu', [stored[d]['v'] for d in keys])):
        q = st.quantiles(vals, n=4)
        print(f'  {label}: trung vị {st.median(vals):.1f}, P25 {q[0]:.1f}, P75 {q[2]:.1f}, nhỏ nhất {min(vals):.1f}, lớn nhất {max(vals):.1f}')


compare('Mọi ngày chung', both)
compare('Chỉ ngày từ 17/10/2026 (cả hai đều có thành phần tải)', [d for d in both if d >= FIRST_LOAD])
compare('Chỉ ngày trước 17/10/2026 (bản lưu bỏ thành phần tải)', [d for d in both if d < FIRST_LOAD])

# Từng thành phần: bản lưu so với backtest cho ngày cả hai đều có
KEYS = {'recovery': 'recovery', 'sleep': 'sleep_score', 'debt': 'sleep_debt', 'load': 'load', 'recovery_time': 'recovery_time', 'stress': 'stress'}
print('\n## Điểm từng thành phần: bản lưu − backtest, các ngày cả hai đều có thành phần đó\n')
print('| Thành phần | Số ngày | Trung vị lệch | |Lệch| lớn nhất | Ngày chỉ backtest có | Ngày chỉ bản lưu có |')
print('|---|---|---|---|---|---|')
for bk, sk in KEYS.items():
    xs, only_b, only_s = [], 0, 0
    for d in both:
        in_b = bk in bt[d][1]
        parts = {p['key']: p for p in stored[d]['c']['parts']}
        in_s = sk in parts
        if in_b and in_s:
            xs.append(parts[sk]['score'] - bt[d][1][bk])
        only_b += in_b and not in_s
        only_s += in_s and not in_b
    if xs:
        print(f'| {bk} | {len(xs)} | {st.median(xs):+.2f} | {max(abs(x) for x in xs):.2f} | {only_b} | {only_s} |')
    else:
        print(f'| {bk} | 0 | - | - | {only_b} | {only_s} |')
