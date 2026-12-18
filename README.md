# Feather Tube · macOS và Windows

Feather Tube phát từng video qua trình phát nhúng của YouTube. Hỗ trợ đăng nhập tài khoản YouTube để đồng bộ Trang chủ gợi ý, tìm kiếm trực tiếp trong ứng dụng, xem danh sách video tương tự, dùng hàng đợi và ghim cửa sổ lên trên các ứng dụng khác.

## Làm việc trong dự án

Mã nguồn Mac và Windows nằm trong cùng một kho Git. Bắt đầu từ [hướng dẫn biên dịch và kiểm thử](BAT-DAU.md). Tất cả lệnh bên dưới chạy từ thư mục gốc của kho.

| Nền tảng | Biên dịch | Mở ứng dụng |
|---|---|---|
| macOS | `sh mac/build.sh` | `open "build/Feather Tube.app"` |
| Windows | `.\windows\build.ps1` | `.\windows\dist\FeatherTube.exe` |

Tab **YouTube** màu đỏ luôn ở đầu thanh tab. Bấm **+** trên thanh tab để mở web. Hồ sơ Feather Tube vẫn dùng khóa lưu trữ cũ. Dữ liệu của trình duyệt Feather độc lập không được nhập tự động. Mặc định, trang đã xem vẫn ở trong bộ nhớ khi bạn chuyển tab hoặc quay lại YouTube. Liên kết mở trong tab nền chỉ tải khi được chọn lần đầu.

### Thư viện web

- Bấm ghim cạnh thanh địa chỉ để đưa tab lên đầu. Chọn **☆** để lưu, **★** để bỏ dấu trang. Mở biểu tượng sách bên phải nút **Mở** để lọc và xóa từng địa chỉ.
- Lịch sử web và khôi phục phiên mặc định tắt. Mỗi hồ sơ có tối đa 500 dấu trang, 500 địa chỉ gần nhất và 100 tab được lưu để khôi phục. Địa chỉ có thể chứa truy vấn tìm kiếm hoặc tham số riêng tư. Tắt lịch sử sẽ ngừng ghi mới. Chọn **Lịch sử → Xóa lịch sử web** để xóa dữ liệu cũ.
- Khi bật **Khôi phục tab khi mở lại**, các tab web được xếp sau YouTube ở lần mở ứng dụng tiếp theo. Trang chỉ tải khi bạn chọn tab. Biểu mẫu và vị trí cuộn không được lưu qua lần thoát ứng dụng. Bộ lọc bật lại khi khôi phục.
- **Yêu cầu giao diện di động** thay thông tin trình duyệt gửi cho trang. **Tiết kiệm dữ liệu** chặn yêu cầu ảnh và phông chữ, có thể làm mất biểu tượng. Hai tùy chọn áp dụng khi mở hoặc đánh thức tab.

### Ultra Low RAM

Chế độ này bật mặc định cho từng hồ sơ. Chọn **+ → biểu tượng sách bên phải nút Mở → Ultra Low RAM** để bật hoặc tắt. Thay đổi áp dụng khi mở hoặc đánh thức tab web. Nếu đang nhập nội dung, hãy lưu trước khi chuyển tab.

- Trên bảng tin Facebook, ứng dụng đề nghị trình duyệt trì hoãn tải ảnh và video, đồng thời giảm công việc hiển thị bài ngoài màn hình. Video tắt tiếng cách khung nhìn hơn 240 px trong 650 ms có thể bị tạm dừng. Ứng dụng không xóa nguồn video hay bài đăng. Các trang Reel, Watch, cuộc trò chuyện, video có tiếng và PiP được loại trừ khỏi thao tác tạm dừng này.
- Trên Mac, khi đóng trang, cho tab nghỉ hoặc chuyển tên miền trong cùng tab, ứng dụng yêu cầu WebKit dọn bộ nhớ đệm trong RAM. Trang cũ có thể phải tải lại khi quay về. Dùng nút lùi và tiến trên thanh công cụ vì cử chỉ vuốt chuyển trang được tắt trong chế độ này.
- Trên Windows, WebView2 nhận yêu cầu giảm RAM của phần giao diện YouTube khi duyệt web mà không có video đang mở. Khi trở lại, ứng dụng khôi phục mức bình thường nếu cửa sổ đang hiển thị. Việc giảm RAM phụ thuộc WebView2 Runtime.
- Chế độ này không xóa cookie hay dữ liệu đăng nhập, không đóng trình phát YouTube nền và không đặt giới hạn RAM cứng. Một trang đang hoạt động vẫn có thể dùng hàng trăm MB.

