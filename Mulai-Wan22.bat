@echo off
setlocal
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" (
  set "PYTHONEXE=.venv\Scripts\python.exe"
) else (
  set "PYTHONEXE=python"
)
if not exist "Wan2.2\generate.py" (
  echo Instal Wan2.2 dan bobot TI2V-5B dahulu. Lihat README.md.
  pause
  exit /b 1
)
"%PYTHONEXE%" runtime\wifi.py --wan ".\Wan2.2" --weights ".\Wan2.2-TI2V-5B"
pause
