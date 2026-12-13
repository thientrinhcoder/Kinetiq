#!/usr/bin/env python3
"""Kiểm test vector của spec §19 và §20 bằng cài đặt độc lập, không cần database.

Chạy: python3 spec-vectors-check.py   (thoát mã 1 nếu có dòng sai)
"""
import math
import sys

fails = []


def check(name, got, want, tol=0.0):
    ok = (got == want) if isinstance(want, str) else abs(got - want) <= tol
    print(('OK   ' if ok else 'SAI  ') + f'{name}: {got} (cần {want})')
    if not ok:
        fails.append(name)


phi = lambda z: 0.5 * (1 + math.erf(z / math.sqrt(2)))


def status(a, c, hrv, vo2, sessions14, chain_days=28):
    acwr = a / max(c, 10)
    bad = hrv in ('LOW', 'POOR')
    if chain_days < 28 or sessions14 < 3:
        return 'Chưa đủ dữ liệu'
    if acwr > 1.5 or (acwr > 1.3 and bad):
        return 'Quá tải'
    if acwr >= 0.8 and (vo2 == 'giảm' or bad):
        return 'Không hiệu quả'
    if acwr < 0.5 or (acwr < 0.8 and vo2 == 'giảm'):
        return 'Giảm sút'
    if acwr < 0.8:
        return 'Phục hồi'
    if acwr < 1.0:
        return 'Duy trì'
    return 'Hiệu quả'


# §19.5 EWMA
a = 0.25 * 88 + 0.75 * 40
c = (2 / 29) * 88 + (27 / 29) * 45
check('EWMA A', a, 52.0, 1e-9)
check('EWMA C', c, 47.966, 5e-4)
check('ACWR', a / max(c, 10), 1.084, 5e-4)

rows = [  # A, C, HRV, VO2, buổi 14 ngày, nhãn
    (52.0, 47.966, 'BALANCED', 'tăng', 5, 'Hiệu quả'),
    (30, 36, 'BALANCED', 'đi ngang', 5, 'Duy trì'),
    (20, 36, 'BALANCED', 'đi ngang', 5, 'Phục hồi'),
    (20, 36, 'BALANCED', 'giảm', 5, 'Giảm sút'),
    (12, 36, 'BALANCED', 'không rõ', 5, 'Giảm sút'),
    (60, 36, 'BALANCED', 'không rõ', 5, 'Quá tải'),
    (50, 36, 'LOW', 'không rõ', 5, 'Quá tải'),
    (50, 36, 'BALANCED', 'không rõ', 5, 'Hiệu quả'),
    (38, 36, 'BALANCED', 'giảm', 5, 'Không hiệu quả'),
    (34, 36, 'POOR', 'không rõ', 5, 'Không hiệu quả'),
    (60, 36, 'BALANCED', 'không rõ', 2, 'Chưa đủ dữ liệu'),
    (5, 4, 'BALANCED', 'đi ngang', 5, 'Phục hồi'),
    # biên
    (18, 36, 'BALANCED', 'đi ngang', 5, 'Phục hồi'),
    (18, 36, 'BALANCED', 'giảm', 5, 'Giảm sút'),
    (40, 50, 'BALANCED', 'đi ngang', 5, 'Duy trì'),
    (36, 36, 'BALANCED', 'đi ngang', 5, 'Hiệu quả'),
    (65, 50, 'LOW', 'đi ngang', 5, 'Không hiệu quả'),
    (54, 36, 'BALANCED', 'đi ngang', 5, 'Hiệu quả'),
]
for r in rows:
    check(f'nhãn A={r[0]} C={r[1]} {r[2]} VO2 {r[3]} buổi {r[4]}', status(*r[:5]), r[5])


def vo2_trend(readings):
    """readings: [(ngày tính từ D, giá trị)] trong 28 ngày."""
    if len(readings) < 2:
        return 'không rõ'
    readings = sorted(readings)
    if readings[-1][0] - readings[0][0] < 7:
        return 'không rõ'
    d = readings[-1][1] - readings[0][1]
    return 'tăng' if d >= 0.5 else 'giảm' if d <= -0.5 else 'đi ngang'


check('VO2 giảm', vo2_trend([(-24, 47.2), (-10, 46.8), (-2, 46.5)]), 'giảm')
check('VO2 đi ngang', vo2_trend([(-20, 47.0), (-3, 47.3)]), 'đi ngang')
check('VO2 cách 3 ngày', vo2_trend([(-12, 46.0), (-9, 47.0)]), 'không rõ')
check('VO2 một lần đo', vo2_trend([(-5, 46.5)]), 'không rõ')


def stabilize(raw, k=3):
    shown, cur = [], raw[0]
    for i, v in enumerate(raw):
        if i >= k - 1 and all(x == v for x in raw[i - k + 1:i + 1]):
            cur = v
        shown.append(cur)
    return shown


raw = ['Duy trì', 'Duy trì', 'Hiệu quả', 'Hiệu quả', 'Hiệu quả', 'Duy trì']
check('ổn định nhãn', ' | '.join(stabilize(raw)), ' | '.join(['Duy trì', 'Duy trì', 'Duy trì', 'Duy trì', 'Hiệu quả', 'Hiệu quả']))


# §20
def remaining(sessions):
    """sessions: [(tải, giờ từ lúc kết thúc tới lúc dậy)] -> RT giờ."""
    rems = [max(0.0, min(72.0, 0.4 * ld) - h) for ld, h in sessions]
    if not rems:
        return 0.0
    m = max(rems)
    return min(96.0, m + 0.5 * (sum(rems) - m))


def f_load(x):
    if x <= 1.3:
        return 100.0
    if x <= 1.5:
        return 100 - 50 * (x - 1.3) / 0.2
    return max(0.0, 50 - 50 * (x - 1.5) / 0.5)


W = dict(R=.30, S=.10, D=.10, L=.15, T=.25, X=.10)
rt = remaining([(90, 14), (60, 20)])
check('RT', rt, 24.0, 1e-9)
f = dict(R=76, S=85, D=100 * (1 - 33.5 / 60), L=f_load(1.42), T=100 * max(0, min(1, 1 - rt / 48)), X=100 * phi(0.5))
check('f_D', f['D'], 44.167, 5e-4)
check('f_L', f['L'], 70.0, 1e-9)
check('f_T', f['T'], 50.0, 1e-9)
check('f_X', f['X'], 69.146, 5e-4)
full = sum(W[k] * f[k] for k in W)
check('Sẵn sàng đủ 6 thành phần', full, 65.631, 5e-4)
no_x = (full - W['X'] * f['X']) / (1 - W['X'])
check('Sẵn sàng thiếu stress', no_x, 65.241, 5e-4)
check('hiển thị 66', round(full), 66)
check('hiển thị 65', round(no_x), 65)
check('RT một buổi tải 40, 18 giờ', remaining([(40, 18)]), 0.0, 1e-9)
check('RT tải 90, 6 giờ', remaining([(90, 6)]), 30.0, 1e-9)
check('f_T tải 90, 6 giờ', 100 * (1 - 30 / 48), 37.5, 1e-9)
check('RT tải 200, 1 giờ', remaining([(200, 1)]), 71.0, 1e-9)
check('RT 30 và 30', remaining([(75, 0), (75, 0)]), 45.0, 1e-9)
check('f_T 45 giờ', 100 * (1 - 45 / 48), 6.25, 1e-9)
check('RT trần 96', remaining([(200, 0), (200, 0)]), 96.0, 1e-9)

if fails:
    print(f'\n{len(fails)} dòng sai: {fails}')
    sys.exit(1)
print('\nTất cả test vector đúng.')
