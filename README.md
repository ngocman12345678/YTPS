# Feather Tube 1.0 · macOS và Windows

Feather Tube phát từng video qua trình phát nhúng của YouTube. Hỗ trợ đăng nhập tài khoản YouTube để đồng bộ Trang chủ gợi ý, tìm kiếm trực tiếp trong ứng dụng, xem danh sách video tương tự, dùng hàng đợi và ghim cửa sổ lên trên các ứng dụng khác.

## Bản hợp nhất 1.0

Trong gói chung, mở **macOS/Feather Tube.app** trên Mac Apple Silicon hoặc **Windows/FeatherTube.exe** trên Windows x64. Giải nén toàn bộ trước khi chạy. Mỗi thư mục có bộ đo RAM riêng. Thư mục **Source** chứa cùng một mã nguồn cho cả hai nền tảng. Thoát bản cũ trước khi chạy bản này. Kiểm tra tiêu đề **Feather Tube 1.0**.

Bản này dùng giao diện và trình phát Feather Tube 0.9, đưa các chức năng quản lý web của Feather vào **Web**. Hồ sơ Feather Tube vẫn dùng khóa lưu trữ cũ. Dữ liệu của trình duyệt Feather độc lập không được nhập tự động. Ứng dụng dùng một trang web hoạt động và cho tab khác nghỉ ngay, kể cả tab ghim. Chế độ giữ nhiều WebView hoạt động cùng lúc của Feather cũ không được bật lại.

### Thư viện web

- Bấm ghim cạnh thanh địa chỉ để đưa tab lên đầu. Chọn **☆** để lưu, **★** để bỏ dấu trang. Mở biểu tượng sách bên phải nút **Mở** để lọc và xóa từng địa chỉ.
- Lịch sử web và khôi phục phiên mặc định tắt. Mỗi hồ sơ có tối đa 500 dấu trang, 500 địa chỉ gần nhất và 100 tab được lưu để khôi phục. Địa chỉ có thể chứa truy vấn tìm kiếm hoặc tham số riêng tư. Tắt lịch sử sẽ ngừng ghi mới. Chọn **Lịch sử → Xóa lịch sử web** để xóa dữ liệu cũ.
- Khi bật **Khôi phục tab khi mở lại**, hãy thoát ứng dụng khi đang ở Web. Lần mở Web tiếp theo sẽ tải một tab, các tab còn lại chờ bạn chọn. Bấm **YouTube** để đóng hết tab trong chế độ Web thông thường cũng xóa phiên đã lưu. Cookie web, biểu mẫu và vị trí cuộn không lưu qua lần thoát ứng dụng. Bộ lọc bật lại khi khôi phục.
- **Yêu cầu giao diện di động** thay thông tin trình duyệt gửi cho trang. **Tiết kiệm dữ liệu** chặn yêu cầu ảnh và phông chữ, có thể làm mất biểu tượng. Hai tùy chọn áp dụng khi mở hoặc đánh thức tab.

### Facebook

Khi mở liên kết Reel, Watch hoặc video Facebook có mã số, ứng dụng thử mở trình phát nhúng trong cùng tab. Chọn **Facebook đầy đủ** để xem bình luận, đăng nhập hoặc xem video hạn chế. Chọn **Phát nhẹ** để thử lại. Nếu không tìm thấy phần tử video sau khoảng 6,5 giây kể từ lúc tải xong trình nhúng, ứng dụng thử mở trang gốc. Có thể cần bấm phát. Chất lượng và khả năng xem phụ thuộc từng video. Đổi chế độ sẽ tải lại trang và có thể mất mốc phát. Trong hồ sơ, bạn có thể tắt tự chuyển Facebook riêng với YouTube.

### RAM theo tiến trình

Mở ứng dụng, sau đó chạy `python3 bench/live.py` trên Mac hoặc `py -3 bench/live.py` trên Windows trong thư mục của nền tảng tương ứng. Dùng Python 3.10 trở lên. Nếu mở nhiều phiên, thêm PID ứng dụng vào cuối lệnh. Thêm `--once` để xem một lần hoặc nhấn Ctrl+C để dừng cập nhật mỗi 5 giây. Mac dùng physical footprint, Windows dùng private working set. Chỉ số giữa hai nền tảng không tương đương. Xem phần đo RAM bên dưới để chạy thử có ghi báo cáo.

