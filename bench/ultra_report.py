"""Summarize complete Feather Tube --normal / --ultra public Facebook runs."""
import json
import sys
from pathlib import Path
from statistics import mean

PHASES = ('home','reel','parked','facebook','closed')

def read(path):
    rows = {}
    active = mode = None
    passed = False
    peak = 0
    checks = []
    for line in path.read_text(encoding='utf-8').splitlines():
        row = json.loads(line)
        for e in row['events']:
            if 'siteOK' in e:
                checks.append((e['ticket'], e['siteOK'], e['login']))
            if 'label' not in e:
                continue
            mode = mode or e['info']
            if mode != e['info'] or e['label'].startswith('fail'):
                raise ValueError(f'{path}: {e}')
            active = e['phase'] if e['label']=='ready' else None
            passed = e['label']=='pass'
        if row['mb'] and row['processes']:
            peak = max(peak, row['mb'])
            if active:
                rows.setdefault(active,[]).append(row)
    nav = 'github' in rows
    phases = ('home','github','facebook','closed') if nav else PHASES
    if not passed or mode not in ('normal','ultra') or tuple(rows) != phases:
        raise ValueError(f'{path}: incomplete run')
    values = [mean(r['mb'] for r in samples[-5:]) for samples in rows.values()]
    print(f'{path.name} {mode}', *(f'{k}={v:.2f}' for k,v in zip((*phases,'peak'),[*values,peak])))
    shell = {k for k in rows['home'][-1]['processes'] if 'WebContent' in k}
    if shell:
        # Infer page processes by excluding those already running at startup.
        def pages(row):
            return {k for k in row['processes'] if 'WebContent' in k} - shell
        for phase, after in [('github','facebook') if nav else ('reel','parked'), ('facebook','closed')]:
            samples = rows[phase][-5:]
            extra = set().union(*(pages(r) for r in samples))
            mb = mean(sum(r['processes'][k] for k in pages(r)) for r in samples)/1e6
            kept = len(extra & pages(rows[after][-1]))
            print(f'  {phase} additional WebContent {mb:.2f} MB, {kept}/{len(extra)} PID remaining at {after}')
        print('  page checks (ticket, siteOK, login form)',checks)
    return (phases,mode), [*values,peak]

if __name__=='__main__':
    if len(sys.argv)<2:
        raise SystemExit('Usage: python ultra_report.py RUN.jsonl [RUN.jsonl ...]')
    groups = {}
    print('MB, mean of last 5 available samples per phase')
    for name in sys.argv[1:]:
        key, data = read(Path(name))
        groups.setdefault(key,[]).append(data)
    for (phases,key), runs in groups.items():
        print(key,len(runs),'runs:',*(f'{p}={mean(v):.2f}' for p,v in zip((*phases,'peak'),zip(*runs))))
