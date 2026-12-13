#!/usr/bin/env python3
"""Backtest Trạng thái tập luyện (spec §19) và Sẵn sàng tập (spec §20) trên dữ liệu thật.

Dùng: training-backtest.py <thư-mục-csv-từ-extract.sh>
Không có số Garmin Training Status/Readiness để đối chiếu (gói Personal không trả), nên script chỉ:
  1. so ba nguồn tải (Training Load Garmin từng buổi, TRIMP từng buổi, TRIMP cả ngày đã lưu),
  2. áp bộ luật nhãn §19 để xem phân bố và độ ổn định,
  3. tính điểm Sẵn sàng §20 và đối chiếu với Hồi phục, Giấc ngủ và Body Battery sáng của Garmin.
Các hàm đọc dữ liệu và tính Căng thẳng dùng lại từ stress-backtest.py (phương án A0).
"""
import csv, sys, math, importlib.util, os, statistics as st
from datetime import date, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('sb', os.path.join(HERE, 'stress-backtest.py'))
sb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sb)  # dùng sys.argv[1] làm thư mục CSV

D = sb.D
rd = sb.rd
B_TRIMP = 1.8       # giới tính chưa khai báo, như hồ sơ thử đang dùng
TRIMP_MIN = 0.20    # §6.2
FLOOR = 10.0        # §7


def phi(z):
    return 0.5 * (1 + math.erf(z / math.sqrt(2)))


days = sorted(sb.strain)  # 84 ngày: 19/09 -> 11/12
dseq = days
wake = {d: (sb.sleeps[d][1] if d in sb.sleeps else sb.day_epoch(d, 4)) for d in days}
wake[days[-1] + timedelta(days=1)] = sb.day_epoch(days[-1] + timedelta(days=1), 4)


def day_of(ts):
    """Ngày sinh lý chứa ts: từ lúc thức dậy ngày d tới lúc thức dậy ngày d + 1 (§2.1)."""
    for d in days:
        if wake[d] <= ts < wake[d + timedelta(days=1)]:
            return d
    return None


# --- hoạt động: Training Load Garmin, TRIMP từng buổi, Strain từng buổi
acts = []
for r in rd('activities'):
    start = int(r['start_ts'])
    end = start + float(r['duration_seconds'])
    d = day_of(start)
    if d is None:
        continue
    hr_rest = sb.strain[d]['hr_rest']
    hr_max = float(sb.strain[d]['hr_max'])
    trimp = None
    if hr_rest:
        hr_rest = float(hr_rest)
        i0, i1 = sb.bisect.bisect_left(sb.TS, start), sb.bisect.bisect_left(sb.TS, end)
        trimp = 0.0
        for i in range(i0, i1):
            nxt = sb.TS[i + 1] if i + 1 < len(sb.TS) else sb.TS[i] + 120
            dt = min((nxt - sb.TS[i]) / 60, 5)
            x = max(0.0, min(1.0, (sb.BPM[i] - hr_rest) / (hr_max - hr_rest)))
            if x >= TRIMP_MIN:
                trimp += dt * x * 0.64 * math.exp(B_TRIMP * x)
    acts.append({'id': r['id'], 'type': r['activity_type'], 'day': d, 'start': start, 'end': end,
                 'garmin': float(r['garmin_load']) if r['garmin_load'] else None, 'trimp': trimp,
                 'strain': 6.5 * math.log1p(trimp / 25) if trimp is not None else None})

L = {'garmin': {d: 0.0 for d in days}, 'trimp_buoi': {d: 0.0 for d in days},
     'trimp_ngay': {d: float(sb.strain[d]['trimp']) for d in days}}
for a in acts:
    L['garmin'][a['day']] += a['garmin'] or 0.0
    L['trimp_buoi'][a['day']] += a['trimp'] or 0.0


def ewma_series(series, n):
    """EWMA đúng như packages/scoring/src/ewma.ts: n ngày đầu là trung bình cộng dồn, từ ngày n + 1 mới truy hồi."""
    lam = 2 / (n + 1)
    out, total = {}, 0.0
    for i, d in enumerate(days):
        x = series[d]
        if i < n:
            total += x
            out[d] = total / (i + 1)
        else:
            out[d] = lam * x + (1 - lam) * out[days[i - 1]]
    return out


