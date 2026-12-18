"""Switch 20 times, confirming a matching video, frames advancing at 1080p and one player.
Run with Python 3.10+, beside mac.py or windows.py. No control of an existing app instance.
"""
import json, time, os, sys, subprocess as sp, tempfile, statistics, csv
from pathlib import Path
from datetime import datetime, timezone

def summarize(path):
    rows=[json.loads(line) for line in path.read_text().splitlines() if line]
    results=[r for r in rows if r.get('event')=='result']
    switches=[r for r in results if r['step']>0]
    memory=[r for r in rows if r['event']=='memory' and r['complete'] and 0<=r['step']<=20]
    done=[r for r in rows if r['event']=='done']
    def valid(r):
        return r['ok'] and r['video']==r['actual'] and r['peakFrames']==1 and r.get('width')==1920 and r.get('height')==1080 and not r['error']
    good=[r for r in switches if valid(r)]
    data=dict(switches=len(switches),confirmed=len(good),launch=bool(results and valid(results[0])),
              reused=sum(r['reused'] for r in switches),retried=sum(r['retried'] for r in switches),
              released=bool(done and done[-1]['iframes']==0),
              failures=[r['step'] for r in results if not valid(r)],
              max_iframes=max([r['peakFrames'] for r in results] or [0]))
    if good:
        data.update(median_s=round(statistics.median(r['ms'] for r in good)/1000,2),
                    max_s=round(max(r['ms'] for r in good)/1000,2))
    if memory:
        data.update(peak_mb=round(max(r['bytes'] for r in memory)/1e6,2),
                    max_processes=max(len(r['processes']) for r in memory))
    data['passed']=bool(data['released'] and len(good)==20 and data['launch'] and
                        [r['step'] for r in results]==list(range(21)))
    with path.with_suffix('.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.writer(f)
        w.writerow(['step','id','actual','confirmed_1080p','ms','iframe_count','reused','retried','peak_sample_MB','max_processes'])
        for r in results:
            group=[m for m in memory if m['step']==r['step']]
            w.writerow([r['step'],r['video'],r['actual'],valid(r),r['ms'],r['peakFrames'],r['reused'],r['retried'],
                       round(max(m['bytes'] for m in group)/1e6,2) if group else '',
                       max(len(m['processes']) for m in group) if group else ''])
    print(json.dumps(data),flush=True)
    return data

def run(app,dest):
    mac=sys.platform=='darwin'
    if mac:
        import mac as monitor
        exe=str(app/'Contents/MacOS/FeatherTube')
    elif sys.platform=='win32':
        import windows as monitor
        exe=str(app)
    else:
        raise SystemExit('Requires macOS or Windows.')
    with dest.open('x',encoding='utf8') as out,tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
        tmp=Path(d)
        env=dict(os.environ)
        log=tmp/'stdout.log'
        if not mac:env.update(TEMP=d,TMP=d,WEBVIEW2_USER_DATA_FOLDER=str(tmp/'profile'))
        if mac:
            # LaunchServices assigns WebKit helpers to the app's responsibility group.
            before=set(monitor.processes())
            log.touch()
            sp.run(['open','-g','-n','--stdout',str(log),str(app),'--args','--probe','--switch'],check=True)
            for _ in range(70):
                found=[p for p,path in monitor.processes().items() if p not in before and path==exe]
                if len(found)==1:break
                time.sleep(.15)
            pid,=found
        else:
            proc=sp.Popen([exe,'--probe','--switch'],env=env)
            pid=proc.pid
            log=tmp/f'FeatherTube-{pid}.jsonl'
        def write(row):
            row['utc']=datetime.now(timezone.utc).isoformat()
            print(json.dumps(row,separators=(',',':')),file=out,flush=True)
        end=time.monotonic()+440
        step=-1
        offset=0
        finished=False
        try:
            while time.monotonic()<end:
                if not mac and proc.poll() is not None:raise RuntimeError('App closed')
                if log.exists():
                    with log.open('rb') as source:
                        source.seek(offset)
                        for line in source:
                            if not line.endswith(b'\n'):break
                            offset+=len(line)
                            try:r=json.loads(line)
                            except ValueError:continue
                            if r.get('event') not in ('start','result','done'):continue
                            step=r['step']
                            write(r)
                            if r['event']=='result':print(step,r['actual'],r['ok'],r['ms'],flush=True)
                            if r['event']=='done':
                                finished=True
                                end=time.monotonic()+5
                if mac:
                    mem=monitor.measure(pid,exe)
                    complete=all(any(n in k for k in mem) for n in ('FeatherTube','WebContent','GPU','Networking'))
                else:
                    mem,complete=monitor.measure(pid)
                write(dict(event='memory',step=step,processes=mem,bytes=sum(mem.values()),complete=complete))
                time.sleep(.45 if mac else .15)
        finally:
            if mac:
                if monitor.processes().get(pid)==exe:os.kill(pid,monitor.signal.SIGTERM)
            elif proc.poll() is None:
                proc.terminate()
                proc.wait(timeout=10)
        if not finished:print('Incomplete run',flush=True)
    return summarize(dest)

if __name__=='__main__':
    if len(sys.argv)!=3:raise SystemExit('python3 bench/switch.py APP LOG.jsonl')
    report=run(Path(sys.argv[1]).resolve(),Path(sys.argv[2]))
    if not report['passed']:sys.exit(1)

