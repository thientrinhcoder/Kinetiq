#!/usr/bin/env python3
"""Backtest Căng thẳng (spec §16) so với Garmin `daily-summaries.stress` trên dữ liệu thật.

Dùng: stress-backtest.py <thư-mục-csv-từ-extract.sh>
Chỉ dùng thư viện chuẩn. Không ghi gì vào database.

Cách tính theo spec §16.1:
  hr_s(t) = trung vị nhịp tim trong ±5 phút quanh t (tối đa 5 mẫu 2 phút)  [smooth=5]; hoặc chính mẫu [smooth=1]
  x       = (hr_s - hr_rest) / (hr_max - hr_rest)   hr_rest = nền nhịp nghỉ của Strain 1.2.0 trong ngày
  loại    = trong buổi tập hoặc 30 phút sau; x >= ngưỡng vận động  -> "vận động" (chỉ khi thức)
  S       = 100 * clamp((x - x0) / (x1 - x0), 0, 1)
Mỗi mẫu đại diện 2 phút.

Hai cách đo để so với Garmin:
  thức/ngày sinh lý : đúng spec (stress.avg chỉ tính khi thức, cửa sổ thức dậy -> đi ngủ đêm kế tiếp)
  24g/ngày lịch     : cùng cách Garmin (cả ngày lịch 00:00-24:00 giờ VN, mẫu trong giấc ngủ cũng xếp dải theo S)
"""
import csv, sys, bisect, statistics as st, itertools
from datetime import date, datetime, timedelta, timezone

D = sys.argv[1]
TZ = timezone(timedelta(hours=7))  # Asia/Ho_Chi_Minh không có DST
STEP = 120  # giây mỗi mẫu


def rd(n):
    return list(csv.DictReader(open(f'{D}/{n}.csv')))


def day_epoch(d, h=0):
    return int(datetime(d.year, d.month, d.day, h, tzinfo=TZ).timestamp())


hr = [(int(r['ts']), int(r['bpm'])) for r in rd('hr') if 30 <= int(r['bpm']) <= 230]
TS = [t for t, _ in hr]
BPM = [b for _, b in hr]
sleeps = {date.fromisoformat(r['sleep_date']): (int(r['s_start']), int(r['s_end'])) for r in rd('sleeps')}
sleep_wins = sorted(sleeps.values())
sleep_starts = [w[0] for w in sleep_wins]
acts = [(int(r['start_ts']), int(r['start_ts']) + float(r['duration_seconds']) + 1800) for r in rd('activities')]
acts.sort()
strain = {date.fromisoformat(r['score_date']): r for r in rd('strain')}
garmin = {}
for r in rd('garmin_stress'):
    ks = ['avg_level', 'rest_ms', 'low_ms', 'medium_ms', 'high_ms', 'activity_ms', 'uncategorized_ms']
    if all(r[k] for k in ks):
        garmin[date.fromisoformat(r['day'])] = {k: int(r[k]) for k in ks}


def in_windows(t, wins, starts):
    i = bisect.bisect_right(starts, t) - 1
    return i >= 0 and t <= wins[i][1]


act_starts = [a[0] for a in acts]


def in_activity(t):
    # các buổi có thể chồng nhau: kiểm tra mọi buổi bắt đầu trong 6 giờ trước
    i = bisect.bisect_right(act_starts, t)
    for j in range(i - 1, -1, -1):
        if act_starts[j] < t - 6 * 3600:
            break
        if t <= acts[j][1]:
            return True
    return False


def smoothed(width):
    """Trung vị nhịp tim trong ±width giây (width=0: chính mẫu)."""
    if width == 0:
        return BPM[:]
    out = []
    lo = hi = 0
    n = len(TS)
    for i, t in enumerate(TS):
        while TS[lo] < t - width:
            lo += 1
        while hi < n and TS[hi] <= t + width:
            hi += 1
        out.append(st.median(BPM[lo:hi]))
    return out


SM = {1: smoothed(0), 5: smoothed(300)}
IN_SLEEP = [in_windows(t, sleep_wins, sleep_starts) for t in TS]
IN_ACT = [in_activity(t) for t in TS]


