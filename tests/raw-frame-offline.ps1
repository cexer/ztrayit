$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
# Compile the actual embedded sampler/store, but never call Prepare/Bind/Loop.
$text=[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'startup-whitescreen-real.ps1'))
$match=[regex]::Matches($text,'(?ms)^Add-Type[^\n]*-TypeDefinition \(?@"\r?\n(.*?)^"@') | Where-Object {$_.Groups[1].Value.Contains('public class FrameSampler')}
if(@($match).Count -ne 1){throw 'Sampler extraction failed'}
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition ($match.Groups[1].Value+[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'raw-frame-store.cs')))
function Assert($c,$s){if(-not $c){throw $s}}
$rejected=$false;try{[FrameSampler]::Stop()}catch{$rejected=$true};Assert $rejected 'unprepared/double stop blocked before screen APIs'
$store=New-Object RawFrameStore(32,16)
$bytes=[byte[]](1,2,3,0,4,5,6,0,7,8,9,0,10,11,12,0)
$a=$store.Store(1,$bytes,8,2,2);$b=$store.Store(2,$bytes,8,2,2)
Assert ($store.PrefixBytesUsed -eq 32 -and -not $store.BudgetExhausted) 'fixed prefix allocation'
$c=$store.Store(3,$bytes,8,2,2);$d=$store.Store(4,$bytes,8,2,2)
Assert ($store.BudgetExhausted -and -not $c.Retained -and $d.Retained -and $a.Retained -and $store.PrefixBytesUsed -eq 32) 'budget drop/overwrite explicit, prefix preserved'
$rejected=$false;try{$store.Store(5,$bytes,8,3,2)}catch{$rejected=$true};Assert $rejected 'geometry/budget rejection'
$store.Reset();Assert ($store.PrefixBytesUsed -eq 0 -and -not $store.BudgetExhausted) 'reuse fixed pool across runs'
Assert ([FrameSampler]::GeometryMatches(1,1,$true,$true,2,2,5,6,2,2,5,6)) 'same geometry'
Assert (-not [FrameSampler]::GeometryMatches(1,2,$true,$true,2,2,5,6,2,2,5,6)) 'foreign PID rejected'
Assert (-not [FrameSampler]::GeometryMatches(1,1,$true,$false,2,2,5,6,2,2,5,6)) 'foreground loss rejected'
Assert (-not [FrameSampler]::GeometryMatches(1,1,$true,$true,2,2,5,6,2,2,5,7)) 'movement rejected'
$out=Join-Path $root 'tmp/raw-frame-offline';[void](New-Item -ItemType Directory -Path $out -ErrorAction SilentlyContinue)
$f=$store.Store(9,$bytes,8,2,2);$bytes[0]=99;[RawFrameStore]::Encode($f,$out,'frame9.png')
$bmp=[Drawing.Bitmap]::FromFile((Join-Path $out 'frame9.png'))
try{$px=$bmp.GetPixel(0,0);Assert ($px.R -eq 3 -and $px.G -eq 2 -and $px.B -eq 1 -and $px.A -eq 255) 'same BGRA pixels encoded opaque'}finally{$bmp.Dispose()}
Assert ($f.PixelSha256.Length -eq 64 -and $f.PngSha256 -eq (Get-FileHash (Join-Path $out 'frame9.png')).Hash.ToLowerInvariant()) 'pixel and file hashes'
Assert (-not $text.Contains('CopyFromScreen')) 'no post-stop desktop recapture'
Assert ($text.IndexOf('s_thread.Join(3000)') -lt $text.IndexOf('RawFrameStore.Encode')) 'encoding follows join'
Write-Output 'RAW_FRAME_OFFLINE_PASS bounded store, drops, geometry predicate, same-pixel PNG/hash; NO desktop capture or product launch'