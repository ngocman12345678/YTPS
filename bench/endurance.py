"""macOS 16-tab endurance test. Instrument a temporary copy, leaving the signed app intact."""
from pathlib import Path
import subprocess as sp,sys,json,time,os,tempfile
from mac import measure,processes
import signal
app=Path(sys.argv[1]).resolve()
flags=set(sys.argv[3:])
if flags-{'--retained','--quick','--attached','--signed-hd','--check-fb','--full-web','--twenty'} or (flags and '--retained' not in flags):
    raise SystemExit('Use --retained [--quick] [--attached]')
if flags & {'--check-fb','--full-web','--twenty'} and '--signed-hd' not in flags:
    raise SystemExit('Use --retained --signed-hd with --check-fb, --full-web or --twenty')
if '--attached' in flags and '--signed-hd' in flags:
    raise SystemExit('--attached is only for public-page tests')
driver=Path(__file__).with_name('signed.js' if '--signed-hd' in flags else 'retained.js' if flags else 'endurance.js')
options='window.ftTwenty='+json.dumps('--twenty' in flags)+';window.ftFullWeb='+json.dumps('--full-web' in flags)+';window.ftCheckFB='+json.dumps('--check-fb' in flags)+';window.ftQuick='+json.dumps('--quick' in flags)+';window.ftAttached='+json.dumps('--attached' in flags)+';'
with tempfile.TemporaryDirectory() as tmp, Path(sys.argv[2]).open('x') as out:
    root=Path(tmp).resolve()/'Feather Tube.app'
    sp.run(['ditto',app,root],check=True)
    ui=root/'Contents/Resources/index.html'
    ui.write_text(ui.read_text()+'<script>'+options+driver.read_text()+'</script>')
    sp.run(['codesign','-f','-s','-',root],check=True)
    exe=str(root/'Contents/MacOS/FeatherTube')
    logPath=Path(tmp)/'stats.log'
    with logPath.open('w+b') as log:
        sp.run(['open','-g','-n','--stdout',str(logPath),str(root),'--args','--probe',*sorted(flags),'--web-test'],check=True)
        for _ in range(60):
            found=[n for n,path in processes().items() if path==exe]
            if len(found)==1:break
            time.sleep(.2)
        pid,=found
        t=time.monotonic()
        offset=0
        try:
            while processes().get(pid)==exe and time.monotonic()-t<1240:
                time.sleep(1)
                events=[]
                for line in os.pread(log.fileno(),100000,offset).splitlines(keepends=True):
                    if not line.endswith(b'\n'):break
                    offset+=len(line)
                    try:r=json.loads(line)
                    except ValueError:continue
                    events.append(r)
                mem=measure(pid,exe)
                total=round(sum(mem.values())/1e6,2) if mem else None
                print(json.dumps(dict(s=round(time.monotonic()-t,2),events=events,mb=total,processes=mem)),file=out,flush=True)
                for e in events:
                    if 'label' in e:
                        print(e['label'],e.get('index'),e.get('ok',e.get('h')),e.get('error',''),e.get('ms',e.get('elapsed')),total,flush=True)
                        if e['label']=='pass':sys.exit(0)
                        if e['label'].startswith('fail'):sys.exit(1)
            raise RuntimeError("Test interrupted")
        finally:
            if processes().get(pid)==exe:os.kill(pid,signal.SIGTERM)
