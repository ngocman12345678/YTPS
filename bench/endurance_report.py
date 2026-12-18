"""Summarize the 600s foreground/companion test on macOS or Windows."""
from pathlib import Path
from statistics import median
from decimal import Decimal, ROUND_HALF_UP
from math import ceil
import argparse,csv,html,json
from collections import Counter

def num(x):
    if x is None:return '—'
    return str(Decimal(str(round(x,7))).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)).replace('.',',')

def describe(values):
    if not values:return [0,None,None,None]
    return [len(values),median(values),sorted(values)[ceil(len(values)*.95)-1],max(values)]

def read(path,windows=False):
    data=[json.loads(line) for line in path.open(encoding='utf8') if line.strip()]
    events=[e for r in data for e in r['events']]
    def labels(label):return [e for e in events if e.get('label')==label]
    if not labels('pass') or not labels('end') or labels('end')[0]['elapsed']<600:
        raise ValueError('Bài thử chưa kết thúc đủ 600 giây.')
    setup=labels('setup')
    if {e['index'] for e in setup}!=set(range(16)):raise ValueError('Thiếu tab chuẩn bị.')
    if any(e.get('n')!=16 for e in labels('switch')+labels('settled')+labels('end')):
        raise ValueError('Số tab không ổn định.')
    stamp=labels('begin')[0]['stamp']
    rows=[];mode='change';recording=False
    for r in data:
        for e in r['events']:
            tag=e.get('label')
            if tag=='begin':
                recording=True
                t0=r['s']
            elif tag=='end':recording=False
            elif tag=='switch':mode='change'
            elif tag=='settled':
                mode=('video' if not e['listening'] else
                    {0:'facebook',1:'github'}.get(e['index'],'wiki'))
        if not recording:continue
        s=round(r['s']-t0,3)
        if s>600:continue
        mem=r['processes']
        mb=r['mb']
        complete=bool(mb) and (windows or all(any(k in p for p in mem)
                             for k in ['FeatherTube','WebContent','GPU','Networking']))
        if not complete:mb=None
        rows.append([s,mode,mb,len(mem)])
    samples=[e for e in events if 'paused' in e and 0<=e['stamp']-stamp<600000]
    advancing=sum(b.get('frames',0)>a.get('frames',0) and b.get('position',0)>a.get('position',0)
                  for a,b in zip(samples,samples[1:]))
    positions=sum(b.get('position',0)>a.get('position',0) for a,b in zip(samples,samples[1:]))
    resets=sum(b.get('frames',0)<a.get('frames',0) and b.get('height')!=a.get('height') for a,b in zip(samples,samples[1:]))
    frozen=0
    start=None
    for a,b in zip(samples,samples[1:]):
        if b.get('position',0)<=a.get('position',0):
            if start is None:start=a['stamp']
            frozen=max(frozen,(b['stamp']-start)/1000)
        else:start=None
    span=samples[-1]['position']-samples[0]['position'] if samples else 0
    faults=sum(bool(e.get('paused') or e.get('error') or e.get('ad') or (e.get('ready') or 0)<3)for e in samples)
    quality=labels('quality')
    scroll=labels('scroll')
    stats={}
    for mode in ['all','video','facebook','github','wiki','change','music']:
        vals=[r[2] for r in rows if r[2] and (mode=='all' or mode==r[1] or mode=='music' and r[1] in ('facebook','github','wiki'))]
        stats[mode]=describe(vals)
    def delays(up):
        return [e['ms']/1000 for e in quality if e['listening']!=up and e['ok']]
    summary=dict(duration=labels('end')[0]['elapsed'],lastSample=rows[-1][0],tabs=len(setup),rows=len(rows),
                 maxGap=max(b[0]-a[0]for a,b in zip(rows,rows[1:])),
                 stats=stats,steps=len(labels('settled')),errors=len(labels('page-error')),samples=len(samples),
                 advancing=advancing,positions=positions,maxFrozen=frozen,videoSeconds=round(span,3),resets=resets,faults=faults,resolutions=dict(Counter(e.get('height')for e in samples)),
                 up=delays(True),down=delays(False),restored=labels('restored')[-1]['ok'],
                 correct=sum(e['y']==e['goal']==e.get('stored') for e in scroll),
                 under=sum(0<(r[2] or 0)<200 for r in rows))
    return rows,summary,quality,scroll

