# Feather Tube 1.0 · Mã nguồn

Mở thư mục này trong trình soạn thảo. Chạy các lệnh dưới đây tại thư mục chứa tệp này. Bạn có thể di chuyển cả thư mục sang máy khác. Hãy giữ nguyên cấu trúc bên trong vì hai nền tảng dùng chung giao diện và một số tệp hỗ trợ.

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
node --test tests/controls.test.cjs tests/quality.test.cjs tests/switch.test.cjs tests/web.test.cjs tests/scroll.test.cjs
```

## Cấu trúc dự án

- `ui/` chứa giao diện và trình phát dùng chung.
- `mac/` chứa mã Swift, cấu hình và biểu tượng macOS.
- `windows/` chứa mã Rust, Cargo.lock, biểu tượng và tập lệnh Windows.
- `tests/` chứa kiểm thử giao diện, liên kết và bộ lọc.
- `bench/` chứa công cụ đo RAM và tạo báo cáo. Các tập lệnh Python cần Python 3.10 trở lên.

Xem [README.md](README.md) để tìm hiểu tính năng và cách đo RAM. Các đường dẫn tới ứng dụng có sẵn trong README dành cho gói phát hành. Khi dùng mã nguồn, ứng dụng sau khi biên dịch nằm trong `build/` trên Mac hoặc `windows/dist/` trên Windows.
