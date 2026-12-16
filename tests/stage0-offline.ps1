# Offline only: parse scripts, compile embedded sampler, exercise actual exit helper.
$ErrorActionPreference = "Stop"
$helper = Join-Path $PSScriptRoot "startup-whitescreen-real.ps1"
foreach ($file in @($helper, (Join-Path $PSScriptRoot "p0-harness.ps1"))) {
    $tokens = $null; $errors = $null
    $ast = [Management.Automation.Language.Parser]::ParseFile($file, [ref]$tokens, [ref]$errors)
    if ($errors.Count) { throw ($errors | Out-String) }
}
# Evaluate the actual default IsolationId expression and native suffix validator rule.
# $ast above is wrapper; evaluate its actual ID assignment as well.
$wrapperIdAst = $ast.Find({ param($n) $n -is [Management.Automation.Language.AssignmentStatementAst] -and $n.Left.Extent.Text -eq '$isolationId' }, $true)
$wrapperId = & ([scriptblock]::Create($wrapperIdAst.Right.Extent.Text))
if ($wrapperId.Length -gt 28) { throw "Wrapper ID exceeds reserved suffix budget" }
$helperAst = [Management.Automation.Language.Parser]::ParseFile($helper, [ref]$tokens, [ref]$errors)
$paramAst = $helperAst.ParamBlock.Parameters | Where-Object { $_.Name.VariablePath.UserPath -eq "IsolationId" }
$base = & ([scriptblock]::Create($paramAst.DefaultValue.Extent.Text))
if ($base.Length -gt 28) { throw "Default base ID exceeds reserved suffix budget" }
foreach ($id in @($base, $wrapperId, ('a' * 28))) {
    $suffixes = @($id + "warm") + @(0..120 | ForEach-Object { $id + "c" + $_ })
    foreach ($suffix in $suffixes) {
        if ($suffix -cnotmatch '^[A-Za-z0-9_-]{1,32}$') { throw "Invalid final native suffix: $suffix" }
    }
}
$text = [IO.File]::ReadAllText($helper)
Add-Type -AssemblyName System.Drawing
foreach ($match in [regex]::Matches($text, '(?ms)^Add-Type[^\n]*-TypeDefinition \(?@"\r?\n(.*?)^"@')) {
    $cs = $match.Groups[1].Value
    if ($cs.Contains("public class FrameSampler")) { $cs += [IO.File]::ReadAllText((Join-Path $PSScriptRoot "raw-frame-store.cs")) }
    Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition $cs
}
$tokens = $null; $errors = $null
$ast = [Management.Automation.Language.Parser]::ParseFile($helper, [ref]$tokens, [ref]$errors)
foreach ($name in @("Read-LogChunk", "Stop-OwnProcessGracefully", "Test-PixelGate", "Get-ClockEvidence", "Get-FrameMetric")) {
    $fn = $ast.Find({ param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq $name }, $true)
    . ([scriptblock]::Create($fn.Extent.Text))
}
function Assert($condition, $message) { if (-not $condition) { throw $message } }
$StrictExit = $true
$log = Join-Path $env:TEMP ("ztrayit-stage0-offline-" + [guid]::NewGuid().ToString("N") + ".log")
[IO.File]::WriteAllText($log, "")
# Harmless non-GUI child; never launches ztrayit or starts the frame sampler.
$child = Start-Process (Join-Path $PSHOME "powershell.exe") -ArgumentList '-NoProfile -Command exit 0' -WindowStyle Hidden -PassThru
$child.WaitForExit()
$pattern = "\[0*" + $child.Id + ":"
$lines = New-Object Collections.Generic.List[string]
$offset = 0L
$res = Stop-OwnProcessGracefully $child $pattern $lines $log ([ref]$offset) 0
Assert (-not $res.graceful -and -not $res.forced) "Exited without shutdown must fail and not claim forced"
[IO.File]::WriteAllText($log, ("[" + $child.Id + ":1] Tray icon manager shutdown`n"))
$offset = 0L
$res = Stop-OwnProcessGracefully $child $pattern $lines $log ([ref]$offset) 0
Assert ($res.graceful -and $res.trayShutdown) "Already-exited process must drain late shutdown log"
$lines.Clear(); $offset = (Get-Item $log).Length
$self = [Diagnostics.Process]::GetCurrentProcess()
$res = Stop-OwnProcessGracefully $self ("\[" + $self.Id + ":") $lines $log ([ref]$offset) 0
Assert (-not $res.graceful -and -not $res.forced -and -not $self.HasExited) "Timeout must leave live process and report failure without forced"
$lines.Clear(); $offset = 0L
$res = Stop-OwnProcessGracefully $child '\[99999999:' $lines $log ([ref]$offset) 0
Assert (-not $res.trayShutdown -and -not $res.graceful) "Foreign PID shutdown must not validate this sample"
$row = [pscustomobject]@{valid='1';fg='1';visible='1';found='1';w='900';h='700';uniq='200';tMs='150';epochMs='1000150';diffFromFinal='0.5';whiteFrac='0.4'}
Assert (Test-PixelGate @($row) 1000000 150 500) "Valid foreground full-frame candidate must pass"
Assert (-not (Test-PixelGate @() 1000000 -1 500)) "No frame must fail"
$row.fg='0'; Assert (-not (Test-PixelGate @($row) 1000000 150 500)) "Obscured frame must fail"
$row.fg='1'; $row.valid='0'; Assert (-not (Test-PixelGate @($row) 1000000 150 500)) "Failed readback must fail"
$row.valid='1'; $row.tMs='NaN'; Assert (-not (Test-PixelGate @($row) 1000000 150 500)) "Invalid time must fail"
$row.tMs='150'; Assert (-not (Test-PixelGate @($row) 1000000 ([double]::NaN) 500)) "Invalid summary time must fail"
$wrapperAst = [Management.Automation.Language.Parser]::ParseFile((Join-Path $PSScriptRoot "p0-harness.ps1"), [ref]$tokens, [ref]$errors)
$fn = $wrapperAst.Find({param($n) $n -is [Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq "Read-ValidatedRun"}, $true)
. ([scriptblock]::Create($fn.Extent.Text))
$fixtureDir = $log + "-fixtures"
[void](New-Item -ItemType Directory -Path $fixtureDir)
$fixture = @{failed=$false;verifyOk=$true;exitGraceful=$true;exitTrayShutdown=$true;isolationOk=$true;pixelGate=$true;udfGone=$true;clockOk=$true;rawGate=$true}
try {
    [IO.File]::WriteAllText((Join-Path $fixtureDir "runs.json"), (ConvertTo-Json -InputObject @($fixture)))
    $null = Read-ValidatedRun $fixtureDir
    foreach ($key in @('verifyOk','exitGraceful','exitTrayShutdown','isolationOk','pixelGate','udfGone','clockOk','rawGate')) {
        $bad = $fixture.Clone(); $bad.Remove($key)
        [IO.File]::WriteAllText((Join-Path $fixtureDir "runs.json"), (ConvertTo-Json -InputObject @($bad)))
        $rejected = $false
        try { $null = Read-ValidatedRun $fixtureDir } catch { $rejected = $true }
        Assert $rejected ("Missing gate must fail: " + $key)
    }
} finally { Remove-Item -LiteralPath (Join-Path $fixtureDir 'runs.json'); Remove-Item -LiteralPath $fixtureDir }
Assert ($null -eq (Get-FrameMetric @{} 'tFinalLikeMs')) "Missing metric must remain unknown, not zero"
Assert ($null -eq (Get-FrameMetric @{tFinalLikeMs='NaN'} 'tFinalLikeMs')) "NaN metric must remain unknown"
# All sampler lifecycle checks below are pure validation; no Prepare/Bind/screen APIs.
[FrameSampler]::ValidateBinding(123, 1000, 1010, 0)
foreach ($args in @(@(0,1000,1010,0),@(123,0,1010,0),@(123,1000,999,0),@(456,1000,1010,123))) {
    $rejected = $false
    try { [FrameSampler]::ValidateBinding($args[0],$args[1],$args[2],$args[3]) } catch { $rejected = $true }
    Assert $rejected "Unready, invalid, early or duplicate PID binding must fail"
}
$nativeLines = @('[123:1] [ZTperf] native process_start tMs=0.036 epochMs=1001530.326')
$c = Get-ClockEvidence $nativeLines 1000100 1001520 1000000 1001535 1001536 2440
Assert ($c.clockOk -and $c.requestToCreatedMs -eq 1420 -and [Math]::Abs($c.finalLikeFromNativeMs - 909.674) -lt .001) "Creation delay must not be counted as native application startup"
foreach ($case in @(
    @{lines=@();ready=1000000;created=1001520;poll=1001536},
    @{lines=@('[123:1] [ZTperf] native process_start tMs=. epochMs=..');ready=1000000;created=1001520;poll=1001536},
    @{lines=@($nativeLines[0],$nativeLines[0]);ready=1000000;created=1001520;poll=1001536},
    @{lines=$nativeLines;ready=1000200;created=1001520;poll=1001536},
    @{lines=$nativeLines;ready=1000000;created=$null;poll=1001536},
    @{lines=$nativeLines;ready=1000000;created=1001520;poll=[double]::NaN}
)) {
    $c = Get-ClockEvidence $case.lines 1000100 $case.created $case.ready 1001535 $case.poll 2440
    Assert (-not $c.clockOk) "Missing, duplicate, reversed or invalid clock evidence must fail"
}
# AST/source order contracts: startup must prepare first; worker cannot enumerate until bound.
Assert ($text.IndexOf('[FrameSampler]::Prepare($outFull, $tag)') -lt $text.IndexOf('$proc = Start-Process')) "Prepare must precede process launch"
Assert ($text.IndexOf('[FrameSampler]::Bind($pidNum)') -lt $text.IndexOf('$proc.StartTime')) "Bind must precede StartTime/owner JSON work"
$worker = [regex]::Match($text,'(?s)static void Loop\(\) \{(.*?)public static string Prepare').Groups[1].Value
Assert ($worker.IndexOf('s_ready.Set();') -lt $worker.IndexOf('s_bound.WaitOne();') -and $worker.IndexOf('s_bound.WaitOne();') -lt $worker.IndexOf('FindMainWindow(s_pid)') -and $worker.IndexOf('s_bound.WaitOne();') -lt $worker.IndexOf('StretchBlt(memDc')) "No discovery or readback before owned PID binding"
Remove-Item -LiteralPath $log
Write-Output "PASS: parser, embedded C# compile, 4 exit regression cases, suffix defaults/boundaries, 6 pixel cases, wrapper positive/missing-gate cases; clock/owned-PID lifecycle regressions; no ztrayit launch/frame sampling"