## Phát nhẹ tự động

Mở một liên kết video YouTube trong **Web**. Với địa chỉ trực tiếp, Feather Tube mở trình phát nhúng ngay, giữ mốc thời gian trong liên kết và không tạo trang YouTube đầy đủ. Khi Google chuyển hướng hoặc YouTube thay đổi địa chỉ trong cùng trang, ứng dụng nhận diện địa chỉ video rồi giải phóng trang web. Kết quả trong tab nền chỉ phát khi được chọn. Trang tìm kiếm, kênh và danh sách không có video cụ thể vẫn mở trong Web.

- **Web đầy đủ** đưa bạn về trang gốc, gồm bình luận và danh sách phát. Trang tải lại tại mốc đang xem nếu có thể. Feather Tube giữ video vừa chọn ở chế độ web trong tab đó để tránh chuyển qua lại. Khi bạn mở video khác, Phát nhẹ tự động hoạt động lại. Hãy lưu biểu mẫu trước khi rời một trang.
- Muốn luôn xem YouTube đầy đủ, vào **Hồ sơ** và bỏ chọn **Tự chuyển video YouTube sang Phát nhẹ**. Nút **Phát nhẹ** trên thanh tab cho phép chuyển thủ công ở chế độ Web. Ứng dụng đọc thời điểm phát một lần rồi giải phóng trang đầy đủ. Nếu không đọc được, trình phát dùng mốc của liên kết hoặc bắt đầu từ đầu.
- Nếu mở một video mới khi đang **Nghe + Web**, chế độ tự động sẽ thay video đang nghe bằng video mới. Khi phát nhẹ, Feather Tube chỉ phát video được chọn. Trang web tạm và trình phát có phiên đăng nhập riêng. Nếu chủ kênh hạn chế phát nhúng, chọn **Web đầy đủ**.
- Trong **Hồ sơ → Cỡ cửa sổ**, chọn **Gọn** (720 × 480) hoặc **Tiêu chuẩn** (960 × 620). Có thể kéo để đổi kích thước. Kích thước hiển thị và độ phân giải video giải mã là hai thông số riêng. Để ưu tiên 1080p, chọn mức này trong mục **Chất lượng ưu tiên**. Mức thực tế còn phụ thuộc video và YouTube.

## Mở liên kết trong tab mới

Để mở kết quả Google trong tab mới, nhấp chuột phải vào liên kết rồi chọn **Mở liên kết trong tab mới**. Bạn cũng có thể giữ **⌘ Command** trên Mac hoặc **Ctrl** trên Windows khi nhấp chuột trái. Tab có chấm xanh sẽ tải khi bạn chọn, nên có thể tiếp tục xem các kết quả khác trên Google. Nhấp chuột trái bình thường vẫn mở kết quả trong tab hiện tại.

Khi bạn bấm một liên kết HTTP dùng cổng mặc định, Feather Tube thử mở đích bằng HTTPS trong tab hiện tại. Nếu trang yêu cầu quay lại HTTP, ứng dụng sẽ chặn. Thanh địa chỉ vẫn chỉ nhận địa chỉ HTTPS, tên miền hoặc từ khóa tìm kiếm Google.

## Chọn chế độ trong v1.0

| Mục đích | Thao tác | Hành vi |
|---|---|---|
| Duyệt web và ưu tiên RAM | Chọn **Web** | Gỡ trình phát sau khi lưu mốc xem. Chọn **Xem tiếp** để mở lại. |
| Nghe khi làm việc | Khi có video, chọn **Nghe + Web** (biểu tượng tai nghe) | Giữ trình phát nhỏ bên trái. Yêu cầu độ phân giải thấp nhất video cung cấp, thường là 144p. |
| Trở lại video | Chọn **Video** trong thanh Web | Khôi phục chất lượng ưu tiên hoặc **Tự động**. Các tab đang nghe được giữ ở trạng thái nghỉ. Bấm tai nghe lần nữa để mở lại. |

**Web** và **Nghe + Web** là hai chế độ riêng. Chọn **Web** sau khi quay lại video sẽ đóng phiên tab đã giữ của **Nghe + Web**. Dừng trình phát cũng xóa các tab đã giữ. Chọn **YouTube** hoặc **Xem tiếp** khi duyệt riêng sẽ đóng phiên web đó.

