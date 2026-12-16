# Thin wrapper: helper owns launch, PID logs, frames, config backup and graceful exit.
# Review gate: do not invoke until blue-pill approval. Default is ONE exit probe.
param(
    [ValidateSet("Probe", "Matrix")][string]$Mode = "Probe",
    [ValidatePattern("^(off|on)(,(off|on))*$")][string]$Arms = "off,on",
    [ValidateRange(1,100)][int]$Samples = 5,
    [string]$OutDir = "tmp/p0-harness"
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$helper = Join-Path $PSScriptRoot "startup-whitescreen-real.ps1"
$exe = Join-Path $root "bin\ztrayit-d.exe"
$outFull = if ([IO.Path]::IsPathRooted($OutDir)) { $OutDir } else { Join-Path $root $OutDir }
if (Test-Path $outFull) { throw "Output already exists; select a new evidence directory" }
[void](New-Item -ItemType Directory -Path $outFull)
function Write-Json($name, $value) {
    [IO.File]::WriteAllText((Join-Path $outFull $name), (ConvertTo-Json -InputObject $value -Depth 8), (New-Object Text.UTF8Encoding($false)))
}
function Get-Fingerprint {
    $hashes = [ordered]@{}
    $paths = @($exe, $helper, (Join-Path $PSScriptRoot "raw-frame-store.cs"), $PSCommandPath, (Join-Path $root "zmake.lua"), (Join-Path $root "package.json"))
    $paths += @(Get-ChildItem (Join-Path $root "src"), (Join-Path $root "bin\ui") -Recurse -File | Where-Object { $_.FullName -notmatch "\\cache\\" } | ForEach-Object { $_.FullName })
    foreach ($path in ($paths | Sort-Object -Unique)) { $hashes[$path] = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash }
    return $hashes
}
function Assert-NoInstance {
    if (@(Get-Process ztrayit-d -ErrorAction SilentlyContinue).Count -gt 0) { throw "Standard instance occupied; not terminated or replaced" }
}
function Read-ValidatedRun([string]$directory) {
    $runs = @(Get-Content (Join-Path $directory "runs.json") -Raw -Encoding UTF8 | ConvertFrom-Json)
    if ($runs.Count -ne 1) { throw "Expected one registered sample" }
    $rec = $runs[0]
    if ($rec.rawGate -ne $true -or $rec.clockOk -ne $true -or $rec.failed -ne $false -or $rec.verifyOk -ne $true -or $rec.exitGraceful -ne $true -or $rec.exitTrayShutdown -ne $true -or $rec.isolationOk -ne $true -or $rec.pixelGate -ne $true -or $rec.udfGone -ne $true) { throw "Helper evidence gates failed or missing: $directory" }
    return $rec
}
$initial = Get-Fingerprint
Write-Json "fingerprint-before.json" $initial
$isolationId = [guid]::NewGuid().ToString("N").Substring(0,24)
$oldDedup = $env:ZTRAYIT_P0_DEDUP
$rows = New-Object Collections.Generic.List[object]
$status = "failed"
try {
    Assert-NoInstance
    $env:ZTRAYIT_P0_DEDUP = "0"
    $common = @{ StrictExit = $true; IsolationId = $isolationId; ColdUiSamples = 0; ColdWvSamples = 0; ColdBothSamples = 0 }
    # Probe is a single normal launch/exit; priming is only performed for an approved matrix.
    $firstOut = Join-Path $outFull $(if ($Mode -eq "Probe") { "probe" } else { "prime" })
    & $helper @common -OutDir $firstOut -PrimeSamples 1 -WarmSamples 0
    $firstRec = Read-ValidatedRun $firstOut
    if ($Mode -eq "Matrix") {
        for ($i = 1; $i -le $Samples; $i++) {
            foreach ($arm in ($Arms -split ",")) {
                Assert-NoInstance
                if ((ConvertTo-Json -InputObject (Get-Fingerprint) -Compress) -cne (ConvertTo-Json -InputObject $initial -Compress)) { throw "Source/product changed; group invalid" }
                $env:ZTRAYIT_P0_DEDUP = if ($arm -eq "on") { "1" } else { "0" }
                $sampleOut = Join-Path $outFull ("$arm-s$i")
                & $helper @common -OutDir $sampleOut -ReuseWarm -PrimeSamples 0 -WarmSamples 1
                $rec = Read-ValidatedRun $sampleOut
                $rawPath = Join-Path $sampleOut ("raw\" + $rec.tag + ".txt")
                $pidPattern = "\[0*" + $rec.pid + ":"
                $ownLines = @(Get-Content $rawPath -Encoding UTF8 | Where-Object { $_ -match $pidPattern })
                $rows.Add([ordered]@{
                    arm = $arm; sample = $i; run = $rec; raw = $rawPath
                    snapshot = @($ownLines | Where-Object { $_ -match "native_p0_boot_snapshot" }).Count
                    confirmed = @($ownLines | Where-Object { $_ -match "native_p0_boot_confirmed" }).Count
                    skipped = @($ownLines | Where-Object { $_ -match "show_gate_pushstrings_skip" }).Count
                })
                Write-Json "samples.json" @($rows.ToArray())
            }
        }
    }
    $status = "completed"
} catch {
    Write-Json "failure.json" @{ error = $_.Exception.Message; isolationId = $isolationId; time = [DateTimeOffset]::UtcNow.ToString("o") }
    throw
} finally {
    $env:ZTRAYIT_P0_DEDUP = $oldDedup
    $final = Get-Fingerprint
    $unchanged = (ConvertTo-Json -InputObject $final -Compress) -ceq (ConvertTo-Json -InputObject $initial -Compress)
    Write-Json "fingerprint-after.json" $final
    Write-Json "status.json" @{ status = $(if ($unchanged) { $status } else { "invalid-source-product-change" }); unchanged = $unchanged; isolationId = $isolationId; mode = $Mode }
    if (-not $unchanged) { throw "Source/product changed; all group results invalid" }
}
