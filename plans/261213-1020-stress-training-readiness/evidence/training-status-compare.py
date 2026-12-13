#!/usr/bin/env python3
"""Đối chiếu Trạng thái tập luyện đã lưu (scoring TypeScript, algo_version 1.4.0) với training-backtest.py.

Dùng: training-status-compare.py <thư-mục-csv>
Thư mục chứa các CSV của extract.sh và stored_training.csv (xuất từ bảng scores, kind = training_status). Cùng quyết
định đã duyệt 13/12/2026: nguồn Training Load Garmin từng buổi, nhãn hiển thị đổi sau 2 ngày giữ nhãn mới. Backtest
chỉ xét từ ngày thứ 29 (bỏ 28 ngày khởi động) và chạy với VO2 max "không rõ"; bản lưu dùng hai lần đo VO2 max thật.
"""
import csv, importlib.util, os, sys
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('tb', os.path.join(HERE, 'training-backtest.py'))
tb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tb)  # dùng sys.argv[1] làm thư mục CSV

DIR = sys.argv[1]
stored = {date.fromisoformat(r['score_date']): r for r in csv.DictReader(open(os.path.join(DIR, 'stored_training.csv')))}
NAMES = {'insufficient_data': 'Chưa đủ dữ liệu', 'overreaching': 'Quá tải', 'unproductive': 'Không hiệu quả', 'detraining': 'Giảm sút',
         'recovery': 'Phục hồi', 'maintaining': 'Duy trì', 'productive': 'Hiệu quả'}

days = tb.days  # 84 ngày: 19/09 -> 11/12
use = days[28:]
acw = tb.LOADS['garmin']['acwr']
A, C = tb.LOADS['garmin']['A'], tb.LOADS['garmin']['C']

# 1. ACWR, A, C
dacwr = max(abs(acw[d] - float(stored[d]['acwr'])) for d in days)
da = max(abs(A[d] - float(stored[d]['a'])) for d in days)
dc = max(abs(C[d] - float(stored[d]['c'])) for d in days)
print(f'Số ngày đối chiếu: {len(days)} ({days[0]} -> {days[-1]}), bản lưu có {len(stored)} ngày tới {max(stored)}')
print(f'Lệch lớn nhất trên cả {len(days)} ngày: ACWR {dacwr:.4f}, tải 7 ngày {da:.3f}, tải 28 ngày {dc:.3f} (bản lưu làm tròn 2 chữ số)')

# 2. Nhãn thô
raw_bt = {d: tb.status(acw[d], tb.HRV.get(d), None, tb.sessions_between(d, 14)) for d in use}
vi_to_code = {v: k for k, v in NAMES.items()}
raw_st = {d: stored[d]['raw'] for d in use}
mism_raw = [d for d in use if vi_to_code[raw_bt[d]] != raw_st[d]]
print(f'\nNhãn thô, {len(use)} ngày sau khởi động: khớp {len(use) - len(mism_raw)}/{len(use)}')
for d in mism_raw:
    print(f'  {d}: backtest {raw_bt[d]} | bản lưu {NAMES[raw_st[d]]} (VO2 {stored[d]["vo2"]}, HRV {stored[d]["hrv"]})')

# 3. Nhãn hiển thị: backtest k=2 bắt đầu ở ngày 29 (nhãn thô của ngày đó), bản lưu bắt đầu ở ngày 28 và cho "Chưa đủ dữ liệu" đi qua
shown_bt, cur = [], raw_bt[use[0]]
for i, d in enumerate(use):
    v = raw_bt[d]
    if i >= 1 and v == raw_bt[use[i - 1]]:
        cur = v
    shown_bt.append(cur)
shown_bt = dict(zip(use, shown_bt))
shown_st = {d: stored[d]['label'] for d in use}
mism_shown = [d for d in use if vi_to_code[shown_bt[d]] != shown_st[d]]
print(f'\nNhãn hiển thị (2 ngày), {len(use)} ngày: khớp {len(use) - len(mism_shown)}/{len(use)}')
for d in mism_shown:
    print(f'  {d}: backtest {shown_bt[d]} | bản lưu {NAMES[shown_st[d]]}')
flips_bt = sum(shown_bt[a] != shown_bt[b] for a, b in zip(use, use[1:]))
flips_st = sum(shown_st[a] != shown_st[b] for a, b in zip(use, use[1:]))
print(f'Số lần đổi nhãn hiển thị: backtest {flips_bt}/{len(use) - 1}, bản lưu {flips_st}/{len(use) - 1}')

# 4. Phân bố trên mọi ngày đã lưu
print('\nPhân bố nhãn hiển thị của bản lưu:')
alld = sorted(stored)
for label in ['insufficient_data', 'productive', 'overreaching', 'recovery', 'maintaining', 'detraining', 'unproductive']:
    n = sum(stored[d]['label'] == label for d in alld)
    print(f'  {NAMES[label]}: {n}/{len(alld)}')
