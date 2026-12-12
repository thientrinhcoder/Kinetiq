import csv, math, statistics as st, sys
S=lambda t: min(21, 6.5*math.log1p(t/25))
steps={r['d']:int(r['steps'] or 0) for r in csv.DictReader(open('steps.csv'))}
rows=[r for r in csv.DictReader(open('bt.csv')) if 'not_computable' not in r['flags']]
mism=[r['d'] for r in rows if abs(float(r['stored_trimp'])-float(r['t30']))>0.05]
print('ngày lệch TRIMP đã lưu vs t30:', len(mism), mism[:5])
def summ(sel,label):
    print(f'\n{label} (n={len(sel)})')
    for k,n in [('t30','0,30 hiện tại'),('t25','0,25'),('t20','0,20'),('tramp','dốc 0,20→0,30')]:
        v=[S(float(r[k])) for r in sel]; q=st.quantiles(v,n=4)
        print(f'  {n:16} trung vị {st.median(v):5.1f}  P25 {q[0]:4.1f}  P75 {q[2]:4.1f}  max {max(v):4.1f}  tỷ lệ trong 2–6: {sum(2<=x<6 for x in v)/len(v):.0%}')
rest=[r for r in rows if r['n_act']=='0']
summ(rest,'Ngày không tập')
print('  phút ở x 0,20–0,30 trung vị:', st.median(float(r['min_light']) for r in rest), '· bước trung vị:', st.median(steps.get(r['d'],0) for r in rest))
summ([r for r in rows if r['n_act']!='0'],'Ngày có tập')
# vài ngày mẫu
print('\nVí dụ ngày không tập: ngày, bước, Strain 0,30 → 0,25 → 0,20 → dốc')
for r in sorted(rest,key=lambda r:steps.get(r['d'],0))[::max(1,len(rest)//6)]:
    print(' ',r['d'],steps.get(r['d'],0),*(f"{S(float(r[k])):.1f}" for k in ['t30','t25','t20','tramp']))
