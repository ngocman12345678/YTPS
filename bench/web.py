"""macOS smoke test. Instrument a temporary copy, leaving the signed app intact."""
from pathlib import Path
import subprocess as sp,sys,json,time,os,tempfile
from mac import measure,processes
import signal
app=Path(sys.argv[1]).resolve()
mode=sys.argv[3] if len(sys.argv)>3 else '--web'
live=mode in ('--keep','--discard')
navigation=mode in ('--navigate-normal','--navigate-ultra')
if navigation:mode=mode.replace('--navigate-','--')
if not live and mode not in ('--web','--normal','--ultra'):raise SystemExit('Use --keep, --discard, --web, --normal, --ultra, --navigate-normal or --navigate-ultra')
with tempfile.TemporaryDirectory() as tmp, Path(sys.argv[2]).open('x') as out:
    root=Path(tmp).resolve()/'Feather Tube.app'
    sp.run(['ditto',app,root],check=True)
    ui=root/'Contents/Resources/index.html'
    driver=Path(__file__).with_name('live_tabs.js' if live else 'web.js' if mode=='--web' else 'ultra.js')
    ui.write_text(ui.read_text()+'<script>window.ftLiveTabs='+json.dumps(mode=='--keep')+';window.ftMeasureNavigation='+json.dumps(navigation)+';window.ftMeasureUltra='+json.dumps(mode=='--ultra')+';'+driver.read_text()+'</script>')
    sp.run(['codesign','-f','-s','-',root],check=True)
    exe=str(root/'Contents/MacOS/FeatherTube')
    logPath=Path(tmp)/'stats.log'
    with logPath.open('w+b') as log:
        sp.run(['open','-g','-n','--stdout',str(logPath),str(root),'--args','--probe','--web-test'],check=True)
        for _ in range(60):
            found=[n for n,path in processes().items() if path==exe]
            if len(found)==1:break
            time.sleep(.2)
        pid,=found
        t=time.monotonic()
        offset=0
        try:
            while processes().get(pid)==exe and time.monotonic()-t<420:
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
                        print(e['phase'],e['label'],e['info'],total,e.get('position'),e.get('resume'),flush=True)
                        if e['label']=='pass':sys.exit(0)
                        if e['label'].startswith('fail'):sys.exit(1)
            raise RuntimeError("Test interrupted")
        finally:
            if processes().get(pid)==exe:os.kill(pid,signal.SIGTERM)