def window_physio(d):
    ws = sleeps[d][1] if d in sleeps else day_epoch(d, 4)
    we = sleeps[d + timedelta(days=1)][0] if (d + timedelta(days=1)) in sleeps else day_epoch(d + timedelta(days=1), 4)
    return ws, we


def window_calendar(d):
    return day_epoch(d), day_epoch(d + timedelta(days=1))


def score_day(d, win, p, awake_only):
    """Trả về dict: n mẫu theo lớp (rest/low/medium/high/activity), tổng S, số mẫu tính, độ phủ."""
    s = strain.get(d)
    if not s or not s['hr_rest']:
        return None
    hr_rest, hr_max = float(s['hr_rest']), float(s['hr_max'])
    ws, we = win
    i0, i1 = bisect.bisect_left(TS, ws), bisect.bisect_left(TS, we)
    cnt = {'rest': 0, 'low': 0, 'medium': 0, 'high': 0, 'activity': 0}
    ssum = 0.0
    nscored = 0
    n = 0
    sm = SM[p['smooth']]
    for i in range(i0, i1):
        n += 1
        x = max(0.0, min(1.0, (sm[i] - hr_rest) / (hr_max - hr_rest)))
        if IN_SLEEP[i]:
            if awake_only:
                continue
            awake = False
        else:
            awake = True
            if IN_ACT[i] or x >= p['thr']:
                cnt['activity'] += 1
                continue
        S = 100 * max(0.0, min(1.0, (x - p['x0']) / (p['x1'] - p['x0'])))
        ssum += S
        nscored += 1
        cnt['rest' if S <= 25 else 'low' if S <= 50 else 'medium' if S <= 75 else 'high'] += 1
    return {'cnt': cnt, 'ssum': ssum, 'nscored': nscored, 'n': n, 'cover': n * STEP / (we - ws)}


def ranks(v):
    order = sorted(range(len(v)), key=lambda i: v[i])
    r = [0.0] * len(v)
    i = 0
    while i < len(v):
        j = i
        while j + 1 < len(v) and v[order[j + 1]] == v[order[i]]:
            j += 1
        for k in range(i, j + 1):
            r[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return r


def spearman(a, b):
    ra, rb = ranks(a), ranks(b)
    ma, mb = st.mean(ra), st.mean(rb)
    num = sum((x - ma) * (y - mb) for x, y in zip(ra, rb))
    den = (sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb)) ** .5
    return num / den


BANDS = ['rest', 'low', 'medium', 'high', 'activity']
GKEY = {'rest': 'rest_ms', 'low': 'low_ms', 'medium': 'medium_ms', 'high': 'high_ms', 'activity': 'activity_ms'}
MIN_COVER = 0.60


def evaluate(p, part=None):
    days = sorted(garmin)
    rows = []
    for d in days:
        a = score_day(d, window_physio(d), p, awake_only=True)
        b = score_day(d, window_calendar(d), p, awake_only=False)
        if not a or not b or a['nscored'] == 0 or b['nscored'] == 0:
            continue
        if a['cover'] < MIN_COVER or b['cover'] < MIN_COVER:
            continue
        rows.append((d, a, b))
    if part is not None:  # nửa đầu (0) hoặc nửa sau (1) của các ngày dùng được
        h = len(rows) // 2
        rows = rows[:h] if part == 0 else rows[h:]
    g_avg = [garmin[d]['avg_level'] for d, _, _ in rows]
    k_awake = [a['ssum'] / a['nscored'] for _, a, _ in rows]
    k_24 = [b['ssum'] / b['nscored'] for _, _, b in rows]
    res = {
        'n': len(rows),
        'rho_awake': spearman(k_awake, g_avg), 'rho_24': spearman(k_24, g_avg),
        'mae_awake': st.mean(abs(x - y) for x, y in zip(k_awake, g_avg)),
        'mae_24': st.mean(abs(x - y) for x, y in zip(k_24, g_avg)),
        'bias_24': st.mean(x - y for x, y in zip(k_24, g_avg)),
        'bias_awake': st.mean(x - y for x, y in zip(k_awake, g_avg)),
        'mean_k_24': st.mean(k_24), 'mean_k_awake': st.mean(k_awake), 'mean_g': st.mean(g_avg),
        'band': {},
    }
    for band in BANDS:
        kk = [b['cnt'][band] * STEP / 86400 * 100 for _, _, b in rows]
        gg = [garmin[d][GKEY[band]] / 86400000 * 100 for d, _, _ in rows]
        res['band'][band] = {
            'k': st.mean(kk), 'g': st.mean(gg), 'diff': st.mean(x - y for x, y in zip(kk, gg)),
            'mad': st.mean(abs(x - y) for x, y in zip(kk, gg)),
        }
    return res, rows


