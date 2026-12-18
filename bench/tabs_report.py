"""Summarize web.py or web_windows.py. Only count intervals between ready and end."""
from pathlib import Path
import csv,json,statistics,sys,html
from decimal import Decimal,ROUND_HALF_UP
PHASES={
 'empty':'Web · Tab trống','facebook':'Facebook · Đăng nhập','github':'GitHub · Trang chủ',
 'facebook2':'Quay lại Facebook','github2':'Quay lại GitHub','sleep':'Tab trống · 2 tab nghỉ',
 'video':'YouTube 1080p','musicGithub':'YouTube + GitHub','musicFacebook':'YouTube + Facebook',
 'return':'Quay lại YouTube'}
def fmt(x):return str(Decimal(str(round(x,7))).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)).replace('.',',')
def report(path,mac):
 records=list(map(json.loads,path.open(encoding='utf8')))
 assert any(e.get('label')=='pass' for r in records for e in r['events']),"Incomplete test"
 samples={k:[] for k in PHASES}
 marks={};current=None;totals=[];sites=[];video=[]
 with path.with_suffix('.csv').open('w',encoding='utf-8-sig') as out:
  w=csv.writer(out)
  w.writerow(['Giây','Bước','RAM (MB)','Tiến trình','Sự kiện'])
  for r in records:
   notes=[]
   for e in r['events']:
    if 'siteOK' in e:sites.append(e)
    if 'label' in e:
     label=e['label'];phase=e['phase'];notes.append(phase+' '+label)
     if label=='ready':current=phase;marks[phase]=e
     if label in ('start','end'):current=None
     if label=='end' and e.get('position') is not None and phase in ('video','musicGithub','musicFacebook','return'):
      start=marks[phase]
      assert e['position']>start['position'] and e['decoded']>start['decoded']
      assert e['frames']==1 and min(e['width'],e['height'])>=200
      video.append([PHASES[phase],fmt(start['position']),fmt(e['position']),e['decoded']-start['decoded'],str(e['width'])+' × '+str(e['height'])])
   mem=r['processes'];total=r['mb']
   valid=total and (not mac or all(any(role in name for name in mem)for role in ('FeatherTube','GPU','Networking','WebContent')))
   if valid:
    totals.append(total)
    if current:samples[current].append(total)
   w.writerow([r['s'],PHASES.get(current,'Đang chuyển'),total if valid else '',len(mem),', '.join(notes)])
 if mac:
  assert {v['ticket'] for v in sites if v['siteOK'] and v['chars']>0}>=set(marks[k]['ticket'] for k in ('facebook','github','facebook2','github2','musicGithub','musicFacebook'))
 assert len(video)==4
 playback=[e for r in records for e in r['events'] if 'paused' in e]
 validHD=sum(e.get('width')==1920 and e.get('height')==1080 and not e['paused'] and not e.get('ad') for e in playback)
 print('Seconds',records[-1]['s'],'Peak',max(totals))
 for k,v in samples.items():
  if v:print(k,len(v),fmt(statistics.median(v)),fmt(max(v)))
  else:print(k,'No samples')
 print(video)
 rows=''
 for k,v in samples.items():
  if not v:continue
  median=statistics.median(v)
  rows+=f'<tr><td>{PHASES[k]}</td><td>{len(v)}</td><td><i style="width:{100*median/max(totals):.1f}%"></i>{fmt(median)}</td><td>{fmt(max(v))}</td></tr>'
 videoRows=''.join('<tr>'+''.join('<td>'+str(x)+'</td>'for x in row)+'</tr>'for row in video)
 platform='macOS · Physical footprint' if mac else 'Windows · Private working set'
 path.with_suffix('.html').write_text(f"""<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Feather Tube 1.0.1 · Đo RAM</title>
<style>body{{font:16px/1.5 system-ui;margin:40px auto;width:94%;max-width:860px;color:#102633}}small,b,a{{color:#086651}}table{{width:100%;font-size:clamp(11px,2vw,16px);border-collapse:collapse}}th,td{{padding:8px 5px;border-bottom:1px solid #d7dfdf;text-align:right}}th:first-child,td:first-child{{text-align:left}}.ram td:nth-child(3){{position:relative;width:36%}}i{{position:absolute;z-index:-1;right:0;top:20%;height:60%;background:#baebe0}}h1{{font-size:30px;line-height:1.15}}h2{{margin-top:30px;font-size:21px}}p{{color:#344953}}</style>
<small>FEATHER TUBE 1.0.1 · {platform}</small>
<h1>RAM khi đổi tab và phát YouTube nền</h1>
<p>Đo {fmt(records[-1]['s'])} giây. Đỉnh toàn lượt, kể cả khi chuyển, là <b>{fmt(max(totals))} MB</b>. Cộng RAM ứng dụng và nhóm tiến trình WebView, 1 MB bằng 1.000.000 byte.</p>
<table class="ram"><tr><th>Chế độ</th><th>Mẫu</th><th>Trung vị (MB)</th><th>Đỉnh (MB)</th></tr>{rows}</table>
<p>Bảng chỉ tính từ lúc xác nhận trang đã tải hoặc video đang phát đến trước khi chuyển. Đỉnh ngắn giữa hai lần lấy mẫu có thể không được ghi nhận. Các tab nghỉ chỉ giữ địa chỉ và lựa chọn bộ lọc.</p>
<h2>Kiểm tra trình phát khi chuyển tab</h2>
<table><tr><th>Chế độ</th><th>Đầu (s)</th><th>Cuối (s)</th><th>Khung hình tăng</th><th>Trình phát (px)</th></tr>{videoRows}</table>
<p>Phiên tạm, bộ lọc bật. Facebook là trang đăng nhập công khai, GitHub là trang chủ. Video XKHEtdqhLK8 phát tắt tiếng. Có {validHD}/{len(playback)} mẫu video ghi nhận 1920 × 1080 khi loại các mẫu tạm dừng hoặc có quảng cáo. Khi duyệt web, trình phát yêu cầu chất lượng thấp. Bài thử đo vị trí và khung hình, chưa xác nhận âm thanh ra loa. Đây là phép thử ngắn trên một thiết bị, không phải mức RAM tối đa cho mọi trang.</p>
<p><a href="{html.escape(path.with_suffix('.csv').name,quote=True)}">CSV</a> · <a href="{html.escape(path.name,quote=True)}">Nhật ký JSONL</a></p></html>""",encoding='utf8')
if __name__=='__main__':report(Path(sys.argv[1]),'--windows' not in sys.argv)
