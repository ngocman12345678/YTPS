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
set "OUT=win-16-tabs-%RANDOM%-%RANDOM%"
echo Feather Tube - Do RAM 10 phut sau khi tai xong 15 tab va trinh phat YouTube.
echo De cua so thu phat lien tuc. Ket qua duoc luu trong thu muc ung dung.
%PY% bench\endurance_windows.py ".\FeatherTube.exe" "%OUT%.jsonl" --retained
if errorlevel 1 goto failed
%PY% bench\retained_report.py "%OUT%.jsonl"
if errorlevel 1 goto failed
start "" "%OUT%.html"
exit /b 0
:failed
echo Khong hoan tat phep do. Kiem tra ket noi, WebView2 va quyen ghi thu muc.
pause
exit /b 1
