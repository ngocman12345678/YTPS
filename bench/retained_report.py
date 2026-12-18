"""Summarize a completed --retained probe. Uses only the Python standard library."""
import argparse
import csv
import json
import math
from collections import Counter, defaultdict
from pathlib import Path
from statistics import mean, median

HOSTS = ('www.facebook.com', 'github.com', 'www.youtube.com')


def role(name):
    if 'WebContent' in name:
        return 'Web Content'
    if 'WebKit.GPU' in name:
        return 'GPU'
    if 'WebKit.Networking' in name:
        return 'Network'
    if 'msedgewebview2' in name.lower():
        return 'WebView2'
    if 'feathertube' in name.lower():
        return 'Feather Tube'
    return 'Other'


def stats(series):
    ordered = sorted(series)
    return dict(samples=len(series), mean=round(mean(series), 2), min=min(series),
                median=round(median(series), 2), p95=ordered[math.ceil(.95*len(series))-1],
                peak=max(series))


def analyze(records):
    events = [event for row in records for event in row['events']]

    def tagged(label):
        return [e for e in events if e.get('label') == label]

    if tagged('fail') or not all(len(tagged(k)) == 1 for k in ('config', 'begin', 'end', 'pass')):
        raise ValueError('Chưa có kết quả hoàn chỉnh.')
    config, begin, end = [tagged(k)[0] for k in ('config', 'begin', 'end')]
    quick = config['short']
    signed = config.get('signedHD') is True
    count = config.get('webTabs',14) if signed else 15
    if signed and count not in (14,19):
        raise ValueError('Số tab không khớp kịch bản.')
    seconds = 30 if quick else 600
    hosts = [HOSTS[i % 3] for i in range(count)]
    if signed:
        hosts = [HOSTS[0]] + [HOSTS[1]] * (count-1)
        hosts[4] = hosts[11] = HOSTS[2]
    if end['ms'] < seconds * 1000 or end['stamp']-begin['stamp'] < seconds * 1000 - 100:
        raise ValueError('Thời gian đo chưa đủ.')
    initial = tagged('setup')
    if (len(initial) != count or len({e['ticket'] for e in initial}) != count or
            any(e['index'] != i or e['host'] != hosts[i] or not e['data'][2]
                or e['data'][4] or (signed and not e['data'][8]) for i, e in enumerate(initial))):
        raise ValueError('Thiếu trang hoặc sai tên miền khi chuẩn bị tab.')
    if signed and (not initial[0]['data'][5] or initial[0]['data'][3]):
        raise ValueError('Chưa xác nhận tài khoản Facebook.')
    if any(e['n'] != count for e in [begin, end, *tagged('visit'), *tagged('player-tab')]):
        raise ValueError('Số tab thay đổi trong thời gian đo.')
    expected = count if quick else (count*2+2 if signed else 30)
    visits = tagged('visit')
    if [v['step'] for v in visits] != list(range(expected)):
        raise ValueError('Thiếu lượt kiểm tra.')
    # Compare the document-local random nonce, independent of rounded timeOrigin.
    problems = []
    for step, v in enumerate(visits):
        i = (expected-1-step) if signed and step>=count*2 else step % count
        ref, data = initial[i], v.get('data')
        if v['index'] != i or v['ticket'] != ref['ticket'] or v['host'] != ref['host']:
            problems.append([step, 'tab'])
        elif not data or not data[2] or data[4] or (signed and not data[8]):
            problems.append([step, 'unverified'])
        elif data[1] != ref['data'][1]:
            problems.append([step, 'document'])
    finished = Counter(e['finished'] for e in events if 'finished' in e)
    if not all(finished[e['ticket']] for e in initial):
        raise ValueError('Thiếu sự kiện tải trang từ WebView.')
    windows = any('msedgewebview2' in name.lower() for row in records for name in row['processes'])
    rows, series = [], defaultdict(list)
    recording = False
    for r in records:
        labels = {e.get('label') for e in r['events']}
        if 'begin' in labels:
            recording, start = True, r['s']
        if 'end' in labels:
            break
        if not recording:
            continue
        t = round(r['s']-start, 3)
        if not quick and t >= seconds:
            continue
        mem = r['processes']
        by_role = defaultdict(int)
        for key, size in mem.items():
            by_role[role(key)] += size
        needed = {'Feather Tube', 'WebView2'} if windows else {'Feather Tube', 'GPU', 'Network', 'Web Content'}
        complete = bool(r['mb'] and needed <= set(by_role) and all(mem.values()))
        sample = dict(s=t, mb=r['mb'] if complete else None, processes=len(mem))
        if complete:
            for key, size in mem.items():
                series[key].append(round(size/1e6, 2))
            sample.update({key: round(size/1e6, 2) for key, size in by_role.items()})
        rows.append(sample)
    valid = [row for row in rows if row['mb']]
    if not valid:
        raise ValueError('Không có mẫu RAM đầy đủ.')
    ram = stats([row['mb'] for row in valid])
    ram['missing'] = len(rows) - len(valid)
    ram['peak_at_s'] = next(row['s'] for row in valid if row['mb'] == ram['peak'])
    ram['max_gap_s'] = round(max(b-a for a,b in zip([0]+[r['s'] for r in valid],
                                                     [r['s'] for r in valid]+[end['ms']/1000 if quick else seconds])), 3)
    ram['roles'] = {k: round(mean(row.get(k,0) for row in valid),2)
                    for k in sorted(set().union(*(r.keys() for r in valid))-{'s','mb','processes'})}
    ram['minutes'] = []
    for first in range(0, seconds, 60):
        values = [r['mb'] for r in valid if first <= r['s'] < first+60]
        ram['minutes'].append(round(mean(values),2) if values else None)
    media = [e for e in events if 'paused' in e and
             begin['stamp'] <= e['stamp'] < (end['stamp'] if quick else min(end['stamp'],begin['stamp']+seconds*1000))]
    advancing = sum((b.get('position') or 0)>(a.get('position') or 0) and
                    (b.get('frames') or 0)>(a.get('frames') or 0)
                    for a,b in zip(media,media[1:]))
    advancing_time = sum((b.get('position') or 0)>(a.get('position') or 0)
                         for a,b in zip(media,media[1:]))
    switches = sum(a.get('height')!=b.get('height') for a,b in zip(media,media[1:]))
    video = dict(samples=len(media), advancing=advancing, advancing_time=advancing_time,
                 resolution_changes=switches,
                 heights=dict(Counter(e.get('height') or 0 for e in media)),
                 paused=sum(bool(e.get('paused')) for e in media),
                 ads=sum(bool(e.get('ad')) for e in media),
                 errors=sum(bool(e.get('error')) for e in media),
                 span_s=round((media[-1]['stamp']-media[0]['stamp'])/1000,2) if media else 0,
                 position_delta_s=round((media[-1].get('position') or 0)-(media[0].get('position') or 0),2) if media else 0)
    if signed:
        hd = [e for e in media if (e.get('width'),e.get('height')) == (1920,1080)
              and (e.get('ready') or 0)>=3 and not any(e.get(k) for k in ('paused','ad','error'))]
        ticks = [begin['stamp'],*[e['stamp'] for e in media],end['stamp'] if quick else begin['stamp']+600000]
        video['valid_hd_samples'] = len(hd)
        video['max_gap_s'] = round(max(b-a for a,b in zip(ticks,ticks[1:]))/1000,3)
        video['continuous_hd'] = (len(hd)==len(media) and len(hd)>1 and advancing==len(media)-1
                                  and video['max_gap_s']<=5 and all(v.get('hd') for v in visits))
    result = dict(platform='Windows' if windows else 'macOS', quick=quick, attached=config.get('attached', False),
                  signedHD=signed, web_tabs=count, githubRead=config.get('githubRead',False),
                  elapsed_s=round(end['ms']/1000,3), visits=len(visits), verified=len(visits)-len(problems),
                  problems=problems, loads=sum(finished.values()), extra_loads=sum(finished.values())-count,
                  fb_login_forms=sum(e['data'][3] for e in initial if e['host']==HOSTS[0]),
                  memory_mb=ram, video=video, processes={k:stats(v) for k,v in series.items()})
    if signed:
        result['fb_checks'] = 1 + sum(v['index']==0 and bool(v.get('data')) and v['data'][5]==1 for v in visits)
        result['goal_met'] = (not quick and ram['peak']<2000 and ram['missing']==0 and
                              ram['max_gap_s']<=5 and video['continuous_hd'] and not problems and
                              result['extra_loads']==0 and result['fb_checks']==4)
    return result, rows


