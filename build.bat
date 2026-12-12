@echo off
rem ztrayit build script: generate VS2022 project files and build
rem usage: build.bat [d|r]   d=lib-debug(default)  r=lib-release
setlocal EnableDelayedExpansion
pushd "%~dp0"

set "MODE=d"
if /I "%~1"=="r" set "MODE=r"
if /I "%~1"=="release" set "MODE=r"

if "%MODE%"=="r" (set "CFG=lib-release") else (set "CFG=lib-debug")

echo === zmake generate (vs2022) ===
call zmake.bat vs2022
if errorlevel 1 goto :fail

rem locate MSBuild
set "MSBUILD="
set "VSWHERE=%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe"
if exist "%VSWHERE%" (
    for /f "usebackq delims=" %%i in (`"%VSWHERE%" -latest -products * -requires Microsoft.Component.MSBuild -find MSBuild\**\Bin\MSBuild.exe`) do set "MSBUILD=%%i"
)
if not defined MSBUILD set "MSBUILD=C:\Program Files\Microsoft Visual Studio\2022\Community\MSBuild\Current\Bin\MSBuild.exe"
if not exist "%MSBUILD%" (
    echo MSBuild not found: "%MSBUILD%"
    goto :fail
)

echo === msbuild %CFG% x64 ===
"%MSBUILD%" "ztrayit-vs2022.sln" /p:Configuration=%CFG% /p:Platform=x64 /m /v:m /nologo
if errorlevel 1 goto :fail

if not exist bin mkdir bin
xcopy /Y /I /Q "3rdparty\webview2\WebView2Loader64.dll" "bin\" >nul 2>nul
if not exist bin\web mkdir bin\web
xcopy /Y /I /Q "src\ui\web\*.*" "bin\web\" >nul 2>nul
if not exist bin\lang mkdir bin\lang
xcopy /Y /I /Q "src\lang\*.*" "bin\lang\" >nul 2>nul
copy /Y "src\trayit.std" "bin\trayit.std" >nul 2>nul

echo === build ok (%CFG%) ===
popd
exit /b 0

:fail
echo === build FAILED (%CFG%) ===
popd
exit /b 1