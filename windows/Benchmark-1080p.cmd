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
set "OUT=win-1080p-%RANDOM%-%RANDOM%"
echo Feather Tube 1.0.1 - Do RAM trong 10 phut o 1080p.
echo De cua so thu phat lien tuc. Ket qua duoc luu trong thu muc ung dung.
%PY% bench\windows.py ".\FeatherTube.exe" "%OUT%.jsonl" --seconds 600
if errorlevel 1 goto failed
%PY% bench\report.py "%OUT%.jsonl" Windows
if errorlevel 1 goto failed
start "" "%OUT%.html"
exit /b 0
:failed
echo Khong hoan tat phep do. Kiem tra ket noi, WebView2 va quyen ghi thu muc.
pause
exit /b 1
