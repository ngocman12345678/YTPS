"""Run py windows.py path/to/FeatherTube.exe results.jsonl [--jitless | --standard]."""
from datetime import datetime,timezone
import subprocess as sp
import os,sys,json,time,tempfile
from pathlib import Path

def measure(pid):
    command = """
    $ErrorActionPreference='Stop'
    $tree=Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'"
    $group=@([int]ROOT)
    for($i=0;$i -lt 8;$i++){
      $next=@($tree | Where-Object {$_.ParentProcessId -in $group -and $_.ProcessId -notin $group} | ForEach-Object {[int]$_.ProcessId})
      if(!$next.Count){break}
      $group+=$next
    }
    $usage=@(Get-CimInstance Win32_PerfRawData_PerfProc_Process | Where-Object {$_.IDProcess -in $group} | Select-Object IDProcess,WorkingSetPrivate,Name)
    @{count=$group.Count;usage=$usage} | ConvertTo-Json -Depth 4 -Compress
    """.replace('ROOT',str(pid))
    data=json.loads(sp.check_output(['powershell.exe','-NoProfile','-NonInteractive','-Command',command],timeout=15))
    mem={str(p['IDProcess'])+' '+p['Name']:int(p['WorkingSetPrivate']) for p in data['usage']}
    complete=all(mem.values()) and len(mem)==data['count'] and len(mem)>=4 and any(k.startswith(str(pid)+' ') for k in mem)
    return mem,complete

def run(exe,dest,options,duration=600):
    if duration<1:raise ValueError(duration)
    if not set(options)<={'--standard','--jitless','--floating','--compact'}:raise ValueError(options)
    with dest.open('x') as out,tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        env=dict(os.environ,TEMP=tmp,TMP=tmp,WEBVIEW2_USER_DATA_FOLDER=str(Path(tmp)/'profile'))
        proc=sp.Popen([str(exe),'--probe',*options],env=env)
        log=Path(tmp)/f'FeatherTube-{proc.pid}.jsonl'
        launch=time.monotonic()
        start=None
        prev=None
        try:
            while True:
                if proc.poll()!=None:raise RuntimeError('App exited')
                mem,complete=measure(proc.pid)
                now=time.monotonic()
                stats={}
                if log.exists():
                    with log.open('rb') as f:
                        f.seek(max(0,log.stat().st_size-4096))
                        for line in reversed(f.readlines()):
                            try:stats=json.loads(line)
                            except ValueError:continue
                            if isinstance(stats,dict) and 'stamp' in stats:break
                            stats={}
                fresh=0<=time.time()-stats.get('stamp',0)/1000<6
                pos=stats.get('position') or 0
                hd=bool(fresh and prev!=None and .1<pos-prev<14 and stats.get('paused')==False and
                    stats.get('ready',0)>=3 and not stats.get('ad') and not stats.get('error') and
                    (stats.get('width'),stats.get('height'))==(1920,1080))
                if fresh:prev=pos
                if hd and start==None:start=now
                sec=round(now-start,3) if start!=None else None
                record=dict(utc=datetime.now(timezone.utc).isoformat(),elapsed=sec,floating='--floating' in options,compact='--compact' in options,video='XKHEtdqhLK8',stats=stats,hd=hd,
                    complete=complete,bytes=sum(mem.values()),processes=mem)
                print(json.dumps(record,separators=(',',':')),file=out,flush=True)
                print(sec,pos,hd,round(record['bytes']/1e6,2),flush=True)
                if sec!=None and sec>=duration:break
                if start==None and now-launch>90:raise RuntimeError('No 1080p playback')
                time.sleep(max(.2,now+4-time.monotonic()))
        finally:
            if proc.poll()==None:proc.terminate();proc.wait(timeout=10)
if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('exe',type=Path)
    parser.add_argument('dest',type=Path)
    parser.add_argument('--seconds',type=int,default=600)
    size=parser.add_mutually_exclusive_group()
    size.add_argument('--floating',action='store_true')
    size.add_argument('--compact',action='store_true')
    modes=parser.add_mutually_exclusive_group()
    for mode in ('--standard','--jitless'):
        modes.add_argument(mode,action='store_const',dest='mode',const=mode)
    args=parser.parse_args()
    options=[args.mode] if args.mode else []
    if args.floating:options.append('--floating')
    if args.compact:options.append('--compact')
    run(args.exe.resolve(),args.dest,options,args.seconds)