def label(p):
    return f"x0={p['x0']:.2f} x1={p['x1']:.2f} thr={p['thr']:.2f} smooth={p['smooth']}"


def table(named):
    print('| Phương án | n | Spearman 24g | Spearman thức | MAE 24g | MAE thức | Chênh TB 24g | Chênh dải cao (TB, tuyệt đối/ngày) |')
    print('|---|---|---|---|---|---|---|---|')
    for name, p in named:
        r, _ = evaluate(p)
        h = r['band']['high']
        print(f"| {name} | {r['n']} | {r['rho_24']:.3f} | {r['rho_awake']:.3f} | {r['mae_24']:.1f} | {r['mae_awake']:.1f} | "
              f"{r['bias_24']:+.1f} | {h['diff']:+.1f} / {h['mad']:.1f} |")


def band_table(named):
    print('| Phương án | Dải | Kinetiq % | Garmin % | Chênh TB (điểm %) | Chênh tuyệt đối/ngày |')
    print('|---|---|---|---|---|---|')
    for name, p in named:
        r, _ = evaluate(p)
        for band in BANDS:
            b = r['band'][band]
            print(f"| {name} | {band} | {b['k']:.1f} | {b['g']:.1f} | {b['diff']:+.1f} | {b['mad']:.1f} |")
        # không đo: phần còn lại của 24g
        k_unc = 100 - sum(r['band'][b]['k'] for b in BANDS)
        g_unc = 100 - sum(r['band'][b]['g'] for b in BANDS)
        print(f"| {name} | không đo | {k_unc:.1f} | {g_unc:.1f} | {k_unc - g_unc:+.1f} | |")


NAMED = [
    ('A0 spec hiện tại (thr 0,30; x1 0,26)', dict(x0=.04, x1=.26, thr=.30, smooth=5)),
    ('A1 thr 0,20; x1 0,26', dict(x0=.04, x1=.26, thr=.20, smooth=5)),
    ('A2 thr 0,20; x1 0,18', dict(x0=.04, x1=.18, thr=.20, smooth=5)),
    ('A3 thr 0,20; x1 0,16', dict(x0=.04, x1=.16, thr=.20, smooth=5)),
    ('A6 thr 0,25; x1 0,26', dict(x0=.04, x1=.26, thr=.25, smooth=5)),
    ('A7 thr 0,20; x1 0,22', dict(x0=.04, x1=.22, thr=.20, smooth=5)),
    ('A4 thr 0,20; x1 0,18; không làm mượt', dict(x0=.04, x1=.18, thr=.20, smooth=1)),
    ('A5 thr 0,30; x1 0,26; không làm mượt', dict(x0=.04, x1=.26, thr=.30, smooth=1)),
]

