# Feather Tube · Mã nguồn

Đây là thư mục làm việc chung cho macOS và Windows. Mở trực tiếp thư mục này trong trình soạn thảo để sửa mã nguồn. Chạy các lệnh dưới đây tại thư mục chứa tệp này. Bạn có thể di chuyển cả thư mục sang máy khác. Hãy giữ nguyên cấu trúc bên trong vì hai nền tảng dùng chung giao diện và một số tệp hỗ trợ.

## macOS trên Apple Silicon

Cài Xcode Command Line Tools, sau đó chạy trong Terminal.

```sh
sh mac/build.sh
open "build/Feather Tube.app"
```

## Windows x64

Cài Rust stable MSVC, Visual Studio C++ Build Tools, Windows SDK và Microsoft Edge WebView2 Runtime. Cargo cần tải thư viện trong lần biên dịch đầu nếu máy chưa có bộ nhớ đệm. Chạy trong PowerShell.

```powershell
.\windows\build.ps1
.\windows\dist\FeatherTube.exe
```

Giữ toàn bộ thư mục `windows/dist` khi chuyển ứng dụng Windows sang máy khác.

## Kiểm thử

Cài Node.js và chạy các bài kiểm thử ngoại tuyến từ thư mục gốc.

```sh
node --test tests/controls.test.cjs tests/quality.test.cjs tests/switch.test.cjs tests/web.test.cjs tests/scroll.test.cjs tests/ultra.test.cjs
```

Chạy `python3 tests/test_retained.py` hoặc `py -3 tests/test_retained.py` để kiểm tra việc phát hiện tải lại và tính RAM theo tiến trình bằng nhật ký mô phỏng. Xem [cách đo 16 tab](README.md#đo-15-tab-web-và-trình-phát-youtube-trong-10-phút).

Trên Mac, chạy thêm `sh tests/web-sessions.sh` để kiểm tra bảng tin mô phỏng và việc giữ đăng nhập khi Ultra Low RAM dọn bộ nhớ. Bài thử chạy ngoại tuyến bằng ứng dụng thử riêng với cookie giả, mở lại qua ba tiến trình và xác minh việc đăng xuất. macOS 13 chỉ kiểm tra chế độ tạm.

Bài [đo Facebook đã đăng nhập và phát 1080p](README.md#ram-khi-giữ-15-đến-20-tab-và-phát-1080p) dùng hồ sơ Cá nhân cho trang Facebook khi người chạy chủ động chọn. Kiểm thử ngoại tuyến không truy cập hồ sơ này.

## Cấu trúc dự án

- `ui/` chứa giao diện và trình phát dùng chung.
- `mac/` chứa mã Swift, cấu hình và biểu tượng macOS.
- `windows/` chứa mã Rust, Cargo.lock, biểu tượng và tập lệnh Windows.
- `tests/` chứa kiểm thử giao diện, liên kết và bộ lọc.
- `bench/` chứa công cụ đo RAM và tạo báo cáo. Các tập lệnh Python cần Python 3.10 trở lên.

Xem [README.md](README.md) để tìm hiểu tính năng và cách đo RAM.