LOADS = {}
for k in L:
    A, C = ewma_series(L[k], 7), ewma_series(L[k], 28)
    LOADS[k] = {'A': A, 'C': C, 'acwr': {d: A[d] / max(C[d], FLOOR) for d in days}}

HRV = {date.fromisoformat(r['day']): r['status'] for r in rd('hrv_status')}


def acwr_band(a):
    return 'thấp' if a < 0.8 else 'tối ưu' if a <= 1.3 else 'cao' if a <= 1.5 else 'rất cao'


def sessions_between(d, n):
    lo = d - timedelta(days=n - 1)
    # chỉ đếm buổi có tải >= 10 (bỏ bấm giờ thủ công gần như không có tải)
    return sum(1 for a in acts if lo <= a['day'] <= d and (a['garmin'] if a['garmin'] is not None else (a['trimp'] or 0)) >= 10)


def status(acwr, hrv, vo2, sess14):
    """Bộ luật §19.2. vo2 in {'tăng','đi ngang','giảm',None}."""
    if sess14 < 3:
        return 'Chưa đủ dữ liệu'
    hrv_bad = hrv in ('LOW', 'POOR')
    if acwr > 1.5 or (acwr > 1.3 and hrv_bad):
        return 'Quá tải'
    if acwr >= 0.8 and (vo2 == 'giảm' or hrv_bad):
        return 'Không hiệu quả'
    if acwr < 0.5 or (acwr < 0.8 and vo2 == 'giảm'):
        return 'Giảm sút'
    if acwr < 0.8:
        return 'Phục hồi'
    if acwr < 1.0:
        return 'Duy trì'
    return 'Hiệu quả'


def pct(n, m):
    return f'{100 * n / m:.0f}%'


