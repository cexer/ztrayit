SET currentDir=%~dp0
IF DEFINED zmakeInPath GOTO makeProj

:initPath
SET zmakeInPath=1
SET PATH=%currentDir%tools\zmake\bin;%PATH%

:makeProj
CD /d "%currentDir%"
"%currentDir%tools\zmake\bin\zmake.bat" %*