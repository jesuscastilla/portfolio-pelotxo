@echo off
chcp 65001 >nul
setlocal
title DiploTech - Puesta a punto posformateo (winget)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0postinstall-diplotech.ps1" %*
endlocal
