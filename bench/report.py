"""Generate a local HTML report, CSV and summary from either platform."""
from pathlib import Path
import json, csv, statistics, sys, math, html, datetime

def analyze(path,platform,compact=False):
    raw=[json.loads(l) for l in path.read_text().splitlines() if l.strip()]
    rows=[r for r in raw if r['elapsed']!=None]
    if not rows: raise SystemExit('No 1080p samples')
    times=[r['elapsed'] for r in rows]
    valid=[]
    prev=None
    for r in rows:
        st=r['stats']
        ok=bool(r['complete'] and r['hd'] and (st.get('width'),st.get('height'))==(1920,1080)
                and st.get('paused') is False and not st.get('ad') and not st.get('error')
                and r['bytes']>0 and sum(r['processes'].values())==r['bytes'])
        if prev:
            if platform=='macOS':
                # A reading from a previous WebContent process can arrive during Stop.
                old={k for k in prev['processes'] if 'WebContent' in k}
                new={k for k in r['processes'] if 'WebContent' in k}
                if not old.intersection(new):ok=False
            prior=prev['stats']
            if r['elapsed']<=prev['elapsed'] or st.get('position',0)<=prior.get('position',-1):ok=False
            if 'frames' in st and 'frames' in prior and st['frames']<=prior['frames']:ok=False
            if 'position' in st and 'position' in prior and st['position']-prior['position']>r['elapsed']-prev['elapsed']+5:ok=False
        r['valid']=ok
        if ok:valid.append(r)
        prev=r
    if not valid:raise SystemExit('No complete samples')
    def mb(r):return r['bytes']/1e6
    def stats(group):
        x=sorted(map(mb,group))
        return [round(val,2) for val in (min(x),statistics.median(x),x[math.ceil(.95*len(x))-1],max(x))]
    low,median,p95,high=stats(valid)
    under=sum(r['bytes']<200000000 for r in valid)
    largest_gap=max([b-a for a,b in zip(times,times[1:])] or [0])
    span=times[-1]
    below_limit=len(valid)==len(rows)==under and largest_gap<=10
    passed=span>=600 and times[0]==0 and below_limit
    title='Feather Tube 1.0.1 · '+html.escape(platform)
    layout='Cửa sổ nổi' if rows[0].get('floating') else ('Cửa sổ gọn 720 × 480' if compact or rows[0].get('compact') else 'Cửa sổ chính 960 × 620')
    title+=' · '+layout
    metric='Physical footprint' if platform=='macOS' else 'Private working set'
    start=datetime.datetime.fromisoformat(rows[0]['utc']).astimezone(datetime.timezone(datetime.timedelta(hours=7)))
    video=html.escape(rows[0]['video'])
    blocks=[]
    last_bin=max(0,math.ceil(round(span,1)/300)-1)*300
    for lo in range(0,last_bin+1,300):
        candidates=[r for r in rows if lo<=r['elapsed'] and (r['elapsed']<lo+300 or lo==last_bin)]
        group=[r for r in candidates if r['valid']]
        numbers=stats(group) if group else ['—']*4
        blocks.append(f"<tr><td>{lo//60}–{min((lo+300)/60,span/60):.1f}</td><td>{len(group)}/{len(candidates)}</td>"+''.join(f'<td>{val}</td>' for val in numbers)+'</tr>')
    roles={}
    for r in valid:
        totals={}
        for proc,n in r['processes'].items():
            key=proc.split(' ',1)[1].replace('com.apple.WebKit.','')
            totals[key]=totals.get(key,0)+n
        for role,n in totals.items():roles.setdefault(role,[]).append(n/1e6)
    top=sorted(((statistics.median(nums),name) for name,nums in roles.items()),reverse=True)
    split=''.join(f'<li>{html.escape(name)} <b>{v:.1f} MB</b></li>' for v,name in top)
    ymax=max(300,math.ceil(high/50)*50)
    y=lambda v:230-210*v/ymax
    x=lambda t:48+900*t/max(span,1)
    tracers=[]
    for r in rows:
        if not r['valid']:
            tracers.append(f'<path stroke="#e18d28" d="M{x(r["elapsed"]):.1f} 225v6"/>')
        else:
            tracers.append(f'<circle fill="{"#bc4933" if mb(r)>=200 else "#107967"}" cx="{x(r["elapsed"]):.2f}" cy="{y(mb(r)):.2f}" r="2.2"/>')
    lines=''.join(f'<line stroke="#43706c" stroke-width="1.25" x1="{x(a["elapsed"]):.2f}" y1="{y(mb(a)):.2f}" x2="{x(b["elapsed"]):.2f}" y2="{y(mb(b)):.2f}"/>' for a,b in zip(rows,rows[1:]) if a['valid'] and b['valid'] and b['elapsed']-a['elapsed']<=10)
    grid=''.join(f'<path d="M48 {y(v)}h900" stroke="{"#bc4933" if v==200 else "#dee5e8"}"/><text x="40" y="{y(v)+4}" text-anchor="end">{v}</text>' for v in (0,100,150,200,ymax))
    axis=''.join(f'<text x="{x(span*i/6)}" y="252" text-anchor="middle">{span*i/360:.1f}</text>' for i in range(7))
    state="Đạt trong lượt đo này" if passed else ("Dưới ngưỡng trong lượt đo ngắn" if below_limit else "Chưa đạt")
    data=dict(platform=platform,metric=metric,elapsed=round(span,2),valid=len(valid),samples=len(rows),under=under,
        min=low,mean=round(statistics.mean(map(mb,valid)),2),median=median,p95=p95,max=high,layout=layout,max_gap=round(largest_gap,2),passed=passed,
        first_position=valid[0]['stats']['position'],last_position=valid[-1]['stats']['position'])
    path.with_suffix('.summary.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(data))
    with path.with_suffix('.csv').open('w',encoding='utf-8-sig',newline='') as stream:
        out=csv.writer(stream)
        out.writerow(['UTC','elapsed_s','video_s','width','height','frames','playing_1080_complete','bytes','MB','under_200_MB','buffered_start_s','buffered_end_s','process_bytes'])
        for r in rows:
            st=r['stats']
            out.writerow([r['utc'],r['elapsed'],st.get('position'),st.get('width'),st.get('height'),st.get('frames'),r['valid'],r['bytes'],round(mb(r),4),r['valid'] and mb(r)<200,st.get('bufferedStart'),st.get('bufferedEnd'),json.dumps(r['processes'])])
    path.with_suffix('.html').write_text(f"""<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title>
<style>*{{box-sizing:border-box}}body{{margin:auto;max-width:1000px;padding:32px 20px 80px;color:#192433;font:16px/1.55 system-ui;background:#fafaf8}}h1,h2{{line-height:1.2}}h1{{letter-spacing:-1px}}h2{{font-size:20px;margin-top:34px}}section{{display:flex;gap:16px;flex-wrap:wrap}}section div{{border-top:2px solid #206958;flex:1;min-width:145px;padding:12px 0}}strong{{display:block;font-size:25px}}svg{{width:100%;font-size:13px}}table{{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}}td,th{{border-bottom:1px solid #d8e1e2;padding:8px;text-align:right}}td:first-child,th:first-child{{text-align:left}}small,p{{color:#435363}}a{{color:#116b61}}li b{{padding-left:1em}}article{{overflow:auto}}</style>
<small>{title} · {start:%d/%m/%Y %H:%M:%S} GMT+7</small>
<h1>RAM khi phát YouTube 1080p</h1>
<p><b>{state}</b> · Mục tiêu dưới 200 MB trong 10 phút. Đã đo {span/60:.2f} phút, có {len(valid)}/{len(rows)} mẫu đủ dữ liệu phát 1920 × 1080. <a href="https://www.youtube.com/watch?v={video}">Xem video thử</a></p>
<section><div>Trung bình<strong>{data["mean"]:.1f} MB</strong></div><div>Trung vị<strong>{median:.1f} MB</strong></div><div>Phân vị 95<strong>{p95:.1f} MB</strong></div><div>Cao nhất<strong>{high:.1f} MB</strong></div><div>Dưới 200 MB<strong>{under}/{len(valid)}</strong></div></section>
<svg viewBox="0 0 985 266" role="img" aria-label="RAM theo phút">{grid}{axis}{lines}{''.join(tracers)}</svg>
<small>Trục ngang tính theo phút. Điểm xanh dưới 200 MB, điểm đỏ từ 200 MB trở lên. Vạch cam ở chân biểu đồ đánh dấu mẫu thiếu hoặc phát không ổn định.</small>
<h2>Từng khoảng 5 phút</h2><article><table><thead><tr><th>Phút</th><th>Hợp lệ</th><th>Thấp nhất</th><th>Trung vị</th><th>P95</th><th>Cao nhất</th></tr></thead><tbody>{''.join(blocks)}</tbody></table></article>
<h2>RAM trung vị theo nhóm tiến trình</h2><ul>{split}</ul>
<p>Đơn vị MB thập phân. Tổng trung vị của các nhóm có thể khác trung vị tổng. Phép đo dùng {metric} trên {platform}, gồm app và các tiến trình WebView đi kèm.</p>
<h2>Điều kiện đo</h2><p>Phiên tạm, tắt tiếng, thanh điều khiển tiêu chuẩn của Feather Tube, không tự tải cột video tương tự. Bắt đầu tính khi thời gian video tiến lên ở 1080p. Mẫu hợp lệ cần đủ nhóm tiến trình, video đang phát đúng kích thước và thời gian tăng. Loại mẫu có quảng cáo được nhận diện, lỗi hoặc khung hình đứng khi có bộ đếm. Khoảng cách lớn nhất giữa hai mẫu là {largest_gap:.1f} giây. Các mẫu cách nhau khoảng 4–5 giây nên có thể bỏ sót biến động ngắn.</p>
<p>Chỉ tính đạt khi đo đủ 10 phút, không có khoảng trống quá 10 giây và mọi mẫu đều hợp lệ, dưới 200 MB. P95 là mức mà ít nhất 95% số mẫu hợp lệ không vượt quá. Đây là một lượt phát đơn lẻ. <a href="{html.escape(path.stem)}.csv">Tải dữ liệu từng mẫu</a></p></html>""",encoding="utf-8")
if __name__=='__main__':analyze(Path(sys.argv[1]),sys.argv[2] if len(sys.argv)>2 else 'macOS','--compact' in sys.argv[3:])