if __name__ == '__main__':
    r0, rows0 = evaluate(NAMED[0][1])
    print(f'Ngày Garmin có đủ số liệu stress: {len(garmin)}; ngày dùng được (có hr_rest, độ phủ >= {MIN_COVER:.0%}): {r0["n"]}')
    print(f"Trung bình avgLevel Garmin: {r0['mean_g']:.1f}; mẫu nhịp tim: {len(TS)}; mẫu trong giấc ngủ: {sum(IN_SLEEP)}; mẫu trong/sau buổi tập: {sum(IN_ACT)}")
    print('\n## Phương án chính\n')
    table(NAMED)
    print('\n## Thời gian theo dải, ngày lịch 24 giờ (cùng cách Garmin)\n')
    band_table(NAMED)

    print('\n## Ổn định theo nửa mẫu (Spearman thức / 24g)\n')
    print('| Phương án | Nửa đầu | Nửa sau |')
    print('|---|---|---|')
    for name, p in NAMED:
        a, _ = evaluate(p, 0)
        b, _ = evaluate(p, 1)
        print(f"| {name} | {a['rho_awake']:.3f} / {a['rho_24']:.3f} (n={a['n']}) | {b['rho_awake']:.3f} / {b['rho_24']:.3f} (n={b['n']}) |")

    # lưới khám phá
    grid = []
    for x0, x1, thr, sm in itertools.product([0.0, .02, .04, .06, .08, .10], [.14, .16, .18, .20, .22, .26, .30], [.20, .25, .30], [1, 5]):
        if x1 <= x0 + .04:
            continue
        p = dict(x0=x0, x1=x1, thr=thr, smooth=sm)
        r, _ = evaluate(p)
        grid.append((p, r))
    print(f'\n## Lưới khám phá ({len(grid)} tổ hợp, cùng các ngày dùng được, dễ khớp quá mức)\n')
    ok = [(p, r) for p, r in grid if abs(r['band']['high']['diff']) <= 10 and r['band']['high']['mad'] <= 10]
    print(f'Tổ hợp có chênh dải cao (trung bình và tuyệt đối/ngày) <= 10 điểm %: {len(ok)}/{len(grid)}')
    print(f"Tổ hợp có Spearman 24g >= 0,60: {sum(r['rho_24'] >= .6 for _, r in grid)}; Spearman thức >= 0,60: {sum(r['rho_awake'] >= .6 for _, r in grid)}")
    print('\nTop 8 theo Spearman 24g (mọi tổ hợp):\n')
    print('| Tham số | Spearman 24g | Spearman thức | MAE 24g | Chênh TB cao | Chênh tuyệt đối cao |')
    print('|---|---|---|---|---|---|')
    for p, r in sorted(grid, key=lambda x: -x[1]['rho_24'])[:8]:
        print(f"| {label(p)} | {r['rho_24']:.3f} | {r['rho_awake']:.3f} | {r['mae_24']:.1f} | {r['band']['high']['diff']:+.1f} | {r['band']['high']['mad']:.1f} |")
    print('\nTop 8 theo Spearman thức (mọi tổ hợp):\n')
    print('| Tham số | Spearman thức | Spearman 24g | MAE thức | Chênh TB cao | Chênh tuyệt đối cao |')
    print('|---|---|---|---|---|---|')
    for p, r in sorted(grid, key=lambda x: -x[1]['rho_awake'])[:8]:
        print(f"| {label(p)} | {r['rho_awake']:.3f} | {r['rho_24']:.3f} | {r['mae_awake']:.1f} | {r['band']['high']['diff']:+.1f} | {r['band']['high']['mad']:.1f} |")
    print('\nTop 8 theo Spearman 24g trong số tổ hợp đạt chênh dải cao <= 10:\n')
    print('| Tham số | Spearman 24g | Spearman thức | MAE 24g | Chênh TB cao | Chênh tuyệt đối cao |')
    print('|---|---|---|---|---|---|')
    for p, r in sorted(ok, key=lambda x: -x[1]['rho_24'])[:8]:
        print(f"| {label(p)} | {r['rho_24']:.3f} | {r['rho_awake']:.3f} | {r['mae_24']:.1f} | {r['band']['high']['diff']:+.1f} | {r['band']['high']['mad']:.1f} |")

    for thr in (.20, .25):
        sub = [(p, r) for p, r in grid if p['thr'] == thr and abs(r['band']['high']['diff']) <= 10 and r['band']['high']['mad'] <= 10 and r['band']['high']['k'] >= 1]
        print(f'\nTop 6 theo Spearman thức với ngưỡng vận động {thr:.2f}, dải cao >= 1% thời gian và chênh dải cao <= 10 ({len(sub)} tổ hợp):\n')
        print('| Tham số | Spearman thức | Spearman 24g | MAE thức | Dải cao Kinetiq % | Chênh TB cao | Chênh tuyệt đối cao |')
        print('|---|---|---|---|---|---|---|')
        for p, r in sorted(sub, key=lambda x: -x[1]['rho_awake'])[:6]:
            print(f"| {label(p)} | {r['rho_awake']:.3f} | {r['rho_24']:.3f} | {r['mae_awake']:.1f} | {r['band']['high']['k']:.1f} | {r['band']['high']['diff']:+.1f} | {r['band']['high']['mad']:.1f} |")
