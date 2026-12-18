"""Display memory for a running Feather Tube session without launching an extra player."""
from contextlib import nullcontext
from pathlib import Path
import argparse, csv, sys, time, subprocess

def display(rows, complete):
    print(time.strftime('%H:%M:%S'), '· MB', flush=True)
    for name, size in sorted(rows.items(),key=lambda pair:-pair[1]):
        print(f'{size/1e6:9.2f}  {name}')
    print(f'{sum(rows.values())/1e6:9.2f}  Tổng' if complete and rows else 'Thiếu dữ liệu tiến trình',flush=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pid',type=int,nargs='?')
    duration=parser.add_mutually_exclusive_group()
    duration.add_argument('--once',action='store_true')
    duration.add_argument('--seconds',type=int,help='Thời gian theo dõi, tính bằng giây')
    parser.add_argument('--csv',type=Path,help='Tệp mới ghi RAM theo từng PID, không ghi URL')
    args=parser.parse_args()
    if args.seconds is not None and args.seconds<1:parser.error('--seconds phải lớn hơn 0')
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
    with (args.csv.open('x',newline='',encoding='utf-8') if args.csv else nullcontext()) as out:
        if out:
            writer=csv.writer(out)
            writer.writerow(('seconds','app_pid','pid','process','bytes','complete'))
        start=time.monotonic()
        previous={}
        while True:
            if sys.platform=='darwin':
                rows=measure(pid,procs[pid])
                complete=all(any(k in name for name in rows) for k in ('FeatherTube','WebContent','GPU','Networking'))
            else:
                rows,complete=measure(pid)
                if not any(k.lower().startswith(str(pid)+' feathertube') for k in rows):break
            elapsed=time.monotonic()-start
            display(rows,complete)
            if complete:
                if previous:
                    for key in sorted(previous.keys()-rows.keys()):
                        print(f'  Đã rời nhóm · {key} · lần cuối {previous[key]/1e6:.2f} MB')
                    for key in sorted(rows.keys()-previous.keys()):
                        print(f'  PID mới · {key} · {rows[key]/1e6:.2f} MB')
                previous=rows
            if out:
                for key,value in rows.items():
                    writer.writerow((round(elapsed,2),pid,*key.split(' ',1),value,int(complete)))
                out.flush()
            if args.once or (args.seconds and elapsed>=args.seconds):break
            time.sleep(min(5,args.seconds-elapsed) if args.seconds else 5)

if __name__=='__main__':
    try:main()
    except KeyboardInterrupt:pass
    except RuntimeError as e:sys.exit(str(e))
