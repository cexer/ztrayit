# Isolated real WebView2 uninstall regression:
# copies bin subset + settings/profiles to a temp directory, launches copied exe, clicks 卸载 -> 确定 via real UIA/mouse,
# verifies copied settings/profiles removed while the real user settings/profiles are untouched.
param([string]$OutFile = "tests/reports/ui-cache-real-2026-12-15/uninstall-real.txt")
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$binDir = Join-Path $root "bin"
$realSettings = Join-Path $binDir "settings\settings.xml"
$realProfiles = Join-Path $binDir "settings\profiles.xml"
$realSettingsHash = (Get-FileHash $realSettings -Algorithm SHA256).Hash
$realProfilesHash = (Get-FileHash $realProfiles -Algorithm SHA256).Hash
$settingsBackupLen = (Get-Item $realSettings).Length
$existing = Get-Process -Name "ztrayit-d" -ErrorAction SilentlyContinue
if ($existing) { throw "ztrayit-d.exe already running; stop it before ui-uninstall-real run" }

Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Threading;
public class UiUninstW {
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint dx, uint dy, uint d, UIntPtr e);
    [DllImport("user32.dll")] public static extern IntPtr PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
    public static void Click(int x, int y) { SetCursorPos(x, y); Thread.Sleep(100); mouse_event(0x0002,0,0,0,UIntPtr.Zero); Thread.Sleep(70); mouse_event(0x0004,0,0,0,UIntPtr.Zero); Thread.Sleep(150); }
}
"@

$tmpRoot = Join-Path $env:TEMP ("ztrayit-uninstall-test-" + $PID)
$tmpBin = Join-Path $tmpRoot "bin"
$tmpSettingsDir = Join-Path $tmpBin "settings"
$tmpSettings = Join-Path $tmpSettingsDir "settings.xml"
$tmpProfiles = Join-Path $tmpSettingsDir "profiles.xml"
$cacheDir = Join-Path $tmpRoot "ui-cache"
$lines = New-Object System.Collections.Generic.List[string]
function W($s) { $lines.Add([string]$s); Write-Output ([string]$s) }
$pass = $true
function Check($name, $cond, $detail) {
    if ($cond) { W ("PASS " + $name) } else { $script:pass = $false; W ("FAIL " + $name + " :: " + $detail) }
}
function Read-LogLines($path) { if (-not (Test-Path $path)) { return @() }; try { return @(Get-Content -LiteralPath $path -Encoding UTF8 -ErrorAction Stop) } catch { return @() } }