Xem [phân tích RAM và cách đo Facebook](#ram-khi-giữ-15-đến-20-tab-và-phát-1080p).

### Facebook

Khi mở liên kết Reel, Watch hoặc video Facebook có mã số, ứng dụng thử mở trình phát nhúng trong cùng tab. Chọn **Facebook đầy đủ** để xem bình luận, đăng nhập hoặc xem video hạn chế. Chọn **Phát nhẹ** để thử lại. Nếu không tìm thấy phần tử video sau khoảng 6,5 giây kể từ lúc tải xong trình nhúng, ứng dụng thử mở trang gốc. Có thể cần bấm phát. Chất lượng và khả năng xem phụ thuộc từng video. Đổi chế độ sẽ tải lại trang và có thể mất mốc phát. Trong hồ sơ, bạn có thể tắt tự chuyển Facebook riêng với YouTube.

### RAM theo tiến trình

Mở ứng dụng, sau đó chạy `python3 bench/live.py` trên Mac hoặc `py -3 bench/live.py` trên Windows tại thư mục gốc dự án. Dùng Python 3.10 trở lên. Nếu mở nhiều phiên, thêm PID ứng dụng vào cuối lệnh. Thêm `--once` để xem một lần hoặc nhấn Ctrl+C để dừng cập nhật mỗi 5 giây. Dùng `--seconds 120 --csv ram.csv` để ghi 2 phút vào một tệp mới theo PID. Công cụ chỉ lưu số liệu tiến trình, không ghi URL hay nội dung trang. Mac dùng physical footprint, Windows dùng private working set. Chỉ số giữa hai nền tảng không tương đương. Xem phần đo RAM bên dưới để chạy thử có ghi báo cáo.

## Phát nhẹ tự động

Mở một liên kết video YouTube trong **Web**. Với địa chỉ trực tiếp, Feather Tube mở trình phát nhúng ngay, giữ mốc thời gian trong liên kết và không tạo trang YouTube đầy đủ. Khi Google chuyển hướng hoặc YouTube thay đổi địa chỉ trong cùng trang, ứng dụng nhận diện địa chỉ video rồi giải phóng trang web. Kết quả trong tab nền chỉ phát khi được chọn. Trang tìm kiếm, kênh và danh sách không có video cụ thể vẫn mở trong Web.

- **Web đầy đủ** đưa bạn về trang gốc, gồm bình luận và danh sách phát. Trang tải lại tại mốc đang xem nếu có thể. Feather Tube giữ video vừa chọn ở chế độ web trong tab đó để tránh chuyển qua lại. Khi bạn mở video khác, Phát nhẹ tự động hoạt động lại. Hãy lưu biểu mẫu trước khi rời một trang.
- Muốn luôn xem YouTube đầy đủ, vào **Hồ sơ** và bỏ chọn **Tự chuyển video YouTube sang Phát nhẹ**. Nút **Phát nhẹ** trên thanh tab cho phép chuyển thủ công ở chế độ Web. Ứng dụng đọc thời điểm phát một lần rồi giải phóng trang đầy đủ. Nếu không đọc được, trình phát dùng mốc của liên kết hoặc bắt đầu từ đầu.
- Khi bạn mở video YouTube khác trong tab web, chế độ tự động sẽ chuyển sang tab YouTube và thay video đang phát. Khi phát nhẹ, Feather Tube chỉ phát video được chọn. Tab web và trình phát có phiên đăng nhập riêng. Nếu chủ kênh hạn chế phát nhúng, chọn **Web đầy đủ**.
- Trong **Hồ sơ → Cỡ cửa sổ**, chọn **Gọn** (720 × 480) hoặc **Tiêu chuẩn** (960 × 620). Có thể kéo để đổi kích thước. Kích thước hiển thị và độ phân giải video giải mã là hai thông số riêng. Để ưu tiên 1080p, chọn mức này trong mục **Chất lượng ưu tiên**. Mức thực tế còn phụ thuộc video và YouTube.

## Mở liên kết trong tab mới

Để mở kết quả Google trong tab mới, nhấp chuột phải vào liên kết rồi chọn **Mở liên kết trong tab mới**. Bạn cũng có thể giữ **⌘ Command** trên Mac hoặc **Ctrl** trên Windows khi nhấp chuột trái. Tab có chấm xanh sẽ tải khi bạn chọn, nên có thể tiếp tục xem các kết quả khác trên Google. Nhấp chuột trái bình thường vẫn mở kết quả trong tab hiện tại.

Khi bạn bấm một liên kết HTTP dùng cổng mặc định, Feather Tube thử mở đích bằng HTTPS trong tab hiện tại. Nếu trang yêu cầu quay lại HTTP, ứng dụng sẽ chặn. Thanh địa chỉ vẫn chỉ nhận địa chỉ HTTPS, tên miền hoặc từ khóa tìm kiếm Google.

## Thanh tab và phát nền

Tab **YouTube** cố định bên trái, có màu riêng và không có nút đóng. Dấu **+** thêm tab web vào cuối danh sách. Nếu mở nhiều tab, bạn có thể cuộn ngang danh sách tab web. Các tab web được ghim đứng sau YouTube.

Khi chuyển sang web, video đang chạy tiếp tục phát trong tab YouTube. Trang đang duyệt chiếm toàn bộ chiều rộng. Biểu tượng sóng âm trên tab YouTube cho biết video đang phát nền. Bấm YouTube để trở lại đúng trình phát đó. Video đã tạm dừng vẫn giữ trạng thái tạm dừng. Cửa sổ nổi chỉ mở khi bạn chủ động bấm **Nổi**.

Chuyển về YouTube hoặc dừng video vẫn giữ các tab web đang mở. Đóng tab web cuối cùng sẽ kết thúc phiên web và trở về YouTube.

### Chất lượng và RAM

- Trình phát yêu cầu chất lượng thấp khi chuyển sang tab web. Khi cửa sổ báo trạng thái bị ẩn, ứng dụng cũng yêu cầu mức thấp. Mức tạm không ghi đè lựa chọn đã xác nhận trong hồ sơ. Khi xem lại, nếu mức ưu tiên không có, ứng dụng thử mức thấp hơn theo danh sách video.
- Khi đã biết các mức chất lượng, ứng dụng gửi lệnh trực tiếp và bỏ qua phản hồi của lệnh cũ. Kiểm tra lại trạng thái trong khung phát sau 32 ms thay cho 120 ms. Độ trễ thực còn phụ thuộc mạng, bộ đệm, quảng cáo và cách YouTube chuyển luồng. Chế độ Tự động do YouTube quyết định độ phân giải.
- Mức chất lượng và khả năng phát khi thu nhỏ cửa sổ còn phụ thuộc vào video, kết nối và hệ điều hành.
- Mac dùng cấu hình WebKit tiết kiệm bộ nhớ cho cả trang web và trình phát trên các máy hỗ trợ. Thêm `--standard` khi chạy từ dòng lệnh nếu một trang không tương thích. Trên Windows, ứng dụng yêu cầu giảm bộ nhớ cho phần giao diện khi thu nhỏ nếu WebView2 hỗ trợ.

## Tìm kiếm trên web

Nhập từ khóa vào thanh địa chỉ và nhấn Enter để tìm bằng Google. Nhập tên miền hoặc dán liên kết HTTPS để mở trực tiếp. Nút **Google** trên tab mới mở trang chủ Google. Ô tìm video vẫn tìm trên YouTube.

## Giữ trạng thái tab và vị trí cuộn

Dùng **+** để mở tab, bấm tên tab để chuyển và **×** để đóng. **Giữ trạng thái tab** được bật mặc định cho từng hồ sơ, kể cả khi dùng Ultra Low RAM. Mỗi tab đã truy cập giữ riêng trang, bản nháp, vị trí cuộn và lịch sử tiến/lùi. Tab nền có thể dùng thêm RAM. Khi bật thêm **Ultra Low RAM**, ứng dụng giảm công việc của tab ẩn mà vẫn giữ đối tượng trang.

- Trên Mac, ứng dụng tách vùng hiển thị khỏi cửa sổ và gắn lại đúng kích thước khi bạn quay về. Trên macOS 14 trở lên, ứng dụng dùng [inactiveSchedulingPolicy của WebKit](https://developer.apple.com/documentation/webkit/wkpreferences/inactiveschedulingpolicy-swift.property) để tạm ngưng trang đã tải xong và đang rảnh. Khi mở thêm trang với ít nhất bốn tab nền, ứng dụng yêu cầu dọn bộ đệm trong RAM tối đa một lần mỗi 15 giây cho thao tác này.
- Trên Windows, ứng dụng đặt mức RAM thấp cho tab ẩn, sau đó gọi [TrySuspend của WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2_3#trysuspend) khi trang đã tải xong và không phát âm thanh. Nếu WebView2 từ chối, ứng dụng vẫn giữ trang. Khi quay lại, ứng dụng yêu cầu tiếp tục chạy và hiển thị lại vùng web.
- Trình phát YouTube cố định hoạt động riêng. Trên trang nền tạm ngưng, hoạt ảnh hoặc cập nhật tức thời có thể bị trễ. Để ưu tiên cập nhật nền, tắt **Ultra Low RAM** trước khi mở tab, vẫn để **Giữ trạng thái tab** bật.

Tùy chọn nằm trong **+ → biểu tượng sách bên phải nút Mở → Giữ trạng thái tab**. Khi tắt, các trang đang giữ sẽ nghỉ từ lần rời trang tiếp theo. Hãy lưu biểu mẫu trước khi rời trang trong chế độ này. Tab nghỉ lưu địa chỉ HTTPS, chế độ lọc và vị trí cuộn dọc trong RAM. Nếu trang không phản hồi trong 220 ms, ứng dụng ưu tiên chuyển tab. Khi trở lại, ứng dụng tải lại trang và cuộn khi địa chỉ khớp. Nếu nội dung xuất hiện chậm, ứng dụng thử lại có giới hạn và dừng khi bạn tương tác. Bảng cuộn nội bộ, trang đổi địa chỉ, nội dung thay đổi hoặc biểu mẫu chưa gửi có thể không khôi phục chính xác.

Đóng tab, đổi hồ sơ hay thoát ứng dụng sẽ giải phóng trang. Khôi phục tab sau khi thoát chỉ lưu địa chỉ và tùy chọn. Đổi bộ lọc hoặc chuyển sang trình phát nhẹ thay thế trang hiện tại. Website có thể tự cập nhật và hệ điều hành có thể thu hồi tiến trình khi thiếu RAM.

Để so sánh hai chế độ trong phiên tạm với Facebook và GitHub, dùng các lệnh sau. Trên Windows thay `python3 bench/web.py "build/Feather Tube.app"` bằng `py -3 bench/web_windows.py .\windows\dist\FeatherTube.exe`. Mỗi lần dùng tên tệp mới.

```sh
python3 bench/web.py "build/Feather Tube.app" keep.jsonl --keep
python3 bench/web.py "build/Feather Tube.app" discard.jsonl --discard
```

## Giữ đăng nhập web

- Trên macOS 14 trở lên và Windows x64, mỗi hồ sơ Feather Tube có kho dữ liệu web riêng trên máy. Sau khi cập nhật từ chế độ tạm, hãy đăng nhập lại một lần trên từng trang. Chọn **Duy trì đăng nhập** nếu trang cung cấp tùy chọn này.
- Mở lại cùng hồ sơ để dùng phiên đã lưu. Bạn có thể đóng hết tab, chuyển sang YouTube hoặc khởi động lại ứng dụng. Hai tùy chọn **Lưu lịch sử web** và **Khôi phục tab khi mở lại** chỉ quản lý danh sách địa chỉ. Tắt chúng không xóa cookie.
- Để kết thúc phiên, đăng xuất trực tiếp trên trang web. Phiên của trình phát YouTube độc lập với các tab web. Các hồ sơ cục bộ không có mật khẩu riêng. Người khác sử dụng cùng tài khoản máy có thể chuyển sang hồ sơ của bạn.
- Ứng dụng dùng kho dữ liệu của [WebKit](https://developer.apple.com/documentation/webkit/wkwebsitedatastore) và [WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/multi-profile-support). Mỗi trang quyết định [thời hạn cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies). Trang có thể yêu cầu đăng nhập lại. Các trang cần cửa sổ bật lên hoặc hạn chế trình duyệt nhúng vẫn có thể gặp lỗi đăng nhập.
- Trên macOS 13, dữ liệu web của từng hồ sơ chỉ được giữ đến khi thoát ứng dụng. Các phiên đo RAM luôn dùng dữ liệu tạm.

## Lọc quảng cáo và theo dõi

Mỗi tab mới bật sẵn bộ lọc. Dùng nút hình khiên để chuyển chế độ và tải lại trang nếu một tính năng không hoạt động. Danh sách cục bộ gồm 32 tên miền trong `ui/filters.txt` của mã nguồn. Các yêu cầu đến tên miền trong danh sách và tên miền con được lọc qua WKContentRuleList trên Mac, WebResourceRequested trên Windows. Không gửi lịch sử ra dịch vụ lọc. Bộ lọc không áp dụng cho trình phát YouTube, không lọc hết mọi quảng cáo, bài tài trợ hoặc theo dõi nằm trên cùng tên miền với trang. Một trang có thể rất nặng ngay cả khi bật bộ lọc.

## RAM khi giữ 15 đến 20 tab và phát 1080p

Trong **+ → biểu tượng sách bên phải nút Mở**, bật **Giữ trạng thái tab** và **Ultra Low RAM**. Hai tùy chọn dưới đây được lưu theo hồ sơ, mặc định tắt.

- **Đọc GitHub nhẹ** áp dụng khi mở địa chỉ github.com trong tab mới. Ứng dụng giữ trang HTML, CSS, ảnh và liên kết, chặn các tập lệnh giao diện ở `github.githubassets.com/assets/`. Một số menu, thao tác tải thêm và trình sửa mã có thể không hoạt động. Muốn dùng đủ chức năng, tắt tùy chọn rồi mở địa chỉ trong tab mới. Các trang đã mở giữ nguyên trạng thái.
- **Giữ chất lượng YouTube khi duyệt web** dừng việc tự chuyển sang chất lượng thấp khi sang tab web. Chọn 1080p trong trình phát trước khi chuyển tab. Nếu để Tự động, YouTube vẫn có thể đổi độ phân giải. Tắt tùy chọn khi chỉ nghe nhạc để giảm RAM và băng thông.

Trên Mac M1, bài đo 15 tab có đọc GitHub nhẹ và phát 1080p trong 10 phút ghi nhận đỉnh 1.642,40 MB, giữ nguyên trang ở 30/30 lượt. [Báo cáo và phạm vi thử nghiệm trên máy này](build/checks/signed/Ket-qua.md).

### Đo 10 phút với Facebook đã đăng nhập

Chỉ dùng bài này nếu bạn muốn truy cập Facebook bằng **hồ sơ Cá nhân có sẵn trong Feather Tube**. Cần macOS 14 trở lên hoặc Windows x64 có WebView2, Python 3.10 trở lên. Đăng nhập trực tiếp trong ứng dụng trước khi đo nếu phiên đã hết hạn. Trên Windows, nên thoát phiên Feather Tube khác trước khi đo để tránh dùng chung tiến trình WebView2.

Khi bật cờ `--signed-hd`, chỉ tab https://www.facebook.com/ dùng hồ sơ Cá nhân. Trình phát, GitHub và các tab tìm kiếm dùng kho tạm hoặc InPrivate. Đo bằng cửa sổ thử riêng, không sao chép cookie, không lưu nội dung bảng tin, thông tin tài khoản hay giá trị biểu mẫu. Bộ đo xác nhận đồng thời vùng bảng tin, điều khiển tài khoản và việc không có biểu mẫu đăng nhập. Các cờ xác nhận được kiểm tra lại mỗi lần quay về Facebook. Nếu Facebook thay đổi giao diện, bộ đo có thể không nhận ra phiên.

Kịch bản mặc định mở 1 bảng tin, 11 kho mã GitHub, 2 trang kết quả tìm kiếm YouTube và 1 trình phát 1080p tắt tiếng. Cờ `--twenty` thêm 5 kho GitHub. Dùng `--full-web` để chạy đối chứng với tập lệnh GitHub đầy đủ. Cờ `--quick` chạy một vòng kiểm tra ngắn và không được tính là bài 10 phút. Mỗi lần dùng tên tệp mới.

Trên Mac chạy từ thư mục gốc.

```sh
python3 bench/endurance.py "build/Feather Tube.app" mac-hd.jsonl --retained --signed-hd
python3 bench/retained_report.py mac-hd.jsonl
```

Trên Windows, nhấp đúp **windows/dist/Benchmark-HD-Facebook.cmd** cho 15 tab hoặc chạy trong PowerShell.

```powershell
.\windows\dist\Benchmark-HD-Facebook.cmd --twenty
```

Tệp HTML, JSON và CSV được lưu cạnh nhật ký JSONL. Các lệnh không có `--signed-hd` vẫn dùng phiên tạm. Bài 10 phút bắt đầu khi cả 14 hoặc 19 trang web đã tải nội dung và video 1920 × 1080 đã tăng cả thời gian phát lẫn số khung hình trong nền. Bộ đo kiểm tra 30 hoặc 40 lượt quay lại trang. Điều kiện đạt gồm đỉnh RAM dưới 2.000 MB, không mất mẫu RAM, không có khoảng trống lấy mẫu quá 5 giây, video chạy 1080p ở mọi mẫu, không lỗi hay tạm dừng, không tải lại trang và không mất xác nhận Facebook. Số liệu chỉ phản ánh các mẫu đo. Bảng tin và tài nguyên của từng kho mã có thể khác nhau theo thời điểm.

## Đo 15 tab web và trình phát YouTube trong 10 phút

Bài đo này dùng **Giữ trạng thái tab** và **Ultra Low RAM** trong phiên tạm. Không đăng nhập, không thao tác trong cửa sổ đo. Năm tab mỗi dịch vụ Facebook, GitHub, YouTube và một trình phát cố định tạo thành 16 tab. Các địa chỉ cụ thể nằm trong `bench/retained.js`. Facebook có thể yêu cầu đăng nhập. Số liệu của trang đăng nhập không đại diện cho bảng tin cá nhân. Video thử tắt tiếng và có thể hạ chất lượng khi phát nền.

Sau khi tải xong 15 trang, ứng dụng bắt đầu tính 600 giây, chuyển qua mỗi trang hai lượt và quay về trình phát ở cuối từng vòng. Mỗi lần quay lại trang, bộ đo đối chiếu mã tab và một số ngẫu nhiên chỉ tồn tại trong tài liệu hiện tại. Báo cáo còn đếm sự kiện tải trang từ bộ máy web. Việc đối chiếu phát hiện thay tài liệu, không đảm bảo trang không tự cập nhật nội dung bên trong.

### Mac

```sh
python3 bench/endurance.py "build/Feather Tube.app" mac-live.jsonl --retained
python3 bench/retained_report.py mac-live.jsonl
```

### Windows

Bấm đúp `windows/dist/Benchmark-16-tabs.cmd` hoặc chạy từ thư mục gốc với Python 3.10 trở lên, PowerShell và WebView2 Runtime.

```powershell
py -3 bench/endurance_windows.py .\windows\dist\FeatherTube.exe win-live.jsonl --retained
py -3 bench/retained_report.py win-live.jsonl
```

Dùng tên JSONL mới mỗi lần. Báo cáo HTML, CSV và JSON nằm cạnh tệp đo. HTML có bảng theo từng PID, đồ thị RAM, số lượt đối chiếu tài liệu và tình trạng phát video. Mẫu thiếu tiến trình bị loại khỏi thống kê. Chỉ số Mac là physical footprint, Windows là private working set. Không đối chiếu trực tiếp số MB giữa hai hệ điều hành.

Thêm `--quick` vào lệnh đo để chạy kiểm tra ngắn một vòng. Trên Mac, thêm `--attached` khi dùng `--retained` để đo đối chứng với cách giữ tab cũ. Chế độ đối chứng vẫn giữ trang và cùng bộ lọc, bỏ qua bước tách vùng hiển thị và dọn bộ đệm khi mở nhiều trang.

## Bài đo bổ sung với Wikipedia và phát video

Bộ đo chạy trong phiên thử tạm, không đăng nhập và tắt tiếng. Khởi động YouTube ở 1080p, sau đó mở trang đăng nhập Facebook, trang chủ GitHub và 14 bài Wikipedia. Chỉ bắt đầu tính 600 giây khi đã nạp từng trang. Giữ đủ 16 địa chỉ, đánh thức từng tab, quay về video bốn lần trong lượt đo và thử khôi phục lần cuối sau khi kết thúc. Mỗi chặng kéo dài khoảng 30 giây. Không chạy đồng thời các bài đo khác. Dùng tên tệp mới cho mỗi lần chạy, không thao tác vào cửa sổ đo. Thời gian chuẩn bị tùy mạng.

### Mac

Chạy từ thư mục gốc dự án. Dùng Python 3.10 trở lên và codesign. Bộ đo tự thêm kịch bản vào bản sao tạm của ứng dụng.

```sh
python3 bench/endurance.py "build/Feather Tube.app" mac-16tabs.jsonl
python3 bench/endurance_report.py mac-16tabs.jsonl
```

### Windows

Chạy từ thư mục gốc dự án. Dùng Python 3.10 trở lên, PowerShell và Microsoft Edge WebView2.

```powershell
py bench/endurance_windows.py .\windows\dist\FeatherTube.exe win-16tabs.jsonl
py bench/endurance_report.py win-16tabs.jsonl --windows
```

Báo cáo HTML, CSV và JSON nằm cạnh nhật ký JSONL. RAM tính cho ứng dụng cùng các tiến trình WebView liên quan, 1 MB bằng 1.000.000 byte. Mac đo physical footprint, Windows đo private working set. Không so sánh trực tiếp hai chỉ số này.

## Kiểm tra nhanh các chế độ

Phiên tự động dùng Facebook công khai chưa đăng nhập, GitHub và video YouTube tắt tiếng. Bài thử chuyển giữa các tab, kiểm tra riêng video, sau đó phát cùng lúc với từng trang web. Trình phát phải giữ kích thước hiển thị tối thiểu 200 × 200 px, tiếp tục tăng thời gian và số khung hình, ở 1080p khi xem và tối đa 360p khi phát nền. Chạy trên máy rảnh, không thao tác vào phiên thử. Dùng tên tệp chưa có. Đo dưới dạng MB thập phân, không so sánh trực tiếp số liệu hai hệ điều hành vì cách tính khác nhau.

### macOS

Bộ đo tạo bản sao tạm và cần công cụ codesign. Chạy trong thư mục gốc dự án.

```sh
python3 bench/web.py "build/Feather Tube.app" mac-tabs.jsonl
python3 bench/tabs_report.py mac-tabs.jsonl
```

### Windows

Cần Python 3.10+, PowerShell và WebView2 Runtime có hỗ trợ InPrivate. Chạy trong thư mục gốc dự án.

```powershell
py bench/web_windows.py .\windows\dist\FeatherTube.exe win-tabs.jsonl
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

- macOS 13 trở lên trên Apple Silicon. Mở **build/Feather Tube.app**. Bản thử ký cục bộ bằng chữ ký ad hoc, chưa được Apple công chứng. macOS có thể yêu cầu xác nhận ứng dụng tải xuống.
- Windows 10/11 x64. Chạy **windows/dist/FeatherTube.exe**. Giữ thư mục ui và WebView2Loader.dll cạnh tệp exe. Cần [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Bản thử được biên dịch chéo, chưa ký số và chưa chạy trên Windows.
- Ứng dụng dùng chung định danh và dữ liệu cục bộ với v0.7, v0.8 và v0.9. Tránh mở hai phiên thường cùng lúc khi đang sửa hàng đợi.

## Xem, đăng nhập và tìm video

1. Bấm biểu tượng hồ sơ ở góc phải để **Đăng nhập YouTube**. Cửa sổ đăng nhập riêng sẽ tự đóng sau khi đồng bộ xong Trang chủ để giữ mức RAM thấp. Trang chủ hiển thị ngay danh sách cache gần nhất và tự đồng bộ lại khi cache cũ hơn 30 phút (hoặc khi bấm **Làm mới**). Có thể dùng **Đăng xuất & xóa phiên** bất cứ lúc nào.
2. Nhập từ khóa và bấm **Tìm** hoặc Enter. Kết quả YouTube được đọc qua WebView ẩn và hiển thị ngay trong ứng dụng kèm ảnh đại diện kênh, thời lượng và lượt xem. Không cần nhập khóa API.
3. Bấm **Gợi ý** khi phát để lấy danh sách video tương tự từ YouTube. Khi không lấy được dữ liệu, ứng dụng dùng gợi ý cục bộ. Bật **Tự mở video tương tự khi phát** trong hồ sơ để tự tải khi cửa sổ rộng hơn 760 px. Tìm kiếm và lấy gợi ý có thể làm tăng RAM tạm thời.
4. Dán liên kết watch, youtu.be, Shorts, live hoặc mã video 11 ký tự rồi nhấn **Phát**. Với từ khóa giống mã video 11 ký tự, dùng Option + Enter trên Mac hoặc Alt + Enter trên Windows để tìm. Liên kết có mốc t=1m30s bắt đầu từ giây 90.
5. Nhấn **Nổi** để ghim chính cửa sổ phát. Kéo vùng trống để di chuyển, kéo cạnh để đổi kích thước. **Phóng to** trả cửa sổ về kích thước ban đầu. Thoát toàn màn hình trước khi ghim. Đây là chế độ cửa sổ luôn ở trên, không dùng Picture in Picture của hệ điều hành.
6. Bấm **+** trong ô tìm video hoặc Shift + Enter sau khi dán liên kết để xếp hàng, tối đa 100 mục. Hàng đợi chỉ tạo danh sách hiển thị khi mở, không tải trước video.
7. Di chuột lên video và bấm **Tự động** hoặc độ phân giải trên thanh dưới, bên cạnh tốc độ phát. Trong cửa sổ nổi, nút này nằm ở góc trên bên phải. Chọn mức video hỗ trợ, chẳng hạn **1080p**, hoặc **Tự động** để YouTube tự điều chỉnh. Khi đổi mức, video có thể cần vài giây để tải. Di chuột lên nút để xem độ phân giải hiện tại. Hai cửa sổ dùng chung lựa chọn của video đang xem.
8. **Dừng** gỡ trình phát và giữ vị trí gần nhất. Trên Mac, ứng dụng tạo lại WebView khi đã lưu trạng thái, ô nhập trống và không còn tab web. Windows tải lại giao diện cục bộ trong cùng điều kiện. **Xem tiếp** mở lại video đã lưu. Vị trí xem được ghi theo nhịp khoảng 10 giây khi phát và khi dừng.

Danh sách chất lượng phụ thuộc vào trình phát nhúng YouTube. Nếu nút vẫn mờ sau khi video bắt đầu phát hoặc mức đã chọn không áp dụng, bấm **Mở trên YouTube** ở cửa sổ chính. Feather Tube dùng giao diện nội bộ của trình phát cho tính năng này. Giao diện đó có thể thay đổi.

## Bộ nhớ và quyền riêng tư

- macOS 26.5 trở lên dùng chế độ WebKit tăng cường bảo mật, chạy JavaScript bằng trình thông dịch để giảm chi phí JIT cho trình phát. Tùy nội dung, cách này có thể tăng tải CPU. Mac cũ dùng thiết lập WebKit mặc định. Tham số --standard khôi phục thiết lập mặc định của app khi khởi chạy từ Terminal.
- Khi thu nhỏ cửa sổ Windows, ứng dụng yêu cầu WebView2 giảm bộ nhớ nếu runtime hỗ trợ và trả về mức bình thường khi khôi phục. Windows dùng chung môi trường WebView2 cho cửa sổ chính và kết quả. App yêu cầu V8 ưu tiên kích thước bộ nhớ. Runtime có thể bỏ qua tham số. Tùy chọn --jitless dành cho đo thử, có thể ảnh hưởng tương thích. Dùng --standard để chạy không kèm gợi ý tối ưu V8. Khởi động lại ứng dụng khi đổi cấu hình.
- Hàng đợi, tùy chọn, lịch sử và mốc xem nằm trong localStorage. Tìm kiếm, lấy gợi ý và phát video cần Internet. Ứng dụng dùng [trình nhúng tăng cường quyền riêng tư](https://support.google.com/youtube/answer/171780?hl=vi) khi chưa đăng nhập và tên miền YouTube thông thường khi đã đăng nhập. Giao diện dùng [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) và mã điều khiển trong khung phát. Tài khoản YouTube của ứng dụng dùng chung giữa các hồ sơ cục bộ.
- Khi giới hạn bộ đệm, ứng dụng chỉ yêu cầu dọn dữ liệu cũ nếu nguồn phát hỗ trợ, không bận cập nhật và có ít nhất 10 giây tải trước. Bỏ qua quảng cáo được nhận diện, nội dung trực tiếp, luồng mã hóa có MediaKeys, lúc tua và tạm dừng. Mức tiêu thụ phụ thuộc video, phần cứng, phiên đăng nhập và phiên bản WebView. 200 MB là mục tiêu cho cả nhóm tiến trình.

## Đo RAM

Mở Terminal hoặc PowerShell tại thư mục gốc dự án, dùng Python 3.10 trở lên. Chọn tên tệp kết quả mới mỗi lần. Chế độ `--probe` mở một phiên riêng tắt tiếng, chuyển tự động từ đường dẫn YouTube sang Phát nhẹ và yêu cầu 1080p. Đồng hồ bắt đầu khi video tiến lên ở đúng 1920 × 1080. Đóng cửa sổ thử sẽ dừng phép đo. Không thao tác trên cửa sổ trong lúc đo.

Các lệnh dưới đây đo 10 phút. Để đo cửa sổ gọn, thêm `--compact`. Để đo chế độ nổi, thêm `--floating` vào cuối lệnh đầu và chọn tên tệp khác cho cả hai lệnh. Đo ở cửa sổ chính và cửa sổ nổi trong các lượt riêng. Tên tệp JSONL phải chưa tồn tại.

### macOS

```sh
python3 bench/mac.py "build/Feather Tube.app" mac-run.jsonl XKHEtdqhLK8 600
python3 bench/report.py mac-run.jsonl macOS
```

### Windows x64

```powershell
py bench/windows.py .\windows\dist\FeatherTube.exe win-run.jsonl --seconds 600
py bench/report.py win-run.jsonl Windows
```

Báo cáo HTML, CSV và bản tóm tắt JSON nằm cạnh JSONL. Trên Windows có thể nhấp đúp **Benchmark-1080p.cmd** ở thư mục ứng dụng để đo 600 giây và mở báo cáo. Chọn tên tệp mới khi chạy lệnh thủ công. Mac dùng physical footprint của ứng dụng và các dịch vụ WebKit do macOS quy cho ứng dụng. Windows dùng private working set của ứng dụng và cây tiến trình WebView2. Hai thước đo khác nhau. Lượt đo chỉ đạt khi đủ 600 giây, các mẫu đều hợp lệ và dưới 200.000.000 byte, khoảng cách giữa hai mẫu không quá 10 giây. Không tua video trong lúc đo. RAM khởi động được ghi trong JSONL nhưng không tính vào các chỉ số khi phát.

### Kiểm tra chuyển video liên tục

Chạy bài riêng sau khi kết thúc đo phát liên tục. Đóng cửa sổ để ngắt sớm. Bài kiểm tra mở ba video công khai luân phiên ở chế độ tắt tiếng. Sau lần mở đầu, ứng dụng chuyển 20 lần, mỗi lần chờ hai mẫu liên tiếp đúng video, đúng 1080p, thời gian và số khung hình cùng tăng. Giới hạn chờ là 19 giây mỗi lần. Thời gian báo cáo có cả thời gian xác nhận, không phải thời gian tới khung hình đầu tiên.

- macOS dùng `python3 bench/switch.py "build/Feather Tube.app" mac-switch.jsonl`
- Windows dùng `py bench/switch.py .\windows\dist\FeatherTube.exe win-switch.jsonl`

CSV ghi từng lần chuyển, số khung phát, có dùng lại trình phát hay không và RAM lấy mẫu. Cột `peak_sample_MB` để trống khi không lấy được mẫu đầy đủ trong lần chuyển đó. Tiêu chí ổn định là mở đầu và cả 20 lần chuyển đều thành công, không nhiều hơn một iframe tại thời điểm kiểm tra, không còn iframe sau khi dừng. Mục tiêu 200 MB áp dụng cho bài phát liên tục. Dữ liệu chuyển video được báo riêng để thấy đỉnh RAM khi tải luồng mới.

## Biên dịch từ mã nguồn

- Mac có Xcode Command Line Tools. Chạy `sh mac/build.sh` tại thư mục nguồn. Bản dựng nằm trong build. Dùng SDK macOS 26.5 trở lên và Swift 6.3 trở lên để có nhánh tối ưu JIT.
- Windows x64 dùng Rust stable MSVC, Visual Studio C++ Build Tools và Windows SDK. Chạy `.\windows\build.ps1` trong PowerShell. Kết quả nằm trong windows/dist. Bản phân phối hiện tại được biên dịch cho x86_64-pc-windows-gnu bằng LLVM-MinGW.
- ui/index.html chứa giao diện và trình phát. ui/search.js xử lý liên kết video người dùng chọn. mac/main.swift quản lý AppKit và WKWebView. windows/src/main.rs quản lý Tao, Wry và WebView2. Chế độ đo Windows dùng chung bộ đọc trạng thái phát trong mac/probe.js.

Chạy kiểm thử ngoại tuyến bằng Node.js với lệnh `node --test tests/controls.test.cjs tests/quality.test.cjs tests/switch.test.cjs tests/web.test.cjs tests/scroll.test.cjs`.

Từ mã nguồn trên Mac, chạy `python3 tests/filtercheck.py "build/Feather Tube.app" filter-test.jsonl` để kiểm tra bật, tắt rồi bật lại bộ lọc với example.com. Kịch bản chỉ bổ sung tên miền này vào bản sao tạm của ứng dụng và không thay đổi danh sách phát hành.
