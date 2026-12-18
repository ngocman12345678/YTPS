@echo off
setlocal
cd /d "%~dp0"
set "PY=py -3"
py -3 -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if errorlevel 1 (
    python -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
    if errorlevel 1 (
        echo Can cai Python 3.10 tro len de do RAM.
        pause
        exit /b 1
    )
    set "PY=python"
)
set "OUT=win-signed-hd-%RANDOM%-%RANDOM%"
echo Feather Tube - 15 tab, YouTube 1080p va Facebook da dang nhap.
echo Dung phien Facebook cua ho so Ca nhan. Khong sao chep cookie hay noi dung.
echo Can dang nhap Facebook trong Feather Tube truoc khi do va dong ung dung de tinh du RAM.
echo De cua so thu phat lien tuc. Ket qua duoc luu trong thu muc ung dung.
%PY% bench\endurance_windows.py ".\FeatherTube.exe" "%OUT%.jsonl" --retained --signed-hd %*
if errorlevel 1 goto failed
%PY% bench\retained_report.py "%OUT%.jsonl"
if errorlevel 1 goto failed
start "" "%OUT%.html"
exit /b 0
:failed
echo Khong hoan tat phep do. Kiem tra dang nhap Facebook, ket noi, WebView2 va quyen ghi thu muc.
pause
exit /b 1
