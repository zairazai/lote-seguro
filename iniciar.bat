@echo off
rem Arranca LoteSeguro con doble clic y abre el navegador.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js. Instalelo desde https://nodejs.org
  pause
  exit /b 1
)
echo Para detener el sistema, cierre esta ventana.
start "" /min cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:3000"
node src\server.js
echo.
echo El sistema se detuvo. Si dice EADDRINUSE, ya esta abierto en otra ventana.
pause