if __name__ == '__main__':
    print(f'Số ngày: {len(days)} ({days[0]} -> {days[-1]}); số buổi tập: {len(acts)}; buổi có Training Load Garmin: {sum(a["garmin"] is not None for a in acts)}; buổi tính được TRIMP: {sum(a["trimp"] is not None for a in acts)}')

    # kiểm tra tái tạo tải đã lưu
    diff = max(abs(LOADS['trimp_ngay']['acwr'][d] - float(sb.strain[d]['acwr'])) for d in days[1:])
    first_bad = next((d for d in days[1:] if abs(LOADS['trimp_ngay']['acwr'][d] - float(sb.strain[d]['acwr'])) > 0.01), None)
    n_bad = sum(abs(LOADS['trimp_ngay']['acwr'][d] - float(sb.strain[d]['acwr'])) > 0.01 for d in days[1:])
    print(f'Tái tạo ACWR từ TRIMP cả ngày so với scores.components.load.acwr (trừ ngày đầu): khớp trong 0,01 tới trước {first_bad}; lệch lớn nhất {diff:.3f}; số ngày lệch quá 0,01: {n_bad}/{len(days) - 1}. Nguyên nhân phần lệch về sau chưa điều tra; không ảnh hưởng spec vì bản cài đặt tính lại từ chuỗi tải.')

    print('\n## Thang tải từng buổi\n')
    both = [a for a in acts if a['garmin'] is not None and a['trimp'] is not None]
    ratio = [a['garmin'] / a['trimp'] for a in both if a['trimp'] > 0]
    print(f'Số buổi có cả hai: {len(both)}; Training Load Garmin trung vị {st.median(a["garmin"] for a in both):.1f} (min {min(a["garmin"] for a in both):.1f}, max {max(a["garmin"] for a in both):.1f}); '
          f'TRIMP buổi trung vị {st.median(a["trimp"] for a in both):.1f} (min {min(a["trimp"] for a in both):.1f}, max {max(a["trimp"] for a in both):.1f}); '
          f'tỷ số Garmin/TRIMP trung vị {st.median(ratio):.2f} (P25 {st.quantiles(ratio, n=4)[0]:.2f}, P75 {st.quantiles(ratio, n=4)[2]:.2f})')
    print(f'Spearman Training Load Garmin ↔ TRIMP từng buổi: {sb.spearman([a["garmin"] for a in both], [a["trimp"] for a in both]):.3f}')
    print('\n| Loại buổi | Số buổi | Load Garmin trung vị | TRIMP buổi trung vị |')
    print('|---|---|---|---|')
    for t in sorted({a['type'] for a in both}):
        s = [a for a in both if a['type'] == t]
        print(f'| {t} | {len(s)} | {st.median(a["garmin"] for a in s):.1f} | {st.median(a["trimp"] for a in s):.1f} |')

    print('\n## ACWR theo nguồn tải (EWMA 7/28, sàn 10)\n')
    names = {'garmin': 'Training Load Garmin từng buổi', 'trimp_buoi': 'TRIMP từng buổi', 'trimp_ngay': 'TRIMP cả ngày (§7 hiện tại)'}
    use = days[28:]  # bỏ 28 ngày khởi động EWMA
    print(f'Xét {len(use)} ngày cuối (bỏ 28 ngày khởi động).\n')
    print('| Nguồn | Tải ngày trung vị (ngày có tập) | ACWR trung vị | ACWR P10–P90 | thấp | tối ưu | cao | rất cao |')
    print('|---|---|---|---|---|---|---|---|')
    for k, nm in names.items():
        ac = [LOADS[k]['acwr'][d] for d in use]
        q = st.quantiles(ac, n=10)
        bands = [acwr_band(a) for a in ac]
        act_days = [L[k][d] for d in days if L[k][d] > 0]
        print(f'| {nm} | {st.median(act_days):.1f} | {st.median(ac):.2f} | {q[0]:.2f}–{q[-1]:.2f} | ' + ' | '.join(f'{pct(bands.count(b), len(bands))}' for b in ['thấp', 'tối ưu', 'cao', 'rất cao']) + ' |')
    print('\nTương quan hạng của ACWR giữa các nguồn:\n')
    ks = list(names)
    print('| | ' + ' | '.join(names[k] for k in ks) + ' |')
    print('|---|' + '---|' * len(ks))
    for a in ks:
        print(f'| {names[a]} | ' + ' | '.join(f'{sb.spearman([LOADS[a]["acwr"][d] for d in use], [LOADS[b]["acwr"][d] for d in use]):.3f}' for b in ks) + ' |')
    print('\nĐộ khớp nhãn dải ACWR (cùng ngày) giữa Garmin Load và TRIMP từng buổi / TRIMP cả ngày:')
    for b in ('trimp_buoi', 'trimp_ngay'):
        agree = sum(acwr_band(LOADS['garmin']['acwr'][d]) == acwr_band(LOADS[b]['acwr'][d]) for d in use)
        print(f'  Garmin ↔ {names[b]}: {agree}/{len(use)} ({pct(agree, len(use))})')

    print('\n## Nhãn Trạng thái tập luyện theo bộ luật §19.2 (VO2 max chưa có nên coi là không rõ)\n')
    print(f'HRV Status trong dữ liệu: {dict((s, list(HRV.values()).count(s)) for s in sorted(set(HRV.values())))}')
    for k, nm in names.items():
        labels = {d: status(LOADS[k]['acwr'][d], HRV.get(d), None, sessions_between(d, 14)) for d in use}
        cnt = {}
        for v in labels.values():
            cnt[v] = cnt.get(v, 0) + 1
        flips = sum(labels[a] != labels[b] for a, b in zip(use, use[1:]))
        # nhãn đổi rồi đổi lại trong 1 ngày (nhấp nháy)
        flicker = sum(1 for i in range(1, len(use) - 1) if labels[use[i]] != labels[use[i - 1]] and labels[use[i + 1]] == labels[use[i - 1]])
        print(f'- {nm}: ' + ', '.join(f'{k2} {v}' for k2, v in sorted(cnt.items(), key=lambda x: -x[1])) + f'; số lần đổi nhãn {flips}/{len(use) - 1}, trong đó nhấp nháy (đổi rồi quay lại ngay hôm sau) {flicker}')
    print('\nLàm ổn định nhãn: nhãn hiển thị chỉ đổi khi kết quả thô giống nhau liên tiếp k ngày (nhãn "Quá tải" cũng theo luật này).')
    print('| Nguồn | k=1 | k=2 | k=3 | k=4 |')
    print('|---|---|---|---|---|')
    for kk, nm in names.items():
        raw = [status(LOADS[kk]['acwr'][d], HRV.get(d), None, sessions_between(d, 14)) for d in use]
        row = []
        for k in (1, 2, 3, 4):
            shown, cur = [], raw[0]
            for i, v in enumerate(raw):
                if i >= k - 1 and all(x == v for x in raw[i - k + 1:i + 1]):
                    cur = v
                shown.append(cur)
            row.append(f'{sum(a != b for a, b in zip(shown, shown[1:]))} lần đổi/{len(shown) - 1}')
        print(f'| {nm} | ' + ' | '.join(row) + ' |')
    lab = {d: status(LOADS['garmin']['acwr'][d], HRV.get(d), None, sessions_between(d, 14)) for d in use}
    print('\nMười ngày cuối (nguồn Garmin Load): ngày, A, C, ACWR, HRV, buổi 14 ngày, nhãn')
    for d in use[-10:]:
        print(f'  {d} A={LOADS["garmin"]["A"][d]:.1f} C={LOADS["garmin"]["C"][d]:.1f} ACWR={LOADS["garmin"]["acwr"][d]:.2f} {HRV.get(d)} {sessions_between(d, 14)} -> {lab[d]}')

    # --- Sẵn sàng tập §20
    print('\n## Sẵn sàng tập §20 (nguồn tải: Training Load Garmin)\n')
    rec = {date.fromisoformat(r['score_date']): float(r['recovery']) for r in rd('recovery') if r['recovery']}
    slp = {date.fromisoformat(r['score_date']): r for r in rd('sleepscore')}
    vend = {date.fromisoformat(r['sleep_date']): r['vendor_score'] for r in rd('sleeps')}
    bb = {date.fromisoformat(r['metric_date']): r['body_battery_max'] for r in rd('daily')}

    # Căng thẳng ngày (phương án A0, thức/ngày sinh lý) và z theo nền 28 ngày trước
    p0 = sb.NAMED[0][1]
    stress_avg = {}
    for d in days:
        a = sb.score_day(d, sb.window_physio(d), p0, awake_only=True)
        if a and a['nscored'] and a['cover'] >= sb.MIN_COVER:
            stress_avg[d] = a['ssum'] / a['nscored']
    STRESS_FLOOR = 3.0

    def stress_z(d):
        win = [stress_avg[x] for x in (d - timedelta(days=k) for k in range(1, 29)) if x in stress_avg]
        if len(win) < 7 or d not in stress_avg:
            return None
        mu = st.median(win)
        mad = st.median(abs(v - mu) for v in win)
        sd = max(1.4826 * mad, STRESS_FLOOR)
        return max(-3, min(3, (stress_avg[d] - mu) / sd))


    # Trọng số khởi đầu đề xuất và các phương án so sánh
    W_A = {'recovery': .30, 'sleep': .10, 'debt': .10, 'load': .15, 'recovery_time': .25, 'stress': .10}
    W_B = {'recovery': .25, 'sleep': .10, 'debt': .10, 'load': .15, 'recovery_time': .30, 'stress': .10}

    def f_load(a):
        if a <= 1.3:
            return 100.0
        if a <= 1.5:
            return 100 - (a - 1.3) / 0.2 * 50
        return max(0.0, 50 - (a - 1.5) / 0.5 * 50)

    def session_load(a):
        return a['garmin'] if a['garmin'] is not None else a['trimp']

    def recovery_time_h(d, mode):
        """Giờ hồi phục còn lại lúc thức dậy ngày d. mode 'strain': 4 giờ cho mỗi điểm Strain buổi trên 6; mode 'load': 0,4 giờ cho mỗi điểm tải buổi."""
        t0 = wake[d]
        rems = []
        for a in acts:
            if a['end'] > t0 or a['end'] < t0 - 5 * 86400:
                continue
            if mode == 'strain':
                if a['strain'] is None:
                    continue
                need = min(72.0, 4.0 * max(0.0, a['strain'] - 6.0))
            else:
                ld = session_load(a)
                if ld is None:
                    continue
                need = min(72.0, 0.4 * ld)
            rems.append(max(0.0, need - (t0 - a['end']) / 3600))
        if not rems:
            return 0.0
        m = max(rems)
        return min(96.0, m + 0.5 * (sum(rems) - m))

    def readiness(d, W, mode):
        f = {}
        if d in rec:
            f['recovery'] = rec[d]
        vs = vend.get(d)
        if vs:
            f['sleep'] = float(vs)
        if d in slp and slp[d]['need_debt']:
            f['debt'] = 100 * (1 - min(float(slp[d]['need_debt']), 60) / 60)
        if d - timedelta(days=1) in LOADS['garmin']['acwr']:  # ACWR cuối ngày hôm qua, không nhìn trước buổi tập của hôm nay
            f['load'] = f_load(LOADS['garmin']['acwr'][d - timedelta(days=1)])
        f['recovery_time'] = 100 * max(0.0, 1 - recovery_time_h(d, mode) / 48)
        z = stress_z(d - timedelta(days=1))
        if z is not None:
            f['stress'] = 100 * phi(-z)
        if 'recovery' not in f or len(f) < 4:
            return None, f
        return sum(W[k] * v for k, v in f.items()) / sum(W[k] for k in f), f

    band = lambda v: 'Đỉnh cao' if round(v) >= 95 else 'Cao' if round(v) >= 75 else 'Vừa' if round(v) >= 50 else 'Thấp' if round(v) >= 25 else 'Rất thấp'

    def run(W, mode):
        R = {}
        for d in days:
            v, _ = readiness(d, W, mode)
            if v is not None:
                R[d] = v
        ds = sorted(R)
        both_bb = [d for d in ds if bb.get(d)]
        return R, ds, both_bb

    print('### So sánh phương án thời gian hồi phục và trọng số\n')
    print('| Thời gian hồi phục | Trọng số (R/ngủ/nợ/tải/hồi phục/stress) | n | Ngày hồi phục > 0 | Sẵn sàng trung vị (P25–P75) | Spearman ↔ Hồi phục | Spearman ↔ Body Battery | Dải Cao+ / Vừa / Thấp− |')
    print('|---|---|---|---|---|---|---|---|')
    for mode, mn in (('strain', '4 giờ/điểm Strain buổi > 6'), ('load', '0,4 giờ/điểm tải buổi')):
        for wn, W in (('A 30/10/10/15/25/10', W_A), ('B 25/10/10/15/30/10', W_B)):
            R, ds, both_bb = run(W, mode)
            vals = [R[d] for d in ds]
            q = st.quantiles(vals, n=4)
            bl = [band(v) for v in vals]
            hi = sum(b in ('Đỉnh cao', 'Cao') for b in bl)
            lo = sum(b in ('Thấp', 'Rất thấp') for b in bl)
            pos = sum(recovery_time_h(d, mode) > 0 for d in days)
            print(f'| {mn} | {wn} | {len(ds)} | {pos}/{len(days)} | {st.median(vals):.1f} ({q[0]:.1f}–{q[2]:.1f}) | {sb.spearman(vals, [rec[d] for d in ds]):.3f} | '
                  f'{sb.spearman([R[d] for d in both_bb], [float(bb[d]) for d in both_bb]):.3f} | {hi} / {len(ds) - hi - lo} / {lo} |')

    # phương án đề xuất: thời gian hồi phục theo tải, trọng số A
    W, mode = W_A, 'load'
    R, ds, both_bb = run(W, mode)
    vals = [R[d] for d in ds]
    q = st.quantiles(vals, n=4)
    full = sum(len(readiness(d, W, mode)[1]) == 6 for d in ds)
    print(f'\n### Phương án đề xuất (thời gian hồi phục theo tải, trọng số A)\n')
    print(f'Ngày tính được: {len(ds)} (đủ cả 6 thành phần: {full}). Sẵn sàng tập: trung vị {st.median(vals):.1f}, P25 {q[0]:.1f}, P75 {q[2]:.1f}, min {min(vals):.1f}, max {max(vals):.1f}')
    bl = [band(v) for v in vals]
    print('Phân bố dải: ' + ', '.join(f'{b} {bl.count(b)} ({pct(bl.count(b), len(bl))})' for b in ['Đỉnh cao', 'Cao', 'Vừa', 'Thấp', 'Rất thấp']))
    band4 = lambda v: 'Rất sẵn sàng (≥ 80)' if round(v) >= 80 else 'Sẵn sàng (60–79)' if round(v) >= 60 else 'Vừa phải (40–59)' if round(v) >= 40 else 'Nên nhẹ tay (< 40)'
    b4 = [band4(v) for v in vals]
    print('Phân bố nếu dùng 4 dải 80/60/40: ' + ', '.join(f'{b} {b4.count(b)} ({pct(b4.count(b), len(b4))})' for b in ['Rất sẵn sàng (≥ 80)', 'Sẵn sàng (60–79)', 'Vừa phải (40–59)', 'Nên nhẹ tay (< 40)']))
    print('\n| Cặp so sánh | n | Spearman |')
    print('|---|---|---|')
    print(f'| Sẵn sàng tập ↔ Body Battery cao nhất ngày | {len(both_bb)} | {sb.spearman([R[d] for d in both_bb], [float(bb[d]) for d in both_bb]):.3f} |')
    rb = [d for d in both_bb if d in rec]
    print(f'| Hồi phục ↔ Body Battery cao nhất ngày | {len(rb)} | {sb.spearman([rec[d] for d in rb], [float(bb[d]) for d in rb]):.3f} |')
    print(f'| Sẵn sàng tập ↔ Hồi phục | {len(ds)} | {sb.spearman(vals, [rec[d] for d in ds]):.3f} |')
    for comp in W:
        pairs = [(readiness(d, W, mode)[1].get(comp), R[d]) for d in ds if comp in readiness(d, W, mode)[1]]
        print(f'| Thành phần {comp} ↔ Sẵn sàng tập | {len(pairs)} | {sb.spearman([p[0] for p in pairs], [p[1] for p in pairs]):.3f} |')
    rts = [recovery_time_h(d, mode) for d in days]
    qq = st.quantiles(rts, n=100)
    print(f'\nThời gian hồi phục ước tính lúc thức dậy (giờ): P50 {qq[49]:.0f}, P75 {qq[74]:.0f}, P90 {qq[89]:.0f}, lớn nhất {max(rts):.0f}; ngày > 0: {sum(r > 0 for r in rts)}/{len(days)}')
    diverge = [d for d in ds if rec[d] >= 67 and R[d] < 60]
    diverge2 = [d for d in ds if rec[d] < 50 and R[d] >= 70]
    print(f'Ngày Hồi phục ≥ 67 nhưng Sẵn sàng < 60: {len(diverge)}; ngày Hồi phục < 50 nhưng Sẵn sàng ≥ 70: {len(diverge2)}')
    for d in diverge[:6]:
        f = readiness(d, W, mode)[1]
        print(f'  {d} Hồi phục {rec[d]:.0f} Sẵn sàng {R[d]:.0f} | ' + ', '.join(f'{k} {v:.0f}' for k, v in f.items()) + f' | hồi phục còn {recovery_time_h(d, mode):.0f}h, ACWR {LOADS["garmin"]["acwr"][d - timedelta(days=1)]:.2f}')
    print('\nMười ngày cuối: ngày, Hồi phục, Sẵn sàng, ACWR cuối ngày hôm trước, giờ hồi phục còn lại')
    for d in ds[-10:]:
        print(f'  {d} {rec[d]:.0f} {R[d]:.0f} {LOADS["garmin"]["acwr"][d - timedelta(days=1)]:.2f} {recovery_time_h(d, mode):.0f}h')
