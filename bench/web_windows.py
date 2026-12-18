"""Measure the same public-site scenario with WebView2 private working sets."""
from pathlib import Path
import json, os, subprocess as sp, sys, tempfile, time
from windows import measure

def run(exe, dest, mode='--web'):
    if mode not in ('--keep','--discard','--web','--normal','--ultra','--navigate-normal','--navigate-ultra'):raise ValueError(mode)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp, dest.open('x') as out:
        env=dict(os.environ,TEMP=tmp,TMP=tmp,WEBVIEW2_USER_DATA_FOLDER=str(Path(tmp)/'profile'))
        proc=sp.Popen([str(exe),'--probe',mode],env=env)
        log=Path(tmp)/f'FeatherTube-{proc.pid}.jsonl'
        t=time.monotonic()
        offset=0
        try:
            while proc.poll() is None and time.monotonic()-t<420:
                time.sleep(1)
                mem,complete=measure(proc.pid)
                events=[]
                if log.exists():
                    with log.open('rb') as src:
                        src.seek(offset)
                        for line in src:
                            if not line.endswith(b'\n'):break
                            offset+=len(line)
                            try:events.append(json.loads(line))
                            except ValueError:continue
                total=round(sum(mem.values())/1e6,2) if complete else None
                print(json.dumps(dict(s=round(time.monotonic()-t,2),events=events,mb=total,processes=mem)),file=out,flush=True)
                for e in events:
                    if 'label' not in e:continue
                    print(e['phase'],e['label'],total,flush=True)
                    if e['label']=='pass':return
                    if e['label'].startswith('fail'):raise RuntimeError(e['label'])
            raise RuntimeError("Test interrupted")
        finally:
            if proc.poll() is None:proc.terminate();proc.wait(timeout=10)

if __name__=='__main__':
    run(Path(sys.argv[1]).resolve(),Path(sys.argv[2]),*sys.argv[3:])
