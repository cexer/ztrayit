@echo off
setlocal
cd /d "%~dp0.."
for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -property installationPath`) do set "vs=%%i"
call "%vs%\Common7\Tools\VsDevCmd.bat" -arch=x64 -no_logo >nul
if errorlevel 1 exit /b 1
if not exist tmp\ZuiTemplate mkdir tmp\ZuiTemplate
for %%D in (zionjs.dll lua51.dll) do copy /Y bin\%%D tmp\ZuiTemplate\ >nul || exit /b 1
xcopy /I /E /Y /Q bin\zionjs tmp\ZuiTemplate\zionjs\ >nul || exit /b 1
cl /nologo /MT /O2 /EHsc /std:c++17 /I3rdparty\zionjs\include tests\zui-template-test.cpp 3rdparty\zionjs\lib\zionjs.lib /Fo:tmp\ZuiTemplate\test.obj /Fe:tmp\ZuiTemplate\zui-template-test.exe >tmp\ZuiTemplate\build.log 2>&1
if errorlevel 1 (type tmp\ZuiTemplate\build.log 1>&2 & exit /b 1)
tmp\ZuiTemplate\zui-template-test.exe %*
