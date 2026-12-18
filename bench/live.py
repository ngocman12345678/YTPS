"""Display memory for a running Feather Tube session without launching an extra player."""
from pathlib import Path
import argparse, sys, time, subprocess

def display(rows, complete):
    print(time.strftime('%H:%M:%S'), '· MB', flush=True)
    for name, size in sorted(rows.items(),key=lambda pair:-pair[1]):
        print(f'{size/1e6:9.2f}  {name}')
    print(f'{sum(rows.values())/1e6:9.2f}  Tổng' if complete and rows else 'Thiếu dữ liệu tiến trình',flush=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pid',type=int,nargs='?')
    parser.add_argument('--once',action='store_true')
    args=parser.parse_args()
    if sys.platform=='darwin':
        from mac import processes,measure
        procs={pid:path for pid,path in processes().items() if path.endswith('/Feather Tube.app/Contents/MacOS/FeatherTube')}
    elif sys.platform=='win32':
        from windows import measure
        ids=subprocess.check_output(['powershell.exe','-NoProfile','-NonInteractive','-Command',
            "Get-Process -Name FeatherTube -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id"],text=True)
        procs={int(pid):None for pid in ids.split()}
    else:
        parser.error('Cần macOS hoặc Windows.')
    pid=args.pid or (next(iter(procs)) if len(procs)==1 else None)
    if pid not in procs:
        parser.error('Hãy mở Feather Tube và chọn PID. PID đang chạy '+str(list(procs)))
    while True:
        if sys.platform=='darwin':
            rows=measure(pid,procs[pid])
            complete=any('WebContent' in k for k in rows)
        else:
            rows,complete=measure(pid)
            if not any(k.lower().startswith(str(pid)+' feathertube') for k in rows):break
        display(rows,complete)
        if args.once:break
        time.sleep(5)

if __name__=='__main__':
    try:main()
    except KeyboardInterrupt:pass
    except RuntimeError as e:sys.exit(str(e))
