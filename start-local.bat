@echo off
REM Starts Azurite, the Azure Functions API and the React dev server in three windows.
REM Run setup first (see README). Uses the Python venv + nodeenv in this folder.
cd /d "%~dp0"
if not exist venv\Scripts\activate.bat (
  echo venv not found. Follow "Windows setup" in README.md first.
  pause
  exit /b 1
)
start "Azurite (storage emulator)" cmd /k "call venv\Scripts\activate.bat && cd api && npm run azurite"
start "Azure Functions API" cmd /k "call venv\Scripts\activate.bat && cd api && npm start"
start "React dev server" cmd /k "call venv\Scripts\activate.bat && cd web && npm run dev"
echo Opened three windows. When they are ready, open http://localhost:5173
