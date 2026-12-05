@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js no esta instalado. Instalalo desde https://nodejs.org/
  echo Tambien puedes abrir index.html con un servidor local de tu eleccion.
  pause
  exit /b 1
)
echo Iniciando Cubemundo en http://localhost:8080/
start "Cubemundo - servidor" /min cmd /c "node tools\serve.mjs 8080"
timeout /t 2 >nul
start "" "http://localhost:8080/"
echo El servidor se esta ejecutando en una ventana minimizada.
echo Cierra esa ventana para detenerlo.
timeout /t 3 >nul
