# Perftrace-only warm startup control (no screen sampler / no screenshots) to quantify sampler overhead (r276).
# Uses the same fixed bin/ztrayit-d.exe and an existing warm isolated UI cache + warm WebView2 UDF suffix.
param(
    [string]$OutDir = "tests/reports/startup-r276-traceonly",
    [int]$Samples = 3,
    [string]$Suffix = "r276warm",
    [string]$CacheDir = "",
    [int]$TimeoutMs = 12000,
    [int]$SettleMs = 500,
    [string]$StartupOpt = ""
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root "bin\ztrayit-d.exe"
$binDir = Join-Path $root "bin"
$settingsPath = Join-Path $binDir "settings\settings.xml"
$profilesPath = Join-Path $binDir "settings\profiles.xml"
$userCachePath = Join-Path $binDir "ui\cache\components-cache-v4.json"
$logDir = Join-Path $binDir "log"
$outFull = if ([System.IO.Path]::IsPathRooted($OutDir)) { $OutDir } else { Join-Path $root $OutDir }
$rawDir = Join-Path $outFull "raw"
if (-not (Test-Path $rawDir)) { New-Item -ItemType Directory -Force -Path $rawDir | Out-Null }
if ($CacheDir -eq "") { $CacheDir = Join-Path $env:TEMP "ztrayit\r276-startup\ui-cache-warm" }
$cacheFile = Join-Path $CacheDir "components-cache-v4.json"
if (-not (Test-Path $cacheFile)) {
    New-Item -ItemType Directory -Force -Path $CacheDir | Out-Null
    Copy-Item -LiteralPath $userCachePath -Destination $cacheFile -Force
}
$udfDir = Join-Path $env:TEMP ("ztrayit\webview2-data-" + $Suffix)
if (-not (Test-Path $udfDir)) { throw ("warm UDF not found: " + $udfDir) }
function Write-Utf8NoBom([string]$path, [string]$text) {
    [System.IO.File]::WriteAllText($path, $text, (New-Object System.Text.UTF8Encoding($false)))
}
function Get-Sha256([string]$path) {
    if (-not (Test-Path $path)) { return "" }
    return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
}
function Get-DirState([string]$dir) {
    if (-not (Test-Path $dir)) { return @{ exists = $false; files = 0; bytes = 0 } }
    $files = @(Get-ChildItem -LiteralPath $dir -Recurse -File -ErrorAction SilentlyContinue)
    $bytes = 0
    foreach ($f in $files) { $bytes += $f.Length }
    return @{ exists = $true; files = $files.Count; bytes = $bytes }
}
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class R276Win {
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool PostMessageW(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
}
"@
$existing = @(Get-Process -Name "ztrayit-d" -ErrorAction SilentlyContinue)
if ($existing.Count -gt 0) {
    throw ("ztrayit-d.exe already running (PID " + (($existing | ForEach-Object { $_.Id }) -join ",") + ")")
}
$settingsBackup = [System.IO.File]::ReadAllBytes($settingsPath)
$profilesBackup = [System.IO.File]::ReadAllBytes($profilesPath)
$settingsHashBefore = Get-Sha256 $settingsPath
$profilesHashBefore = Get-Sha256 $profilesPath
$userCacheHashBefore = Get-Sha256 $userCachePath
$logPath = Join-Path $logDir ("ztrayit-" + (Get-Date -Format "yyyy-MM-dd") + ".log")
function Read-LogChunk([string]$path, [ref]$offset) {
    $result = @()
    if (-not (Test-Path $path)) { return $result }
    $fs = $null
    try {
        $fs = [System.IO.File]::Open($path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite -bor [System.IO.FileShare]::Delete)
        if ($fs.Length -le $offset.Value) { return $result }
        [void]$fs.Seek($offset.Value, [System.IO.SeekOrigin]::Begin)
        $len = [int]($fs.Length - $offset.Value)
        if ($len -gt 4194304) { $len = 4194304 }
        $buf = New-Object byte[] $len
        $read = $fs.Read($buf, 0, $len)
        $lastNl = -1
        for ($i = $read - 1; $i -ge 0; $i--) { if ($buf[$i] -eq 10) { $lastNl = $i; break } }
        if ($lastNl -ge 0) {
            $text = [System.Text.Encoding]::UTF8.GetString($buf, 0, $lastNl + 1)
            $offset.Value += ($lastNl + 1)
            $result = @($text -split "`r?`n" | Where-Object { $_ -ne "" })
        }
    } catch { } finally { if ($fs) { $fs.Dispose() } }
    return $result
}
function Stop-OwnProcessGracefully([System.Diagnostics.Process]$proc, [string]$pidPattern, $allPidLines, [string]$logFile, [ref]$logOff, [int]$timeoutMs = 10000) {
    $res = @{ graceful = $false; trayShutdown = $false; forced = $false; exitMs = -1; msgHwnd = ""; posted = $false }
    if ($null -eq $proc) { return $res }
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    foreach ($l in $allPidLines) { if ($l -match $pidPattern -and $l -match "Tray icon manager shutdown") { $res.trayShutdown = $true } }
    if ($proc.HasExited) { $res.graceful = $true; $res.exitMs = 0; return $res }
    $msgHwnd = [IntPtr]::Zero
    foreach ($l in $allPidLines) {
        if ($l -notmatch $pidPattern) { continue }
        $m = [regex]::Match($l, "Ztrayit app initialized:.*msgWnd=0x([0-9A-Fa-f]+)")
        if (-not $m.Success) { $m = [regex]::Match($l, "Tray icon manager initialized: callbackWnd=0x([0-9A-Fa-f]+)") }
        if ($m.Success) { try { $msgHwnd = [IntPtr][Convert]::ToInt64($m.Groups[1].Value, 16) } catch { } }
    }
    if ($msgHwnd -ne [IntPtr]::Zero) {
        $res.msgHwnd = ("0x{0:X}" -f $msgHwnd.ToInt64())
        if ([R276Win]::IsWindow($msgHwnd)) {
            $res.posted = [R276Win]::PostMessageW($msgHwnd, 0x8020, [IntPtr]::Zero, [IntPtr]::Zero)
        }
    }
    while ($sw.ElapsedMilliseconds -lt $timeoutMs) {
        $chunk = @(Read-LogChunk $logFile $logOff)
        foreach ($l in $chunk) {
            if ($l -match $pidPattern) {
                [void]$allPidLines.Add($l)
                if ($l -match "Tray icon manager shutdown") { $res.trayShutdown = $true }
            }
        }
        if ($proc.HasExited) { $res.graceful = $true; break }
        Start-Sleep -Milliseconds 25
    }
    $chunk = @(Read-LogChunk $logFile $logOff)
    foreach ($l in $chunk) {
        if ($l -match $pidPattern) {
            [void]$allPidLines.Add($l)
            if ($l -match "Tray icon manager shutdown") { $res.trayShutdown = $true }
        }
    }
    if (-not $proc.HasExited) {
        $res.forced = $true
        try { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue } catch { }
        Start-Sleep -Milliseconds 150
    }
    $res.exitMs = [int]$sw.ElapsedMilliseconds
    return $res
}

function Get-UdfProcs([string]$suffix) {
    $needle = "webview2-data-" + $suffix
    try {
        return @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($needle) })
    } catch { return @() }
}
function Wait-UdfProcsGone([string]$suffix, [int]$timeoutMs, [bool]$killOwn) {
    $deadline = [DateTime]::UtcNow.AddMilliseconds($timeoutMs)
    while ($true) {
        $procs = Get-UdfProcs $suffix
        if ($procs.Count -eq 0) { return $true }
        if ([DateTime]::UtcNow -ge $deadline) {
            if ($killOwn) {
                foreach ($p in $procs) { try { Stop-Process -Id ([int]$p.ProcessId) -Force -ErrorAction SilentlyContinue } catch { } }
                Start-Sleep -Milliseconds 150
            }
            return ((Get-UdfProcs $suffix).Count -eq 0)
        }
        Start-Sleep -Milliseconds 80
    }
}
$envBackup = @{ suffix = $env:ZTRAYIT_TEST_INSTANCE_SUFFIX; cacheDir = $env:ZTRAYIT_UI_CACHE_DIR; perf = $env:ZTRAYIT_PERF_TRACE; dbg = $env:ZTRAYIT_WEBVIEW_DEBUG_PORT; startupOpt = $env:ZTRAYIT_STARTUP_OPT }
try {
    for ($i = 1; $i -le $Samples; $i++) {
        $tag = "warm-" + $i
        $udfBefore = Get-DirState $udfDir
        $cacheBeforeHash = Get-Sha256 $cacheFile
        $env:ZTRAYIT_TEST_INSTANCE_SUFFIX = $Suffix
        $env:ZTRAYIT_UI_CACHE_DIR = $CacheDir
        $env:ZTRAYIT_PERF_TRACE = "1"
        if ($StartupOpt -ne "") { $env:ZTRAYIT_STARTUP_OPT = $StartupOpt } else { Remove-Item Env:ZTRAYIT_STARTUP_OPT -ErrorAction SilentlyContinue }
        Remove-Item Env:ZTRAYIT_WEBVIEW_DEBUG_PORT -ErrorAction SilentlyContinue
        $logOffset = if (Test-Path $logPath) { (Get-Item -LiteralPath $logPath).Length } else { 0 }
        $allPidLines = New-Object System.Collections.Generic.List[string]
        $launchEpoch = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        $wallSw = [System.Diagnostics.Stopwatch]::StartNew()
        $proc = Start-Process -FilePath $exe -ArgumentList "--log-level=info" -WorkingDirectory $binDir -PassThru
        $pidNum = $proc.Id
        $pidPattern = "\[0*" + $pidNum + ":"
        $stable = $false
        $exitRes = $null
        try {
            while ($wallSw.ElapsedMilliseconds -lt $TimeoutMs) {
                $chunk = @(Read-LogChunk $logPath ([ref]$logOffset))
                foreach ($l in $chunk) {
                    if ($l -match $pidPattern) {
                        [void]$allPidLines.Add($l)
                        if ($l -match "\[ZTperf\] native page_stable_received") { $stable = $true }
                    }
                }
                if ($stable) { break }
                if ($proc.HasExited) { break }
                Start-Sleep -Milliseconds 8
            }
            if ($stable) {
                $settleSw = [System.Diagnostics.Stopwatch]::StartNew()
                while ($settleSw.ElapsedMilliseconds -lt $SettleMs) {
                    $chunk = @(Read-LogChunk $logPath ([ref]$logOffset))
                    foreach ($l in $chunk) { if ($l -match $pidPattern) { [void]$allPidLines.Add($l) } }
                    Start-Sleep -Milliseconds 20
                }
            }
            $chunk = @(Read-LogChunk $logPath ([ref]$logOffset))
            foreach ($l in $chunk) { if ($l -match $pidPattern) { [void]$allPidLines.Add($l) } }
        } finally {
            $exitRes = Stop-OwnProcessGracefully $proc $pidPattern $allPidLines $logPath ([ref]$logOffset) 10000
            $wallDoneMs = [int]$wallSw.ElapsedMilliseconds
            if ($exitRes.forced) { Write-Output ("WARN " + $tag + " graceful exit timed out after 10000ms; force-killed own pid=" + $pidNum) }
        }
        [void](Wait-UdfProcsGone $Suffix 2500 $true)
        Start-Sleep -Milliseconds 100
        $uiReady = $null
        foreach ($l in $allPidLines) {
            if ($l -match "\[ZTui\] ready (.+)$") { try { $uiReady = $Matches[1] | ConvertFrom-Json } catch { } }
        }
        $verifyOk = $false
        if ($uiReady) { $verifyOk = ($uiReady.mode -eq "cache-hit") -and ($uiReady.cacheHits -eq $uiReady.totalComponents) -and ($uiReady.cacheMisses -eq 0) }
        $lines = New-Object System.Collections.Generic.List[string]
        $lines.Add(("SAMPLE tag=" + $tag + " cacheMode=warm wvMode=warm suffix=" + $Suffix + " startupOpt=" + $StartupOpt + " noSampler=1 pid=" + $pidNum + " stable=" + $stable + " timeoutMs=" + $TimeoutMs + " wallDoneMs=" + $wallDoneMs + " launchEpochMs=" + $launchEpoch + " cacheDir=" + $CacheDir + " cacheBeforeSha=" + $cacheBeforeHash + " udfDir=" + $udfDir + " udfBeforeExists=" + $udfBefore.exists + " udfBeforeFiles=" + $udfBefore.files + " udfBeforeBytes=" + $udfBefore.bytes))
        $lines.Add(("FINGERPRINT exeSha=" + (Get-Sha256 $exe) + " userCacheSha=" + (Get-Sha256 $userCachePath)))
        $lines.Add(("CACHE_VERIFY expectWarm=True ok=" + $verifyOk + " mode=" + $(if ($uiReady) { $uiReady.mode } else { "" }) + " cacheHits=" + $(if ($uiReady) { $uiReady.cacheHits } else { "" }) + " totalComponents=" + $(if ($uiReady) { $uiReady.totalComponents } else { "" }) + " compiledCount=" + $(if ($uiReady) { $uiReady.compiledCount } else { "" })))
        $lines.Add("FRAME_SUMMARY noSampler=1")
        $lines.Add(("EXIT graceful=" + $exitRes.graceful + " trayShutdown=" + $exitRes.trayShutdown + " forced=" + $exitRes.forced + " exitMs=" + $exitRes.exitMs + " msgHwnd=" + $exitRes.msgHwnd + " posted=" + $exitRes.posted + " exitGate=" + $(if ($exitRes.trayShutdown) { "TrayIconManager.shutdown" } else { "none" })))
        foreach ($l in $allPidLines) { $lines.Add($l) }
        Write-Utf8NoBom (Join-Path $rawDir ($tag + ".txt")) ($lines -join "`n")
        Write-Output ("DONE " + $tag + " pid=" + $pidNum + " stable=" + $stable + " verifyOk=" + $verifyOk + " mode=" + $(if ($uiReady) { $uiReady.mode } else { "" }) + " exitGraceful=" + $exitRes.graceful + " trayShutdown=" + $exitRes.trayShutdown + " forced=" + $exitRes.forced)
    }
} finally {
    if ($null -eq $envBackup.suffix) { Remove-Item Env:ZTRAYIT_TEST_INSTANCE_SUFFIX -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_TEST_INSTANCE_SUFFIX = $envBackup.suffix }
    if ($null -eq $envBackup.cacheDir) { Remove-Item Env:ZTRAYIT_UI_CACHE_DIR -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_UI_CACHE_DIR = $envBackup.cacheDir }
    if ($null -eq $envBackup.perf) { Remove-Item Env:ZTRAYIT_PERF_TRACE -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_PERF_TRACE = $envBackup.perf }
    if ($null -eq $envBackup.dbg) { Remove-Item Env:ZTRAYIT_WEBVIEW_DEBUG_PORT -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_WEBVIEW_DEBUG_PORT = $envBackup.dbg }
    if ($null -eq $envBackup.startupOpt) { Remove-Item Env:ZTRAYIT_STARTUP_OPT -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_STARTUP_OPT = $envBackup.startupOpt }
    [System.IO.File]::WriteAllBytes($settingsPath, $settingsBackup)
    [System.IO.File]::WriteAllBytes($profilesPath, $profilesBackup)
    $settingsHashAfter = Get-Sha256 $settingsPath
    $profilesHashAfter = Get-Sha256 $profilesPath
    $userCacheHashAfter = Get-Sha256 $userCachePath
    $restoreInfo = ("CONFIG_RESTORED settingsSame=" + ($settingsHashBefore -eq $settingsHashAfter) + " profilesSame=" + ($profilesHashBefore -eq $profilesHashAfter) + " userCacheSame=" + ($userCacheHashBefore -eq $userCacheHashAfter))
    Write-Utf8NoBom (Join-Path $outFull "restore.txt") ($restoreInfo + "`n")
}
Write-Output ("OUT_DIR=" + $outFull)
