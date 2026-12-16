@echo off
rem ztrayit build script: build VS2022 project using canonical checked-in project files
rem usage: build.bat [d|r]   r=lib-release (default)  d=lib-debug (explicit only)
rem note: src\ztrayit-vs2022.vcxproj is the canonical project; stale zmake regeneration is skipped
setlocal EnableDelayedExpansion
pushd "%~dp0"

set "CFG=lib-release"
if /I "%~1"=="d" set "CFG=lib-debug"
if /I "%~1"=="debug" set "CFG=lib-debug"

if not exist "src\ztrayit-vs2022.vcxproj" (
    echo Canonical project missing: src\ztrayit-vs2022.vcxproj
    goto :fail
)
if not exist "ztrayit-vs2022.sln" (
    echo Solution missing: ztrayit-vs2022.sln
    goto :fail
)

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

rem Optional override to avoid overwriting a running/locked exe during local verification:
rem   set ZTRAYIT_TARGET_NAME=ztrayit-local && build.bat r
set "TARGET_ARG="
if defined ZTRAYIT_TARGET_NAME set "TARGET_ARG=/p:TargetName=%ZTRAYIT_TARGET_NAME%"

echo === msbuild %CFG% x64 (canonical project) ===
if defined TARGET_ARG (
    "%MSBUILD%" "ztrayit-vs2022.sln" /p:Configuration=%CFG% /p:Platform=x64 %TARGET_ARG% /m /v:m /nologo
) else (
    "%MSBUILD%" "ztrayit-vs2022.sln" /p:Configuration=%CFG% /p:Platform=x64 /m /v:m /nologo
)
if errorlevel 1 goto :fail

if not exist bin mkdir bin
for %%D in (zionjs.dll lua51.dll wke.dll msvcp140.dll vcruntime140.dll vcruntime140_1.dll) do (
    rem A running WKE instance may hold the same DLL open.
    fc.exe /b "3rdparty\zionjs\bin\%%D" "bin\%%D" >nul 2>nul
    if errorlevel 1 (
        copy /Y "3rdparty\zionjs\bin\%%D" "bin\%%D" >nul || goto :fail
    )
)
if not exist bin\ui mkdir bin\ui
if not exist bin\lang mkdir bin\lang
xcopy /Y /I /Q "src\lang\*.*" "bin\lang\" >nul 2>nul

echo === build ok (%CFG%) ===
popd
exit /b 0

:fail
echo === build FAILED (%CFG%) ===
popd
exit /b 1
