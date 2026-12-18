"""Run on macOS. Measure only the newly launched Feather Tube and its WebKit helpers."""
import ctypes as C, signal, json, time, tempfile, os, subprocess, sys, re
from pathlib import Path
from datetime import datetime,timezone

lib=C.CDLL(None)
def processes():
    snapshot=subprocess.check_output(['ps','-axo','pid=,comm='],text=True)
    return {int(pid):path for pid,path in (line.strip().split(None,1) for line in snapshot.splitlines() if len(line.strip().split(None,1))==2)}

def measure(pid,exe):
    procs=processes()
    if procs.get(pid)!=exe:raise RuntimeError('Window closed')
    data={}
    for p,path in procs.items():
        if p!=pid and not ('com.apple.WebKit.' in path and lib.responsibility_get_pid_responsible_for_pid(p)==pid):continue
        b=(C.c_uint64*128)()
        if lib.proc_pid_rusage(p,2,b)!=0 or b[9]==0:return {}
        data[str(p)+' '+path.split('/')[-1]]=b[9]
    return data

def run(app,file,video,duration,floating=False,compact=False):
    if not re.fullmatch(r'[-\w]{11}',video,re.ASCII) or duration<1:raise ValueError('Invalid video ID or duration')
    with tempfile.TemporaryDirectory() as tmp, file.open('x') as out:
        # Launch an isolated copy so an existing user session cannot be measured or stopped.
        root=Path(tmp).resolve()
        copy=root/'Feather Tube.app'
        subprocess.run(['ditto',str(app),str(copy)],check=True)
        exe=str(copy/'Contents/MacOS/FeatherTube')
        before=set(processes())
        log=root/'playback.jsonl'
        log.touch()
        subprocess.run(['open','-g','-n','--stdout',str(log),str(copy),'--args','--probe',*(['--floating'] if floating else []),*(['--compact'] if compact else []),video],check=True)
        for _ in range(70):
            found=[p for p,path in processes().items() if p not in before and path==exe]
            if len(found)==1:break
            time.sleep(.15)
        pid,=found
        print('Measurement PID',pid,flush=True)
        launch=time.monotonic()
        start=None
        prev=None
        n=0
        try:
            with log.open() as src:
                while True:
                    now=time.monotonic()
                    lines=src.readlines()
                    for line in reversed(lines):
                        try:stats=json.loads(line)
                        except ValueError:continue
                        if isinstance(stats,dict) and 'stamp' in stats:break
                    else:stats={}
                    fresh=0<=time.time()-stats.get('stamp',0)/1000<6
                    t=stats.get('position',0) or 0
                    playing=fresh and prev!=None and .1<t-prev<14 and stats.get('paused')==False and stats.get('ready',0)>=3 and not stats.get('ad') and not stats.get('error')
                    hd=playing and (stats.get('width'),stats.get('height'))==(1920,1080)
                    if fresh:prev=t
                    if hd and start==None:start=now
                    memory=measure(pid,exe)
                    complete=all(any(name in key for key in memory) for name in ('FeatherTube','WebContent','GPU','Networking'))
                    sec=round(now-start,3) if start!=None else None
                    record=dict(utc=datetime.now(timezone.utc).isoformat(),elapsed=sec,floating=floating,compact=compact,video=video,stats=stats,hd=hd,complete=complete,bytes=sum(memory.values()),processes=memory)
                    print(json.dumps(record,separators=(',',':')),file=out,flush=True)
                    if n%12==0 or n<4:print(sec,t,hd,round(record['bytes']/1e6,2),flush=True)
                    if sec!=None and sec>=duration:break
                    if start==None and now-launch>90:raise RuntimeError('No 1080p playback')
                    n+=1
                    time.sleep(max(0.1,(start+5*round((now-start)/5+1) if start!=None else now+4)-time.monotonic()))
        finally:
            if processes().get(pid)==exe:os.kill(pid,signal.SIGTERM)
if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('app',type=Path)
    parser.add_argument('dest',type=Path)
    parser.add_argument('video',nargs='?',default='XKHEtdqhLK8')
    parser.add_argument('seconds',nargs='?',type=int,default=600)
    size=parser.add_mutually_exclusive_group()
    size.add_argument('--floating',action='store_true')
    size.add_argument('--compact',action='store_true')
    args=parser.parse_args()
    run(args.app.resolve(),args.dest,args.video,args.seconds,args.floating,args.compact)
