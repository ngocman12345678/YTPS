# Feather Tube 0.3 · macOS và Windows

Feather Tube phát từng video qua trình phát nhúng của YouTube. Hỗ trợ đăng nhập tài khoản YouTube để đồng bộ Trang chủ gợi ý, tìm kiếm trực tiếp trong ứng dụng, xem danh sách video tương tự, dùng hàng đợi và ghim cửa sổ lên trên các ứng dụng khác.

## Mở ứng dụng

- macOS 13 trở lên trên Apple Silicon. Giải nén và mở **Feather Tube.app**. Bản thử ký cục bộ bằng chữ ký ad hoc, chưa được Apple công chứng. macOS có thể yêu cầu xác nhận ứng dụng tải xuống.
- Windows 10/11 x64. Giải nén cả thư mục và chạy **FeatherTube.exe**. Giữ thư mục ui và WebView2Loader.dll cạnh tệp exe. Cần [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Bản thử được biên dịch chéo, chưa ký số và chưa chạy trên Windows.
- Ứng dụng dùng lại định danh và bộ nhớ cục bộ của v0.1. Tránh mở hai phiên thường cùng lúc khi đang sửa hàng đợi.

## Xem, đăng nhập và tìm video

1. Bấm biểu tượng hồ sơ ở góc phải để **Đăng nhập YouTube**. Cửa sổ đăng nhập riêng sẽ tự đóng sau khi đồng bộ xong Trang chủ để giữ mức RAM thấp. Trang chủ hiển thị ngay danh sách cache gần nhất và tự đồng bộ lại khi cache cũ hơn 30 phút (hoặc khi bấm **Làm mới**). Có thể dùng **Đăng xuất & xóa phiên** bất cứ lúc nào.
2. Nhập từ khóa và bấm **Tìm** hoặc Enter. Kết quả YouTube được đọc qua WebView ẩn và hiển thị ngay trong ứng dụng kèm ảnh đại diện kênh, thời lượng và lượt xem. Không cần nhập khóa API.
3. Khi đang phát video, cột **Video tương tự** tự động lấy danh sách video liên quan từ YouTube (tự lùi về gợi ý cục bộ nếu ngoại tuyến/lỗi).
4. Dán liên kết watch, youtu.be, Shorts, live hoặc mã video 11 ký tự rồi nhấn **Phát**. Với từ khóa giống mã video 11 ký tự, dùng Option + Enter trên Mac hoặc Alt + Enter trên Windows để tìm. Liên kết có mốc t=1m30s bắt đầu từ giây 90.
5. Nhấn **Nổi** để ghim chính cửa sổ phát ở kích thước 480 × 310. Kéo thanh tiêu đề để di chuyển, kéo cạnh để đổi kích thước. **Phóng to** trả cửa sổ về kích thước ban đầu. Thoát toàn màn hình trước khi ghim. Đây là chế độ cửa sổ luôn ở trên, không dùng Picture in Picture của hệ điều hành.
6. Bấm **+** hoặc Shift + Enter sau khi dán liên kết để xếp hàng, tối đa 100 mục. Hàng đợi chỉ tạo danh sách hiển thị khi mở, không tải trước video.
7. Dùng menu chất lượng của YouTube để chọn 1080p nếu video hỗ trợ. Có thể cần bấm phát lại sau khi đổi chất lượng. YouTube có thể tự chọn độ phân giải thấp hơn. **Mở trên YouTube** chuyển sang trình duyệt mặc định khi chủ video cấm phát nhúng hoặc cần đăng nhập.
8. **Dừng** gỡ trình phát và giữ vị trí gần nhất. Trên Mac, ứng dụng tạo lại WebView khi lưu trạng thái thành công và ô nhập trống. Windows tải lại giao diện cục bộ trong cùng điều kiện. **Xem tiếp** mở lại video đã lưu. Vị trí xem được ghi theo nhịp khoảng 10 giây khi phát và khi dừng.

## Bộ nhớ và quyền riêng tư

- macOS 26.5 trở lên dùng chế độ WebKit tăng cường bảo mật, chạy JavaScript bằng trình thông dịch để giảm chi phí JIT cho trình phát. Tùy nội dung, cách này có thể tăng tải CPU. Mac cũ dùng thiết lập WebKit mặc định. Tham số --standard khôi phục thiết lập mặc định của app khi khởi chạy từ Terminal.
- Windows dùng chung môi trường WebView2 cho cửa sổ chính và kết quả. App yêu cầu V8 ưu tiên kích thước bộ nhớ. Runtime có thể bỏ qua tham số. Tùy chọn --jitless dành cho đo thử, có thể ảnh hưởng tương thích. Dùng --standard để chạy không kèm gợi ý tối ưu V8. Khởi động lại ứng dụng khi đổi cấu hình.
- Trang chờ dùng tài nguyên cục bộ. Hàng đợi và mốc xem nằm trong localStorage. Khi tìm kiếm, từ khóa được gửi tới trang kết quả YouTube. Khi phát, app dùng [trình nhúng tăng cường quyền riêng tư](https://support.google.com/youtube/answer/171780?hl=vi) và [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference). Cần Internet. 250 MB là mục tiêu đo cho toàn bộ nhóm tiến trình, không phải giới hạn cưỡng chế.

## Đo 60 phút

Gói ZIP có thư mục bench. Chạy từ thư mục đã giải nén bên cạnh ứng dụng, dùng Python 3.10 trở lên. Chọn tên tệp kết quả mới mỗi lần. Chế độ --probe chỉ dùng khi đo, khởi tạo phiên riêng, tắt tiếng và thử chọn 1080p qua menu trình phát. Nếu giao diện YouTube thay đổi, có thể cần chọn 1080p thủ công trong 90 giây đầu. Đồng hồ bắt đầu khi video thực sự phát 1920 × 1080. Đóng cửa sổ thử sẽ dừng phép đo.

### macOS

```sh
python3 bench/mac.py "Feather Tube.app" mac-run.jsonl
python3 bench/report.py mac-run.jsonl macOS
```

### Windows x64

```powershell
py bench/windows.py .\FeatherTube.exe win-run.jsonl
py bench/report.py win-run.jsonl Windows
```

Báo cáo HTML và CSV nằm cạnh JSONL. Mac dùng physical footprint của ứng dụng và các dịch vụ WebKit do macOS quy cho ứng dụng. Trên Windows dùng private working set của app và cây tiến trình WebView2. Hai thước đo khác nhau. Mức đạt yêu cầu là toàn bộ mẫu hợp lệ dưới 250.000.000 byte với thời gian đủ một giờ. Video thử [Python Full Course](https://www.youtube.com/watch?v=XKHEtdqhLK8) có thể thay đổi chất lượng hoặc quyền phát. Không tua trong khi đo.

## Biên dịch từ mã nguồn

- Mac có Xcode Command Line Tools. Chạy `sh mac/build.sh` tại thư mục nguồn. Bản dựng nằm trong build. Dùng SDK macOS 26.5 trở lên và Swift 6.3 trở lên để có nhánh tối ưu JIT.
- Windows x64 dùng Rust stable MSVC, Visual Studio C++ Build Tools và Windows SDK. Chạy `.\windows\build.ps1` trong PowerShell. Kết quả nằm trong windows/dist. Bản phân phối hiện tại được biên dịch cho x86_64-pc-windows-gnu bằng LLVM-MinGW.
- ui/index.html chứa giao diện và trình phát. ui/search.js xử lý liên kết video người dùng chọn. mac/main.swift quản lý AppKit và WKWebView. windows/src/main.rs quản lý Tao, Wry và WebView2. Chế độ đo Windows dùng chung bộ đọc trạng thái phát trong mac/probe.js.
