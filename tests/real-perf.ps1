# Real WebView2 / native startup timing and process-local DPI scale simulation.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File tests/real-perf.ps1
# Optional: -ColdSamples 3 -WarmSamples 3 -OutDir tmp/real-perf
# Notes:
#  - Never modifies system DPI/scaling/resolution/registry.
#  - DPI simulation uses process-local env ZTRAYIT_TEST_RASTER_SCALE (WebView2 RasterizationScale),
#    not system DPI and not WM_DPICHANGED; GetDpiForWindow stays real.
#  - Clears only this app's WebView2 temp user-data folder for "cold" samples.
#  - Backs up bin/settings/settings.xml + profiles.xml bytes and restores them in finally.
param(
    [int]$ColdSamples = 3,
    [int]$WarmSamples = 3,
    [string]$OutDir = "tmp/real-perf",
    [string]$DpiScaleCsv = "1.25,1.5,1.75,2",
    [int]$DpiSamples = 1,
    [switch]$SkipTiming,
    [switch]$SkipDpiCssMin,
    [switch]$SkipDpiMinWindow,
    [switch]$SkipMinSizeProbe
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$DpiScales = @($DpiScaleCsv -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" })
$exe = Join-Path $root "bin\ztrayit-d.exe"
$binDir = Join-Path $root "bin"
$settingsPath = Join-Path $binDir "settings\settings.xml"
$profilesPath = Join-Path $binDir "settings\profiles.xml"
$outFull = if ([System.IO.Path]::IsPathRooted($OutDir)) { $OutDir } else { Join-Path $root $OutDir }
if (-not (Test-Path $outFull)) { New-Item -ItemType Directory -Force -Path $outFull | Out-Null }
$dataDir = Join-Path $env:TEMP "ztrayit\webview2-data"

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class RealPerfW {
    [DllImport("user32.dll")] public static extern IntPtr PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
    public delegate bool EnumProc(IntPtr h, IntPtr l);
    public struct RECT { public int Left, Top, Right, Bottom; }
}
"@

$existing = Get-Process -Name "ztrayit-d" -ErrorAction SilentlyContinue
if ($existing) {
    throw ("ztrayit-d.exe already running (PID " + (($existing | ForEach-Object { $_.Id }) -join ",") + "); stop it before real-perf run")
}

$settingsBackup = [System.IO.File]::ReadAllBytes($settingsPath)
$profilesBackup = [System.IO.File]::ReadAllBytes($profilesPath)
$settingsHashBefore = (Get-FileHash $settingsPath -Algorithm SHA256).Hash
$profilesHashBefore = (Get-FileHash $profilesPath -Algorithm SHA256).Hash

function Read-LogLines([string]$path) {
    if (-not (Test-Path $path)) { return @() }
    try { return @(Get-Content -LiteralPath $path -ErrorAction Stop) } catch { return @() }
}

function Wait-WebViewChildrenGone([int]$timeoutMs = 2500) {
    $deadline = [DateTime]::UtcNow.AddMilliseconds($timeoutMs)
    while ([DateTime]::UtcNow -lt $deadline) {
        $procs = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq "msedgewebview2.exe" -and $_.CommandLine -and $_.CommandLine -match "ztrayit[\\/]webview2-data" }
        if (-not $procs) { return $true }
        Start-Sleep -Milliseconds 60
    }
    return $false
}

function Find-MainHwnd([int]$pidNum) {
    $script:foundHwnd = [IntPtr]::Zero
    $cb = [RealPerfW+EnumProc]{
        param($h, $l)
        $p = 0
        [RealPerfW]::GetWindowThreadProcessId($h, [ref]$p) | Out-Null
        if ($p -eq $pidNum) {
            $cr = New-Object RealPerfW+RECT
            [RealPerfW]::GetClientRect($h, [ref]$cr) | Out-Null
            if (($cr.Right - $cr.Left) -gt 200) { $script:foundHwnd = $h }
        }
        return $true
    }
    [RealPerfW]::EnumWindows($cb, [IntPtr]::Zero) | Out-Null
    return $script:foundHwnd
}

function Get-WindowMetrics([IntPtr]$hwnd) {
    if ($hwnd -eq [IntPtr]::Zero) { return "window=<none> client=<none> hwndDpi=0" }
    $wr = New-Object RealPerfW+RECT
    $cr = New-Object RealPerfW+RECT
    [RealPerfW]::GetWindowRect($hwnd, [ref]$wr) | Out-Null
    [RealPerfW]::GetClientRect($hwnd, [ref]$cr) | Out-Null
    $ww = $wr.Right - $wr.Left; $wh = $wr.Bottom - $wr.Top
    $cw = $cr.Right - $cr.Left; $ch = $cr.Bottom - $cr.Top
    $dpi = [RealPerfW]::GetDpiForWindow($hwnd)
    return ("window={0},{1},{2},{3} winSize={4}x{5} client={6}x{7} hwndDpi={8}" -f $wr.Left, $wr.Top, $wr.Right, $wr.Bottom, $ww, $wh, $cw, $ch, $dpi)
}

function Invoke-Sample([string]$tag, [bool]$cold, [string]$rasterScale, [bool]$minSizeProbe) {
    Write-Output ("RUN " + $tag + " cold=" + $cold + " rasterScale=" + $rasterScale)
    if ($cold -and (Test-Path $dataDir)) {
        [void](Wait-WebViewChildrenGone 1500)
        for ($try = 0; $try -lt 4; $try++) {
            try { Remove-Item -Recurse -Force $dataDir -ErrorAction Stop; break } catch { Start-Sleep -Milliseconds 200 }
        }
        if (Test-Path $dataDir) { Write-Output ("WARN cold dataDir still exists: " + $dataDir) }
    }
    $logFile = Get-ChildItem (Join-Path $binDir "log\ztrayit-*.log") | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $logFile) { throw "no log file" }
    $logPath = $logFile.FullName
    $oldPerf = $env:ZTRAYIT_PERF_TRACE
    $oldScale = $env:ZTRAYIT_TEST_RASTER_SCALE
    $env:ZTRAYIT_PERF_TRACE = "1"
    if ($rasterScale -ne "") { $env:ZTRAYIT_TEST_RASTER_SCALE = $rasterScale } else { Remove-Item Env:ZTRAYIT_TEST_RASTER_SCALE -ErrorAction SilentlyContinue }
    $proc = $null
    try {
        $beforeCount = @(Read-LogLines $logPath).Count
        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        $proc = Start-Process $exe -ArgumentList "--log-level=info" -WorkingDirectory $binDir -PassThru
        $pidNum = $proc.Id
        $pidTag = "\[" + $pidNum.ToString().PadLeft(8, "0") + ":"
        $msgHwnd = [IntPtr]::Zero
        $shown = $false
        $stable = $false
        $deadline = $sw.ElapsedMilliseconds + 10000
        while ($sw.ElapsedMilliseconds -lt $deadline) {
            $lines = @(Read-LogLines $logPath)
            if ($lines.Count -gt $beforeCount) {
                $newLines = @($lines[$beforeCount..($lines.Count - 1)])
                $pidNew = @($newLines | Where-Object { $_ -match $pidTag })
                if (-not $shown) {
                    foreach ($l in $pidNew) {
                        $mm = [regex]::Match($l, "msgWnd=0x([0-9A-Fa-f]+)")
                        if ($mm.Success) {
                            $msgHwnd = [IntPtr][Convert]::ToInt64($mm.Groups[1].Value, 16)
                            [RealPerfW]::PostMessage($msgHwnd, 0x800C, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null
                            $shown = $true
                            break
                        }
                    }
                }
                if ($shown) {
                    $hit = @($pidNew | Where-Object { $_ -match "\[ZTperf\] native page_stable_received" })
                    if ($hit.Count -gt 0) { $stable = $true; break }
                }
            }
            if ($proc.HasExited) { break }
            Start-Sleep -Milliseconds 12
        }
        Start-Sleep -Milliseconds 160
        $all = @(Read-LogLines $logPath)
        $pidLines = @()
        if ($all.Count -gt $beforeCount) { $pidLines = @($all[$beforeCount..($all.Count - 1)] | Where-Object { $_ -match $pidTag }) }
        $outLines = New-Object System.Collections.Generic.List[string]
        $outLines.Add(("SAMPLE tag=" + $tag + " pid=" + $pidNum + " scale=" + $rasterScale + " cold=" + $cold + " shown=" + $shown + " stable=" + $stable + " wallMs=" + [int]$sw.ElapsedMilliseconds))
        foreach ($l in $pidLines) { if ($l -match "\[ZTperf\]") { $outLines.Add($l) } }
        $hwnd = Find-MainHwnd $pidNum
        $outLines.Add(("PHYSICAL " + (Get-WindowMetrics $hwnd)))
        if ($minSizeProbe -and $hwnd -ne [IntPtr]::Zero) {
            [RealPerfW]::SetWindowPos($hwnd, [IntPtr]::Zero, 0, 0, 600, 500, 0x0006) | Out-Null
            Start-Sleep -Milliseconds 350
            $outLines.Add(("MINSIZE_PROBE requested=600x500 " + (Get-WindowMetrics $hwnd)))
            [RealPerfW]::SetWindowPos($hwnd, [IntPtr]::Zero, 0, 0, 1320, 956, 0x0006) | Out-Null
            Start-Sleep -Milliseconds 350
            $outLines.Add(("ENLARGED_PROBE requested=1320x956 " + (Get-WindowMetrics $hwnd)))
        }
        [System.IO.File]::WriteAllLines((Join-Path $outFull ($tag + ".txt")), $outLines, (New-Object System.Text.UTF8Encoding($false)))
        Write-Output ("DONE " + $tag + " pid=" + $pidNum + " shown=" + $shown + " stable=" + $stable)
    } finally {
        if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
        Start-Sleep -Milliseconds 250
        [void](Wait-WebViewChildrenGone 2000)
        if ($null -eq $oldPerf) { Remove-Item Env:ZTRAYIT_PERF_TRACE -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_PERF_TRACE = $oldPerf }
        if ($null -eq $oldScale) { Remove-Item Env:ZTRAYIT_TEST_RASTER_SCALE -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_TEST_RASTER_SCALE = $oldScale }
    }
}

try {
    if (-not $SkipTiming) {
        for ($i = 1; $i -le $ColdSamples; $i++) { Invoke-Sample ("cold-" + $i) $true "" $false }
        for ($i = 1; $i -le $WarmSamples; $i++) { Invoke-Sample ("warm-" + $i) $false "" $false }
    }
    foreach ($sc in $DpiScales) {
        $tagBase = "dpi-" + $sc
        for ($i = 1; $i -le $DpiSamples; $i++) {
            Invoke-Sample ($tagBase + "-" + $i) $false $sc $false
        }
    }
    if (-not $SkipDpiCssMin) {
        # Temporary local settings override (restored in finally below): physical window sized so 1.5x scale keeps CSS >= 880x660.
        $origText = [System.Text.Encoding]::UTF8.GetString($settingsBackup)
        $patched = [regex]::Replace($origText, '<MainWindow[^>]*/>', '<MainWindow x="100" y="20" w="1320" h="956" />')
        [System.IO.File]::WriteAllText($settingsPath, $patched, (New-Object System.Text.UTF8Encoding($false)))
        try {
            Invoke-Sample "dpi-1.5-cssmin" $false "1.5" (-not $SkipMinSizeProbe)
        } finally {
            [System.IO.File]::WriteAllBytes($settingsPath, $settingsBackup)
        }
    }
    if (-not $SkipDpiMinWindow) {
        # Temporary local settings override: physical minimum window 880x660 at RasterizationScale 1.5 (CSS below design min).
        $origText = [System.Text.Encoding]::UTF8.GetString($settingsBackup)
        $patchedMin = [regex]::Replace($origText, '<MainWindow[^>]*/>', '<MainWindow x="100" y="20" w="880" h="660" />')
        [System.IO.File]::WriteAllText($settingsPath, $patchedMin, (New-Object System.Text.UTF8Encoding($false)))
        try {
            Invoke-Sample "dpi-1.5-physicalmin" $false "1.5" $false
        } finally {
            [System.IO.File]::WriteAllBytes($settingsPath, $settingsBackup)
        }
    }
} finally {
    [System.IO.File]::WriteAllBytes($settingsPath, $settingsBackup)
    [System.IO.File]::WriteAllBytes($profilesPath, $profilesBackup)
    $settingsHashAfter = (Get-FileHash $settingsPath -Algorithm SHA256).Hash
    $profilesHashAfter = (Get-FileHash $profilesPath -Algorithm SHA256).Hash
    Write-Output ("CONFIG_RESTORED settingsSame=" + ($settingsHashBefore -eq $settingsHashAfter) + " profilesSame=" + ($profilesHashBefore -eq $profilesHashAfter))
}
Write-Output ("OUT_DIR=" + $outFull)
