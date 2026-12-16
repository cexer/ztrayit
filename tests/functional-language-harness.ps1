param([ValidateSet("LanguageReady","Reload","PagesIdle","PagesEarly","TrayReopen")][string]$CaseName="LanguageReady",[ValidatePattern('^[a-z0-9]{8,28}$')][string]$WarmId,[string]$OutDir='tmp/functional-language-case',[ValidateRange(0,65535)][int]$DebugPort=0)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$out=if([IO.Path]::IsPathRooted($OutDir)){$OutDir}else{Join-Path $root $OutDir}
if(Test-Path $out){throw 'Select a new functional evidence directory'}
[void](New-Item -ItemType Directory -Path $out)
if(@(Get-Process ztrayit-d -ErrorAction SilentlyContinue).Count){throw 'Standard instance occupied'}
if($DebugPort -eq 0){$listener=New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback,0);try{$listener.Start();$DebugPort=$listener.LocalEndpoint.Port}finally{$listener.Stop()}}
function Inputs {
 $result=[ordered]@{}
 $paths=@((Join-Path $root 'bin/ztrayit-d.exe'),(Join-Path $PSScriptRoot 'startup-whitescreen-real.ps1'),(Join-Path $PSScriptRoot 'raw-frame-store.cs'),(Join-Path $PSScriptRoot 'functional-language-client.cjs'),$PSCommandPath)
 if($CaseName -eq 'TrayReopen'){ $paths+=@(Join-Path $PSScriptRoot 'tray-reopen.cs') }
 $paths+=@(Join-Path $PSScriptRoot 'pages-functional.cjs')
 $paths+=@(Get-ChildItem (Join-Path $root 'src'),(Join-Path $root 'bin/ui'),(Join-Path $root 'bin/lang') -Recurse -File | Where-Object {$_.FullName -notmatch '\\cache\\'} | ForEach-Object FullName)
 foreach($p in ($paths|Sort-Object -Unique)){$result[$p]=(Get-FileHash -LiteralPath $p).Hash}
 return $result
}
function Json($name,$value){[IO.File]::WriteAllText((Join-Path $out $name),(ConvertTo-Json -InputObject $value -Depth 8),(New-Object Text.UTF8Encoding($false)))}
$before=Inputs;Json 'inputs-before.json' $before
$oldGate=$env:ZTRAYIT_TEST_SHOW_CAPTURE_GATE
$old=$env:ZTRAYIT_P0_DEDUP;$status='failed'
try {
 if($CaseName -eq 'TrayReopen'){
   Remove-Item Env:ZTRAYIT_TEST_SHOW_CAPTURE_GATE,Env:ZTRAYIT_P0_DEDUP -ErrorAction SilentlyContinue
 }else{
   $env:ZTRAYIT_TEST_SHOW_CAPTURE_GATE='on'
   $env:ZTRAYIT_P0_DEDUP='1'
 }
 $reuse=@{}
 if($CaseName -in @('PagesIdle','PagesEarly','TrayReopen')){
   if(-not $WarmId){throw 'Prepared isolated warm ID required'}
   $reuse=@{ReuseWarm=$true;IsolationId=$WarmId}
 }
 & (Join-Path $PSScriptRoot 'startup-whitescreen-real.ps1') @reuse -OutDir (Join-Path $out 'owned-case') -FunctionalCase $CaseName -DebugPort $DebugPort -StrictExit -PrimeSamples 0 -WarmSamples 1 -ColdUiSamples 0 -ColdWvSamples 0 -ColdBothSamples 0
 $runs=@(Get-Content (Join-Path $out 'owned-case/runs.json') -Raw -Encoding UTF8 | ConvertFrom-Json)
 if($runs.Count -ne 1){throw 'Expected one owned functional instance'}
 $r=$runs[0]
 foreach($gate in @('functionalGate','rawGate','pixelGate','clockOk','verifyOk','isolationOk','exitGraceful','exitTrayShutdown','udfGone')){if($r.$gate -ne $true){throw "Functional evidence gate failed: $gate"}}
 if($r.failed -ne $false){throw 'Helper recorded failure'}
 $status='completed'
}catch{Json 'failure.json' @{error=$_.Exception.Message};throw}
finally{
 $env:ZTRAYIT_TEST_SHOW_CAPTURE_GATE=$oldGate
 $env:ZTRAYIT_P0_DEDUP=$old
 $after=Inputs;Json 'inputs-after.json' $after
 $same=(ConvertTo-Json -InputObject $before -Compress) -ceq (ConvertTo-Json -InputObject $after -Compress)
 Json 'status.json' @{case=$CaseName;status=$status;unchanged=$same;port=$DebugPort;maxLaunches=1;instrument='raw-pool-v1, functional only'}
 if(-not $same){throw 'Functional source/product/XML input changed; group invalid'}
}