def number(value):
    return f'{value:,.1f}'.replace(',', ' ').replace('.', ',')


def report(data, rows):
    ram, video = data['memory_mb'], data['video']
    label = 'Lượt thử ngắn' if data['quick'] else '10 phút'
    metric = 'Physical footprint' if data['platform']=='macOS' else 'Private working set'
    mark = 'Đối chứng' if data['attached'] else 'Ultra Low RAM'
    retained = data['verified']==data['visits'] and not data['extra_loads']
    color = '#88e7cc' if retained else '#ff9e86'
    title = 'Giữ nguyên trạng thái' if retained else 'Cần kiểm tra trạng thái tab'
    tab_count=data['web_tabs']
    description = (f"5 Facebook, 5 GitHub và 5 YouTube. Phiên tạm có {data['fb_login_forms']}/5 trang "
                   "Facebook hiện biểu mẫu đăng nhập. Không đo bảng tin cá nhân.")
    headline = f'{tab_count} tab web và trình phát YouTube'
    goal = ''
    if data['signedHD']:
        headline = f'{tab_count+1} tab · Facebook đã đăng nhập và YouTube 1080p'
        gh = 'Đọc GitHub nhẹ, hạn chế tập lệnh giao diện' if data['githubRead'] else 'GitHub đầy đủ'
        description = (f"1 bảng tin Facebook, {tab_count-3} kho GitHub, 2 trang kết quả YouTube và 1 trình phát riêng. "
                       f"{gh}. Xác nhận bảng tin và điều khiển tài khoản {data['fb_checks']} lần.")
        verdict = 'Đạt mục tiêu trong lượt đo' if data['goal_met'] else ('Lượt ngắn, chưa kết luận' if data['quick'] else 'Chưa đạt đủ điều kiện')
        goal = (f'<section><h2>{verdict}</h2><p>Giới hạn 2 000 MB · {video["valid_hd_samples"]}/{video["samples"]} mẫu '
                f'1920 × 1080 đang phát · Khoảng cách lớn nhất giữa mẫu video {number(video["max_gap_s"])} giây.</p>'
                '<small>Đánh giá theo mẫu. Không loại trừ biến động giữa hai lần đọc. Các chức năng GitHub dùng JavaScript có thể bị hạn chế khi bật chế độ đọc nhẹ.</small></section>')
    cap = max(2000 if data['signedHD'] else 100,math.ceil(ram['peak']/200)*200)
    duration = data['elapsed_s'] if data['quick'] else 600
    x = lambda t: 72+884*min(1, t/duration)
    y = lambda n: 238-215*n/cap
    lines = []
    for i in range(5):
        n=cap*i/4
        lines.append(f'<path d="M72 {y(n)} H956"/><text x="60" y="{y(n)+5}" text-anchor="end">{n:.0f}</text>')
    for i in range(6):
        t=duration*i/5
        lines.append(f'<text x="{x(t)}" y="266" text-anchor="middle">{round(t)}s</text>')
    # Missing samples break the path instead of inventing values.
    move, path = 'M', []
    for row in rows:
        if row['mb'] is None:
            move='M'
            continue
        path.append(f"{move}{x(row['s']):.2f},{y(row['mb']):.2f}")
        move='L'
    labels = {'Feather Tube':'Ứng dụng chính', 'Web Content':'Nội dung web',
              'GPU':'Đồ họa và video', 'Network':'Mạng', 'Other':'Khác', 'WebView2':'WebView2'}
    role_rows = ''.join(f'<tr><td>{labels[key]}</td><td>{number(size)} MB</td><td>{number(size/ram["mean"]*100)}%</td></tr>'
                        for key,size in sorted(ram['roles'].items(), key=lambda pair:-pair[1]))
    quality = ' · '.join(f'{k}p × {v}' for k,v in video['heights'].items()) or 'Không có số đo'
    ranked = sorted(data['processes'].items(), key=lambda pair:-pair[1]['mean'])
    pid_rows = ''.join(f'<tr><td>{key.split()[0]} · {labels[role(key)]}</td><td>{number(s["mean"])}</td><td>{number(s["peak"])}</td><td>{s["samples"]}</td></tr>'
                       for key,s in ranked)
    minutes = ''
    if not data['quick']:
        values = ''.join(f'<tr><td>{minute}</td><td>{number(value) if value is not None else "—"}</td></tr>'
                         for minute, value in enumerate(ram['minutes'],1))
        minutes = ('<details><summary>RAM trung bình từng phút</summary><table>'
                   '<tr><th>Phút</th><th>MB</th></tr>'+values+'</table></details>')
    gap_notice = 'Có khoảng trống lấy mẫu trên 5 giây.' if ram['max_gap_s']>5 else ''
    return f'''<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Feather Tube · RAM khi giữ {tab_count} tab web</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#101318;color:#f6f8fc;font:16px/1.55 system-ui,sans-serif;font-variant-numeric:tabular-nums}}
main{{max-width:1060px;margin:auto;padding:4vw}}h1{{font-size:clamp(28px,4vw,42px);line-height:1.2;margin:16px 0}}
p,small,summary{{color:#b7c2d1}}b,summary{{color:#88e7cc}}h2{{font-size:18px;margin:0 0 14px}}
section,article{{background:#191e26;padding:20px;border-radius:14px;margin:14px 0}}
.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:12px}}
article{{margin:0}}strong{{display:block;font-size:26px;margin:5px 0}}
svg{{width:100%;display:block}}path{{stroke:#354152;fill:none}}text{{font:15px system-ui;fill:#b7c2d1}}
table{{width:100%;border-collapse:collapse;text-align:right}}td,th{{padding:9px 4px;border-bottom:1px solid #354152}}
td:first-child,th:first-child{{text-align:left}}summary{{cursor:pointer}}@media print{{body{{background:white;color:black}}article,section{{background:none;break-inside:avoid}}small,p,b{{color:#333}}}}
</style></head><body><main>
<b>FEATHER TUBE · {data['platform']} · {mark}</b>
<h1>{headline}</h1>
<p>{label} · {metric} · {description}</p>{goal}
<div class="grid">
<article>RAM trung bình<strong>{number(ram['mean'])} MB</strong><small>{ram['samples']} mẫu hợp lệ</small></article>
<article>Phân vị 95<strong>{number(ram['p95'])} MB</strong><small>Trung vị {number(ram['median'])} MB</small></article>
<article>RAM cao nhất<strong>{number(ram['peak'])} MB</strong><small>Giây {number(ram['peak_at_s'])}</small></article>
<article>Lượt giữ trạng thái<strong style="color:{color}">{data['verified']}/{data['visits']}</strong><small>{data['extra_loads']} lần tải thêm</small></article>
</div><section><h2>Tổng RAM theo thời gian · MB</h2>
<svg viewBox="0 0 1000 282" role="img" aria-label="RAM tính từ lúc tải xong {tab_count} trang">
{''.join(lines)}<path d="{''.join(path)}" style="stroke:#88e7cc;stroke-width:2.5"/></svg>
<small>Thời gian {number(data['elapsed_s'])} giây. Loại {ram['missing']} mẫu không đủ tiến trình. Khoảng cách mẫu lớn nhất {number(ram['max_gap_s'])} giây. {gap_notice}</small>{minutes}</section>
<section><h2>{title}</h2>
<p>Đã đối chiếu mã tab và dấu nhận diện của từng tài liệu khi quay lại. Bộ máy web ghi nhận {data['loads']} lượt tải xong, gồm {tab_count} lần mở đầu tiên.</p>
<h2>YouTube phát tắt tiếng</h2>
<p>Vị trí phát thay đổi {number(video['position_delta_s'])} giây trong {number(video['span_s'])} giây có dữ liệu. Có {video['advancing_time']}/{max(0,video['samples']-1)} cặp mẫu tăng thời gian phát. Bộ đếm khung hình và mốc phát cùng tăng ở {video['advancing']} cặp. Độ phân giải thay đổi {video['resolution_changes']} lần. Ghi nhận {video['errors']} mẫu lỗi, {video['paused']} mẫu tạm dừng và {video['ads']} mẫu quảng cáo.</p>
<small>Số mẫu theo độ phân giải · {quality}</small></section>
<section><h2>RAM trung bình theo nhóm</h2><table>{role_rows}</table>
<p>1 MB = 1 000 000 byte. Mức RAM bao gồm cả ứng dụng và các tiến trình liên quan. Không so sánh trực tiếp chỉ số Mac và Windows.</p>
<details><summary>Xem từng tiến trình</summary>
<p>Trung bình từng PID chỉ tính thời gian PID đó có mặt. Một tiến trình có thể phục vụ nhiều trang.</p>
<table><tr><th>PID · Nhóm</th><th>TB (MB)</th><th>Đỉnh (MB)</th><th>Mẫu</th></tr>{pid_rows}</table>
</details></section></main></body></html>'''


def main(path):
    records = [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines() if line]
    result, rows = analyze(records)
    fields = ['s','mb','processes',*result['memory_mb']['roles']]
    with path.with_suffix('.csv').open('w',encoding='utf-8',newline='') as stream:
        writer = csv.DictWriter(stream,fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)
    path.with_suffix('.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    path.with_suffix('.html').write_text(report(result,rows),encoding='utf-8')
    print(json.dumps({k:v for k,v in result.items() if k!='processes'},indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file',type=Path)
    args = parser.parse_args()
    if args.file.suffix != '.jsonl':
        parser.error('Expected a .jsonl benchmark log')
    main(args.file)