### Chất lượng và RAM

- Trình phát yêu cầu chất lượng thấp ngay khi vào Nghe + Web. Khi cửa sổ báo trạng thái bị ẩn, ứng dụng cũng yêu cầu mức thấp. Mức tạm không ghi đè lựa chọn đã xác nhận trong hồ sơ. Khi xem lại, nếu mức ưu tiên không có, ứng dụng thử mức thấp hơn theo danh sách video.
- Khi đã biết các mức chất lượng, ứng dụng gửi lệnh trực tiếp và bỏ qua phản hồi của lệnh cũ. Kiểm tra lại trạng thái trong khung phát sau 32 ms thay cho 120 ms. Độ trễ thực còn phụ thuộc mạng, bộ đệm, quảng cáo và cách YouTube chuyển luồng. Chế độ Tự động do YouTube quyết định độ phân giải.
- Trình phát giữ cả luồng hình và âm thanh. Nghe + Web không tách âm thanh, không ẩn video và không đảm bảo tiếp tục phát khi thu nhỏ. Xem [quy định YouTube](https://developers.google.com/youtube/terms/developer-policies).
- Mac dùng cấu hình WebKit tiết kiệm bộ nhớ cho cả trang web và trình phát trên các máy hỗ trợ. Thêm `--standard` khi chạy từ dòng lệnh nếu một trang không tương thích. Trên Windows, ứng dụng yêu cầu giảm bộ nhớ cho phần giao diện khi duyệt riêng và khi thu nhỏ nếu WebView2 hỗ trợ.

## Tìm kiếm trên web

Nhập từ khóa vào thanh địa chỉ và nhấn Enter để tìm bằng Google. Nhập tên miền hoặc dán liên kết HTTPS để mở trực tiếp. Nút **Google** trên tab mới mở trang chủ Google. Ô tìm video vẫn tìm trên YouTube.

## Tab nghỉ và vị trí cuộn

Dùng **+** để mở tab, bấm tên tab để chuyển và **×** để đóng. Hãy lưu biểu mẫu trước khi chuyển. Tại mỗi thời điểm chỉ có một vùng nội dung web hoạt động. Tab nghỉ lưu địa chỉ HTTPS, chế độ lọc và vị trí cuộn dọc trong RAM. Nếu trang không phản hồi trong 220 ms, ứng dụng ưu tiên chuyển tab. Khi trở lại, ứng dụng tải lại trang và cuộn khi địa chỉ khớp. Nếu nội dung xuất hiện chậm, ứng dụng thử lại có giới hạn và dừng khi bạn tương tác. Bảng cuộn nội bộ, trang đổi địa chỉ, nội dung thay đổi hoặc biểu mẫu chưa gửi có thể không khôi phục chính xác.

Phiên web tạm tách khỏi tài khoản trình phát. Một số trang yêu cầu cửa sổ bật lên, tải tệp hoặc giao thức khác HTTPS có thể không hoạt động.

## Lọc quảng cáo và theo dõi

Mỗi tab mới bật sẵn bộ lọc. Dùng nút hình khiên để chuyển chế độ và tải lại trang nếu một tính năng không hoạt động. Danh sách cục bộ gồm 32 tên miền trong `ui/filters.txt` của mã nguồn. Các yêu cầu đến tên miền trong danh sách và tên miền con được lọc qua WKContentRuleList trên Mac, WebResourceRequested trên Windows. Không gửi lịch sử ra dịch vụ lọc. Bộ lọc không áp dụng cho trình phát YouTube, không lọc hết mọi quảng cáo, bài tài trợ hoặc theo dõi nằm trên cùng tên miền với trang. Một trang có thể rất nặng ngay cả khi bật bộ lọc.

## Đo RAM 16 tab trong 10 phút

Bộ đo chạy trong phiên thử tạm, không đăng nhập và tắt tiếng. Khởi động YouTube ở 1080p, sau đó mở trang đăng nhập Facebook, trang chủ GitHub và 14 bài Wikipedia. Chỉ bắt đầu tính 600 giây khi đã nạp từng trang. Giữ đủ 16 địa chỉ, đánh thức từng tab, quay về video bốn lần trong lượt đo và thử khôi phục lần cuối sau khi kết thúc. Mỗi chặng kéo dài khoảng 30 giây. Không chạy đồng thời các bài đo khác. Dùng tên tệp mới cho mỗi lần chạy, không thao tác vào cửa sổ đo. Thời gian chuẩn bị tùy mạng.

### Mac

Chạy từ thư mục giải nén. Dùng Python 3.10 trở lên và codesign. Bộ đo tự thêm kịch bản vào bản sao tạm của ứng dụng.

```sh
python3 bench/endurance.py "Feather Tube.app" mac-16tabs.jsonl
python3 bench/endurance_report.py mac-16tabs.jsonl
```

### Windows

Chạy từ thư mục chứa FeatherTube.exe. Dùng Python 3.10 trở lên, PowerShell và Microsoft Edge WebView2.

```powershell
py bench/endurance_windows.py .\FeatherTube.exe win-16tabs.jsonl
py bench/endurance_report.py win-16tabs.jsonl --windows
```

Báo cáo HTML, CSV và JSON nằm cạnh nhật ký JSONL. RAM tính cho ứng dụng cùng các tiến trình WebView liên quan, 1 MB bằng 1.000.000 byte. Mac đo physical footprint, Windows đo private working set. Không so sánh trực tiếp hai chỉ số này.

## Kiểm tra nhanh các chế độ

Phiên tự động dùng Facebook công khai chưa đăng nhập, GitHub và video YouTube tắt tiếng. Bài thử mở lại tab nghỉ, kiểm tra riêng video, sau đó phát cùng lúc với từng trang web. Trình phát phải giữ kích thước hiển thị tối thiểu 200 × 200 px, tiếp tục tăng thời gian và số khung hình, ở 1080p khi xem và tối đa 360p khi nghe. Chạy trên máy rảnh, không thao tác vào phiên thử. Dùng tên tệp chưa có. Đo dưới dạng MB thập phân, không so sánh trực tiếp số liệu hai hệ điều hành vì cách tính khác nhau.

### macOS

Bộ đo tạo bản sao tạm và cần công cụ codesign. Chạy trong thư mục giải nén.

```sh
python3 bench/web.py "Feather Tube.app" mac-tabs.jsonl
python3 bench/tabs_report.py mac-tabs.jsonl
```

### Windows

Cần Python 3.10+, PowerShell và WebView2 Runtime có hỗ trợ InPrivate. Chạy trong thư mục cạnh FeatherTube.exe.

```powershell
py bench/web_windows.py .\FeatherTube.exe win-tabs.jsonl
py bench/tabs_report.py win-tabs.jsonl --windows
```

## Trình phát YouTube

- **Chuyển video**. Khi cùng chế độ đăng nhập, ứng dụng thử dùng lại khung YouTube hiện tại. Nếu video mới không phát sau 12 giây, ứng dụng thử tải lại bằng khung mới một lần. Thông báo chất lượng, phụ đề và vị trí xem của video cũ được lọc theo mã video. Khi dừng, ứng dụng gỡ trình phát.
- **RAM**. Cửa sổ chính mặc định 960 × 620 điểm. Với video phù hợp, ứng dụng kiểm tra phần đệm cũ sau ít nhất 4,5 giây, giữ khoảng 14 giây từ 720p và 24 giây ở các mức thấp hơn trên 360p, không chủ động cắt bộ đệm khi nghe ở mức thấp hoặc trong 25 giây sau khi đổi độ phân giải. Bật hoặc tắt trong hồ sơ. Cửa sổ nổi vẫn dùng được menu chất lượng.
- **Đo lường**. Mục tiêu thử nghiệm là dưới 200 MB với luồng 1920 × 1080. Dùng báo cáo từng mẫu để kiểm tra mức thực tế trên thiết bị. Bộ đo có hai bài riêng cho phát liên tục và chuyển 20 lần.

## Cách điều khiển

- **Chất lượng video theo hồ sơ**. Chọn trong thanh phát hoặc vào ảnh hồ sơ → **Chất lượng ưu tiên**. Mức xác nhận trong cả hai cửa sổ được lưu trên máy. Nếu video thiếu mức đó, ứng dụng thử mức gần nhất thấp hơn rồi đến **Tự động**. Lựa chọn gốc vẫn được dùng cho video tiếp theo. Chọn **Tự động** để YouTube tiếp tục điều chỉnh theo mạng.
- **Thanh phát**. Thêm nút lùi và tiến 10 giây, tốc độ phát trong cửa sổ nổi, thông báo sau khi đổi chất lượng và mốc thời gian khi kéo. Khi cửa sổ hẹp, dùng J và L để tua. Các điều khiển ẩn sẽ ngừng cập nhật định kỳ.
- **Tiết kiệm RAM**. Mặc định cột gợi ý mở theo yêu cầu. Khi có thể, ứng dụng giải phóng phần đệm đã phát cách vị trí hiện tại hơn 14 giây ở HD hoặc 24 giây ở 480p. Tua lùi xa có thể cần tải lại dữ liệu. Có thể tắt **Giải phóng RAM của đoạn đã xem** trong hồ sơ. Cài đặt có hiệu lực với video mở tiếp theo. Không ép giảm độ phân giải để đạt ngưỡng RAM.

| Phím | Tác vụ |
|---|---|
| Space hoặc K | Phát hoặc tạm dừng |
| J / L | Lùi / tiến 10 giây |
| ← / → | Lùi / tiến 5 giây |
| ↑ / ↓ | Thay đổi âm lượng 5% |
| M / C | Bật, tắt tiếng / phụ đề |
| F / P | Toàn màn hình / cửa sổ nổi |
| Esc | Đóng bảng phụ hoặc trở về cửa sổ chính |
| ⌘ L hoặc Ctrl L | Đưa con trỏ vào ô tìm kiếm |

## Mở ứng dụng

- macOS 13 trở lên trên Apple Silicon. Giải nén và mở **Feather Tube.app**. Bản thử ký cục bộ bằng chữ ký ad hoc, chưa được Apple công chứng. macOS có thể yêu cầu xác nhận ứng dụng tải xuống.
- Windows 10/11 x64. Giải nén cả thư mục và chạy **FeatherTube.exe**. Giữ thư mục ui và WebView2Loader.dll cạnh tệp exe. Cần [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Bản thử được biên dịch chéo, chưa ký số và chưa chạy trên Windows.
- Ứng dụng dùng chung định danh và dữ liệu cục bộ với v0.7, v0.8 và v0.9. Tránh mở hai phiên thường cùng lúc khi đang sửa hàng đợi.

## Xem, đăng nhập và tìm video

1. Bấm biểu tượng hồ sơ ở góc phải để **Đăng nhập YouTube**. Cửa sổ đăng nhập riêng sẽ tự đóng sau khi đồng bộ xong Trang chủ để giữ mức RAM thấp. Trang chủ hiển thị ngay danh sách cache gần nhất và tự đồng bộ lại khi cache cũ hơn 30 phút (hoặc khi bấm **Làm mới**). Có thể dùng **Đăng xuất & xóa phiên** bất cứ lúc nào.
2. Nhập từ khóa và bấm **Tìm** hoặc Enter. Kết quả YouTube được đọc qua WebView ẩn và hiển thị ngay trong ứng dụng kèm ảnh đại diện kênh, thời lượng và lượt xem. Không cần nhập khóa API.
3. Bấm **Gợi ý** khi phát để lấy danh sách video tương tự từ YouTube. Khi không lấy được dữ liệu, ứng dụng dùng gợi ý cục bộ. Bật **Tự mở video tương tự khi phát** trong hồ sơ để tự tải khi cửa sổ rộng hơn 760 px. Tìm kiếm và lấy gợi ý có thể làm tăng RAM tạm thời.
4. Dán liên kết watch, youtu.be, Shorts, live hoặc mã video 11 ký tự rồi nhấn **Phát**. Với từ khóa giống mã video 11 ký tự, dùng Option + Enter trên Mac hoặc Alt + Enter trên Windows để tìm. Liên kết có mốc t=1m30s bắt đầu từ giây 90.
5. Nhấn **Nổi** để ghim chính cửa sổ phát. Kéo vùng trống để di chuyển, kéo cạnh để đổi kích thước. **Phóng to** trả cửa sổ về kích thước ban đầu. Thoát toàn màn hình trước khi ghim. Đây là chế độ cửa sổ luôn ở trên, không dùng Picture in Picture của hệ điều hành.
6. Bấm **+** hoặc Shift + Enter sau khi dán liên kết để xếp hàng, tối đa 100 mục. Hàng đợi chỉ tạo danh sách hiển thị khi mở, không tải trước video.
7. Di chuột lên video và bấm **Tự động** hoặc độ phân giải trên thanh dưới, bên cạnh tốc độ phát. Trong cửa sổ nổi, nút này nằm ở góc trên bên phải. Chọn mức video hỗ trợ, chẳng hạn **1080p**, hoặc **Tự động** để YouTube tự điều chỉnh. Khi đổi mức, video có thể cần vài giây để tải. Di chuột lên nút để xem độ phân giải hiện tại. Hai cửa sổ dùng chung lựa chọn của video đang xem.
8. **Dừng** gỡ trình phát và giữ vị trí gần nhất. Trên Mac, ứng dụng tạo lại WebView khi lưu trạng thái thành công và ô nhập trống. Windows tải lại giao diện cục bộ trong cùng điều kiện. **Xem tiếp** mở lại video đã lưu. Vị trí xem được ghi theo nhịp khoảng 10 giây khi phát và khi dừng.

Danh sách chất lượng phụ thuộc vào trình phát nhúng YouTube. Nếu nút vẫn mờ sau khi video bắt đầu phát hoặc mức đã chọn không áp dụng, bấm **Mở trên YouTube** ở cửa sổ chính. Feather Tube dùng giao diện nội bộ của trình phát cho tính năng này. Giao diện đó có thể thay đổi.

## Bộ nhớ và quyền riêng tư

- macOS 26.5 trở lên dùng chế độ WebKit tăng cường bảo mật, chạy JavaScript bằng trình thông dịch để giảm chi phí JIT cho trình phát. Tùy nội dung, cách này có thể tăng tải CPU. Mac cũ dùng thiết lập WebKit mặc định. Tham số --standard khôi phục thiết lập mặc định của app khi khởi chạy từ Terminal.
- Khi thu nhỏ cửa sổ Windows, ứng dụng yêu cầu WebView2 giảm bộ nhớ nếu runtime hỗ trợ và trả về mức bình thường khi khôi phục. Windows dùng chung môi trường WebView2 cho cửa sổ chính và kết quả. App yêu cầu V8 ưu tiên kích thước bộ nhớ. Runtime có thể bỏ qua tham số. Tùy chọn --jitless dành cho đo thử, có thể ảnh hưởng tương thích. Dùng --standard để chạy không kèm gợi ý tối ưu V8. Khởi động lại ứng dụng khi đổi cấu hình.
- Hàng đợi, tùy chọn, lịch sử và mốc xem nằm trong localStorage. Tìm kiếm, lấy gợi ý và phát video cần Internet. Ứng dụng dùng [trình nhúng tăng cường quyền riêng tư](https://support.google.com/youtube/answer/171780?hl=vi) khi chưa đăng nhập và tên miền YouTube thông thường khi đã đăng nhập. Giao diện dùng [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) và mã điều khiển trong khung phát. Tài khoản YouTube của ứng dụng dùng chung giữa các hồ sơ cục bộ.
- Khi giới hạn bộ đệm, ứng dụng chỉ yêu cầu dọn dữ liệu cũ nếu nguồn phát hỗ trợ, không bận cập nhật và có ít nhất 10 giây tải trước. Bỏ qua quảng cáo được nhận diện, nội dung trực tiếp, luồng mã hóa có MediaKeys, lúc tua và tạm dừng. Mức tiêu thụ phụ thuộc video, phần cứng, phiên đăng nhập và phiên bản WebView. 200 MB là mục tiêu cho cả nhóm tiến trình.

## Đo RAM

Gói ZIP có thư mục bench. Mở Terminal hoặc PowerShell trong thư mục đã giải nén cạnh ứng dụng, dùng Python 3.10 trở lên. Chọn tên tệp kết quả mới mỗi lần. Chế độ `--probe` mở một phiên riêng tắt tiếng, chuyển tự động từ đường dẫn YouTube sang Phát nhẹ và yêu cầu 1080p. Đồng hồ bắt đầu khi video tiến lên ở đúng 1920 × 1080. Đóng cửa sổ thử sẽ dừng phép đo. Không thao tác trên cửa sổ trong lúc đo.

Các lệnh dưới đây đo 10 phút. Để đo cửa sổ gọn, thêm `--compact`. Để đo chế độ nổi, thêm `--floating` vào cuối lệnh đầu và chọn tên tệp khác cho cả hai lệnh. Đo ở cửa sổ chính và cửa sổ nổi trong các lượt riêng. Tên tệp JSONL phải chưa tồn tại.

### macOS

```sh
python3 bench/mac.py "Feather Tube.app" mac-run.jsonl XKHEtdqhLK8 600
python3 bench/report.py mac-run.jsonl macOS
```

### Windows x64

```powershell
py bench/windows.py .\FeatherTube.exe win-run.jsonl --seconds 600
py bench/report.py win-run.jsonl Windows
```

Báo cáo HTML, CSV và bản tóm tắt JSON nằm cạnh JSONL. Trên Windows có thể nhấp đúp **Benchmark-1080p.cmd** ở thư mục ứng dụng để đo 600 giây và mở báo cáo. Chọn tên tệp mới khi chạy lệnh thủ công. Mac dùng physical footprint của ứng dụng và các dịch vụ WebKit do macOS quy cho ứng dụng. Windows dùng private working set của ứng dụng và cây tiến trình WebView2. Hai thước đo khác nhau. Lượt đo chỉ đạt khi đủ 600 giây, các mẫu đều hợp lệ và dưới 200.000.000 byte, khoảng cách giữa hai mẫu không quá 10 giây. Không tua video trong lúc đo. RAM khởi động được ghi trong JSONL nhưng không tính vào các chỉ số khi phát.

### Kiểm tra chuyển video liên tục

Chạy bài riêng sau khi kết thúc đo phát liên tục. Đóng cửa sổ để ngắt sớm. Bài kiểm tra mở ba video công khai luân phiên ở chế độ tắt tiếng. Sau lần mở đầu, ứng dụng chuyển 20 lần, mỗi lần chờ hai mẫu liên tiếp đúng video, đúng 1080p, thời gian và số khung hình cùng tăng. Giới hạn chờ là 19 giây mỗi lần. Thời gian báo cáo có cả thời gian xác nhận, không phải thời gian tới khung hình đầu tiên.

- macOS dùng `python3 bench/switch.py "Feather Tube.app" mac-switch.jsonl`
- Windows dùng `py bench/switch.py .\FeatherTube.exe win-switch.jsonl`

CSV ghi từng lần chuyển, số khung phát, có dùng lại trình phát hay không và RAM lấy mẫu. Cột `peak_sample_MB` để trống khi không lấy được mẫu đầy đủ trong lần chuyển đó. Tiêu chí ổn định là mở đầu và cả 20 lần chuyển đều thành công, không nhiều hơn một iframe tại thời điểm kiểm tra, không còn iframe sau khi dừng. Mục tiêu 200 MB áp dụng cho bài phát liên tục. Dữ liệu chuyển video được báo riêng để thấy đỉnh RAM khi tải luồng mới.

## Biên dịch từ mã nguồn

- Mac có Xcode Command Line Tools. Chạy `sh mac/build.sh` tại thư mục nguồn. Bản dựng nằm trong build. Dùng SDK macOS 26.5 trở lên và Swift 6.3 trở lên để có nhánh tối ưu JIT.
- Windows x64 dùng Rust stable MSVC, Visual Studio C++ Build Tools và Windows SDK. Chạy `.\windows\build.ps1` trong PowerShell. Kết quả nằm trong windows/dist. Bản phân phối hiện tại được biên dịch cho x86_64-pc-windows-gnu bằng LLVM-MinGW.
- ui/index.html chứa giao diện và trình phát. ui/search.js xử lý liên kết video người dùng chọn. mac/main.swift quản lý AppKit và WKWebView. windows/src/main.rs quản lý Tao, Wry và WebView2. Chế độ đo Windows dùng chung bộ đọc trạng thái phát trong mac/probe.js.

Chạy kiểm thử ngoại tuyến bằng Node.js với lệnh `node --test tests/controls.test.cjs tests/quality.test.cjs tests/switch.test.cjs tests/web.test.cjs tests/scroll.test.cjs`.

Từ mã nguồn trên Mac, chạy `python3 tests/filtercheck.py "build/Feather Tube.app" filter-test.jsonl` để kiểm tra bật, tắt rồi bật lại bộ lọc với example.com. Kịch bản chỉ bổ sung tên miền này vào bản sao tạm của ứng dụng và không thay đổi danh sách phát hành.
