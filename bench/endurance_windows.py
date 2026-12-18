"""Measure the same public-site scenario with WebView2 private working sets."""
from pathlib import Path
import json, os, subprocess as sp, sys, tempfile, time
from windows import measure

def run(exe, dest, *flags):
    if set(flags)-{'--retained','--quick','--signed-hd','--full-web','--twenty'} or (flags and '--retained' not in flags):
        raise SystemExit('Use --retained [--quick]')
    if set(flags) & {'--full-web','--twenty'} and '--signed-hd' not in flags:
        raise SystemExit('Use --retained --signed-hd with --full-web or --twenty')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp, dest.open('x') as out:
        env=dict(os.environ,TEMP=tmp,TMP=tmp,WEBVIEW2_USER_DATA_FOLDER=str(Path(tmp)/'profile'))
        if '--signed-hd' in flags:
            # WebView2 must use Feather Tube's ordinary data directory to resolve the
            # existing Facebook profile. The shell and remaining pages use InPrivate.
            env.pop('WEBVIEW2_USER_DATA_FOLDER', None)
        proc=sp.Popen([str(exe),'--probe',*(flags or ['--endurance'])],env=env)
        log=Path(tmp)/f'FeatherTube-{proc.pid}.jsonl'
        t=time.monotonic()
        offset=0
        try:
            while proc.poll() is None and time.monotonic()-t<1240:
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
                    print(e['label'],e.get('index'),e.get('ms',e.get('elapsed')),e.get('error'),total,flush=True)
                    if e['label']=='pass':return
                    if e['label'].startswith('fail'):raise RuntimeError(e['label'])
            raise RuntimeError("Test interrupted")
        finally:
            if proc.poll() is None:proc.terminate();proc.wait(timeout=10)

if __name__=='__main__':
    run(Path(sys.argv[1]).resolve(),Path(sys.argv[2]),*sys.argv[3:])