NAMES={'all':'Toàn lượt','video':'YouTube toàn cửa sổ','facebook':'Phát nền + Facebook','github':'Phát nền + GitHub',
       'wiki':'Phát nền + Wikipedia','music':'Tất cả lượt phát nền','change':'Chuyển chế độ hoặc tải trang'}
def report(path,windows=False):
    rows,s,q,scroll=read(path,windows)
    print(json.dumps(s,ensure_ascii=False))
    path.with_suffix('.summary.json').write_text(json.dumps(s,indent=2),encoding='utf8')
    with path.with_suffix('.csv').open('w',encoding='utf-8-sig') as out:
        w=csv.writer(out);w.writerow(['Giây','Chế độ','RAM (MB)','Số tiến trình'])
        for t,mode,mb,count in rows:w.writerow([t,NAMES[mode],mb,count])
    def table(head,body):
        def cells(data,tag):return '<tr>'+''.join('<'+tag+'>'+html.escape(str(x))+'</'+tag+'>'for x in data)+'</tr>'
        return '<div class="wrap"><table><thead>'+cells(head,'th')+'</thead><tbody>'+''.join(cells(row,'td') for row in body)+'</tbody></table></div>'
    stats=s['stats']
    memory=table(['Chế độ','Mẫu','Trung vị','P95','Cao nhất'],[[NAMES[k],v[0],*map(num,v[1:])]for k,v in stats.items()])
    timings=table(['Giây','Chế độ','Độ cao video','Xác nhận sau'],[
        [num(e['elapsed']), 'phát nền khi duyệt web' if e['listening'] else 'Video',str(e['h'])+'p',num(e['ms']/1000)+' s' if e['ok']else 'Quá hạn']for e in q])
    restore=table(['Tab','Mục tiêu (px)','Đã lưu (px)','Khi quay lại (px)'],[
        [e['index']+1,e['goal'],e.get('stored','—'),e['y']]for e in scroll])
    platform='Windows x64 · Private working set' if windows else 'macOS · Physical footprint'
    top=ceil(stats['all'][-1]/50)*50
    def metric(seq):return num(median(seq))+' s' if seq else '—'
    chart=json.dumps({'samples':rows,'modes':NAMES,'top':top},ensure_ascii=False)
    template=Path(__file__).with_name('endurance.html').read_text(encoding='utf8')
    args=dict(platform=platform,chart=chart,memory=memory,timings=timings,restore=restore,
              peak=num(stats['all'][-1]),median=num(stats['all'][1]),under=s['under'],valid=stats['all'][0],
              total=s['rows'],scroll=s['correct'],up=metric(s['up']),down=metric(s['down']),
              switches=len(s['up'])+len(s['down']),errors=s['errors'],n=s['samples'],frames=s['advancing'],
              frozen=num(s['maxFrozen']),span=num(s['videoSeconds']),pairs=s['samples']-1,positions=s['positions'],resets=s['resets'],faults=s['faults'],gap=num(s['maxGap']),duration=num(s['duration']),
              csv=html.escape(path.with_suffix('.csv').name,quote=True),log=html.escape(path.name,quote=True))
    args['health']=('Không ghi nhận mẫu đứng hình liên tiếp.' if s['maxFrozen']==0 and s['samples'] else 'Khoảng dài nhất ghi nhận vị trí không tiến là '+num(s['maxFrozen'])+' giây.')
    for key,value in args.items():template=template.replace('__'+key+'__',str(value))
    path.with_suffix('.html').write_text(template,encoding='utf8')
if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('file',type=Path)
    cli.add_argument('--windows',action='store_true')
    args=cli.parse_args()
    report(args.file,args.windows)