$proc = $null
$oldPerf = $env:ZTRAYIT_PERF_TRACE
$oldCache = $env:ZTRAYIT_UI_CACHE_DIR
try {
    New-Item -ItemType Directory -Force -Path $tmpSettingsDir | Out-Null
    Copy-Item -Force (Join-Path $binDir "ztrayit-d.exe") $tmpBin
    Copy-Item -Force (Join-Path $binDir "WebView2Loader64.dll") $tmpBin
    Copy-Item -Recurse -Force (Join-Path $binDir "lang") (Join-Path $tmpBin "lang")
    Copy-Item -Recurse -Force (Join-Path $binDir "ui") (Join-Path $tmpBin "ui")
    Copy-Item -Force $realSettings $tmpSettings
    Copy-Item -Force $realProfiles $tmpProfiles
    $env:ZTRAYIT_PERF_TRACE = "1"
    $env:ZTRAYIT_UI_CACHE_DIR = $cacheDir

    $tmpExe = Join-Path $tmpBin "ztrayit-d.exe"
    $proc = Start-Process $tmpExe -ArgumentList "--log-level=info" -WorkingDirectory $tmpBin -PassThru
    $pidNum = $proc.Id
    $logFile = Join-Path $tmpBin ("log\ztrayit-" + (Get-Date -Format "yyyy-MM-dd") + ".log")
    $deadline = [DateTime]::UtcNow.AddMilliseconds(15000)
    $shown = $false
    while ([DateTime]::UtcNow -lt $deadline) {
        $ls = @(Read-LogLines $logFile)
        if (@($ls | Where-Object { $_ -match ("\[" + $pidNum.ToString().PadLeft(8, "0") + ":") -and $_ -match "page_stable_received" }).Count -gt 0) { $shown = $true; break }
        Start-Sleep -Milliseconds 20
    }
    W ("ISOLATED pid=$pidNum stable=$shown tmpBin=$tmpBin")
    Start-Sleep -Milliseconds 300

    $rootEl = [System.Windows.Automation.AutomationElement]::RootElement
    $cond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ProcessIdProperty, $pidNum)
    $script:win = $null
    for ($i = 0; $i -lt 12 -and $script:win -eq $null; $i++) { $script:win = $rootEl.FindFirst([System.Windows.Automation.TreeScope]::Children, $cond); if ($script:win -eq $null) { Start-Sleep -Milliseconds 250 } }
    function AllEls() { if ($script:win -eq $null) { return @() }; return @($script:win.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) }
    for ($i = 0; $i -lt 12; $i++) { if (@(AllEls).Count -gt 20) { break }; Start-Sleep -Milliseconds 300 }
    function FindEl($name, $typePart) { foreach ($e in (AllEls)) { if ($e.Current.Name -eq $name -and ($typePart -eq "" -or $e.Current.ControlType.ProgrammaticName -like "*$typePart*")) { return $e } }; return $null }
    function CenterOf($e) { $r = $e.Current.BoundingRectangle; return @([int]($r.Left + $r.Width / 2), [int]($r.Top + $r.Height / 2)) }

    if ($script:win -ne $null) { [UiUninstW]::SetForegroundWindow([IntPtr]$script:win.Current.NativeWindowHandle) | Out-Null; Start-Sleep -Milliseconds 250 }
    $uninstall = FindEl "卸载" "Button"
    Check "isolated copy boots via runtime loader" ($shown -and @(AllEls).Count -gt 20 -and (Test-Path (Join-Path $cacheDir "components-cache-v4.json"))) ("shown=" + $shown + " descendants=" + @(AllEls).Count + " cache=" + (Test-Path (Join-Path $cacheDir "components-cache-v4.json")))
    if ($uninstall -ne $null) {
        $pt = CenterOf $uninstall
        [UiUninstW]::Click($pt[0], $pt[1])
        Start-Sleep -Milliseconds 500
        $confirmText = $null
        for ($ci = 0; $ci -lt 12 -and $confirmText -eq $null; $ci++) {
            $confirmText = FindEl "卸载：删除配置文件与窗口配置库？" "Text"
            if ($confirmText -eq $null) { foreach ($e in (AllEls)) { if ($e.Current.Name -and $e.Current.Name.Contains("卸载：删除配置文件")) { $confirmText = $e; break } } }
            if ($confirmText -eq $null) { Start-Sleep -Milliseconds 200 }
        }
        $okBtn = FindEl "确定" "Button"
        if ($okBtn -eq $null) { $okBtn = FindEl "取消" "Button" }
        $removedLine = $null
        if ($okBtn -ne $null -and $okBtn.Current.Name -eq "确定") {
            $op = CenterOf $okBtn
            [UiUninstW]::Click($op[0], $op[1])
            $deadlineUn = [DateTime]::UtcNow.AddMilliseconds(2000)
            while ([DateTime]::UtcNow -lt $deadlineUn) {
                $logNow = @(Read-LogLines $logFile) | Where-Object { $_ -match ("\[" + $pidNum.ToString().PadLeft(8, "0") + ":") -and $_ -match "Uninstall: removed" }
                if (@($logNow).Count -gt 0) { $removedLine = @($logNow)[0]; break }
                Start-Sleep -Milliseconds 20
            }
            $settingsImmediate = Test-Path $tmpSettings
            $profilesImmediate = Test-Path $tmpProfiles
            Start-Sleep -Milliseconds 600
        } else {
            W "CONFIRM_OK_BUTTON_MISSING"
            $settingsImmediate = Test-Path $tmpSettings
            $profilesImmediate = Test-Path $tmpProfiles
        }
        $settingsAfter = Test-Path $tmpSettings
        $profilesAfter = Test-Path $tmpProfiles
        if ($settingsAfter) { W ("SETTINGS_RECREATED_MATCHES_ORIG=" + (([System.IO.File]::ReadAllBytes($tmpSettings)).Length -eq $settingsBackupLen)) }
        $tailLines = @(Read-LogLines $logFile | Where-Object { $_ -match ("\[" + $pidNum.ToString().PadLeft(8, "0") + ":") } | Select-Object -Last 12)
        foreach ($tl in $tailLines) { W ("LOG " + $tl) }
        W ("CONFIRM_VISIBLE=" + ($confirmText -ne $null) + " REMOVED_LINE=" + $removedLine + " settingsImmediate=" + $settingsImmediate + " profilesImmediate=" + $profilesImmediate + " settingsAfter=" + $settingsAfter + " profilesAfter=" + $profilesAfter)
        Check "real uninstall confirm removes isolated settings.xml + profiles.xml (removed=2) and leaves real user config untouched" ((-not $settingsImmediate) -and (-not $profilesImmediate) -and ($removedLine -match "removed 2") -and ((Get-FileHash $realSettings -Algorithm SHA256).Hash -eq $realSettingsHash) -and ((Get-FileHash $realProfiles -Algorithm SHA256).Hash -eq $realProfilesHash)) ("settingsImmediate=" + $settingsImmediate + " profilesImmediate=" + $profilesImmediate + " removedLine=" + $removedLine + " realSame=" + (((Get-FileHash $realSettings -Algorithm SHA256).Hash -eq $realSettingsHash) -and ((Get-FileHash $realProfiles -Algorithm SHA256).Hash -eq $realProfilesHash)))
        Check "uninstall keeps separate ui-cache directory untouched" (Test-Path (Join-Path $cacheDir "components-cache-v4.json")) ("cacheExists=" + (Test-Path (Join-Path $cacheDir "components-cache-v4.json")))
    } else {
        Check "uninstall button found" $false "missing"
    }
} finally {
    if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 400
    if ($null -eq $oldPerf) { Remove-Item Env:ZTRAYIT_PERF_TRACE -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_PERF_TRACE = $oldPerf }
    if ($null -eq $oldCache) { Remove-Item Env:ZTRAYIT_UI_CACHE_DIR -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_UI_CACHE_DIR = $oldCache }
    if (Test-Path $tmpRoot) { Remove-Item -Recurse $tmpRoot -ErrorAction SilentlyContinue }
    $outFull = if ([System.IO.Path]::IsPathRooted($OutFile)) { $OutFile } else { Join-Path $root $OutFile }
    $outDir = Split-Path -Parent $outFull
    if ($outDir -and -not (Test-Path $outDir)) { New-Item -ItemType Directory -Force -Path $outDir | Out-Null }
    W ("UNINSTALL_REAL_PASS=" + $pass)
    [System.IO.File]::WriteAllLines($outFull, $lines, (New-Object System.Text.UTF8Encoding($false)))
}
