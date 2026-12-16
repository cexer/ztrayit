# Real standard-exe startup trace + independent screen-pixel frame timeline (r276).
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File tests/startup-whitescreen-real.ps1
# Notes:
#  - Uses fixed bin/ztrayit-d.exe; never copies the exe.
#  - Never modifies default bin/ui/cache: warm UI cache runs use an isolated copy via ZTRAYIT_UI_CACHE_DIR.
#  - WebView user data dir is isolated per suffix via ZTRAYIT_TEST_INSTANCE_SUFFIX; all warm samples reuse one suffix/UDF.
#  - Backs up bin/settings/settings.xml + profiles.xml bytes and restores them in finally.
#  - Only stops processes it launched (own PID and own-suffix msedgewebview2 children).
param(
    [string]$OutDir = "tests/reports/startup-r276",
    [ValidateRange(0,100)][int]$PrimeSamples = 2,
    [ValidateRange(0,100)][int]$WarmSamples = 6,
    [ValidateRange(0,100)][int]$ColdUiSamples = 3,
    [ValidateRange(0,100)][int]$ColdWvSamples = 3,
    [ValidateRange(0,100)][int]$ColdBothSamples = 2,
    [int]$TimeoutMs = 12000,
    [int]$SettleMs = 500,
    [string]$StartupOpt = "",
    [switch]$ReuseWarm,
    [switch]$PrimeEmptyWarm,
    [switch]$SkipRuns,
    [switch]$StrictExit = $true,
    [ValidateSet("None","LanguageReady","Reload","PagesIdle","PagesEarly","TrayReopen")][string]$FunctionalCase = "None",
    [ValidateRange(0,65535)][int]$DebugPort = 0,
    [ValidatePattern("^[a-z0-9]{8,28}$")][string]$IsolationId = ([guid]::NewGuid().ToString("N").Substring(0,24))
)
$ErrorActionPreference = "Stop"
if ($PrimeEmptyWarm -and ($ReuseWarm -or $SkipRuns -or $FunctionalCase -ne 'None' -or
    $PrimeSamples -ne 1 -or ($WarmSamples+$ColdUiSamples+$ColdWvSamples+$ColdBothSamples) -ne 0)) {
    throw 'Empty isolated seed requires exactly one prime and no other samples'
}
if ($FunctionalCase -ne 'None') {
    if ($FunctionalCase -eq 'TrayReopen') {
        if ($DebugPort -lt 1024 -or $env:ZTRAYIT_P0_DEDUP -or $env:ZTRAYIT_TEST_SHOW_CAPTURE_GATE) { throw 'Expected production show defaults' }
        Add-Type -ReferencedAssemblies Accessibility -Path (Join-Path $PSScriptRoot 'tray-reopen.cs')
    } elseif ($DebugPort -lt 1024 -or $env:ZTRAYIT_P0_DEDUP -ne '1') { throw 'LanguageReady requires owned debug port and explicit P0=1' }
    if (($PrimeSamples+$WarmSamples+$ColdUiSamples+$ColdWvSamples+$ColdBothSamples) -ne 1) { throw 'LanguageReady permits exactly one owned instance' }
}
$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root "bin\ztrayit-d.exe"
$binDir = Join-Path $root "bin"
$settingsPath = Join-Path $binDir "settings\settings.xml"
$profilesPath = Join-Path $binDir "settings\profiles.xml"
$userCachePath = Join-Path $binDir "ui\cache\components-cache-v4.json"
$uiRoot = Join-Path $binDir "ui"
$logDir = Join-Path $binDir "log"
$outFull = if ([System.IO.Path]::IsPathRooted($OutDir)) { $OutDir } else { Join-Path $root $OutDir }
$rawDir = Join-Path $outFull "raw"
$framesDir = Join-Path $outFull "frames"
$backupDir = Join-Path $outFull "backup"
foreach ($d in @($outFull, $rawDir, $framesDir, $backupDir)) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
}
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
function Remove-OwnZtrayitTempDir([string]$dir, [string]$expectedLeaf) {
    if ([string]::IsNullOrWhiteSpace($dir) -or [string]::IsNullOrWhiteSpace($expectedLeaf)) { return $false }
    $tempBase = [System.IO.Path]::GetFullPath((Join-Path $env:TEMP "ztrayit"))
    $full = [System.IO.Path]::GetFullPath($dir)
    $sep = [System.IO.Path]::DirectorySeparatorChar
    if (-not $full.StartsWith($tempBase + $sep, [System.StringComparison]::OrdinalIgnoreCase)) {
        Write-Warning ("skip remove outside ztrayit temp: " + $full)
        return $false
    }
    $leaf = Split-Path -Leaf $full
    if ($leaf -ne $expectedLeaf) {
        Write-Warning ("skip remove unexpected leaf: " + $full + " expected=" + $expectedLeaf)
        return $false
    }
    if (-not (Test-Path -LiteralPath $full)) { return $true }
    try {
        Remove-Item -LiteralPath $full -Recurse -ErrorAction Stop
        return -not (Test-Path -LiteralPath $full)
    } catch {
        Write-Warning ("remove failed (left in place, no Force): " + $full + " : " + $_.Exception.Message)
        return $false
    }
}

Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class R276Win {
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool PostMessageW(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
}
"@
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition (@"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public class FrameSampler {
    const int SW = 96;
    const int SH = 72;
    const int SIGW = 32;
    const int SIGH = 24;
    const int CAPW = 2048, CAPH = 2048, MAXROWS = 4096;
    static RawFrameStore s_raw;
    static byte[] s_readback;
    static int s_active;
    static bool s_rawGate;
    static int s_budgetDrops,s_rowBudgetDrops;
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
    delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr h, StringBuilder sb, int max);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref POINT p);
    [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
    [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h, IntPtr dc);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
    [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
    [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleBitmap(IntPtr dc, int w, int h);
    [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr obj);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
    [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
    [DllImport("gdi32.dll")] static extern int SetStretchBltMode(IntPtr dc, int mode);
    [DllImport("gdi32.dll")] static extern bool StretchBlt(IntPtr dst, int x, int y, int w, int h, IntPtr src, int sx, int sy, int sw, int sh, int rop);
    [DllImport("gdi32.dll")] static extern int GetDIBits(IntPtr dc, IntPtr bmp, uint start, uint lines, byte[] bits, ref BITMAPINFO bmi, uint usage);
    [DllImport("winmm.dll")] static extern uint timeBeginPeriod(uint p);
    [DllImport("winmm.dll")] static extern uint timeEndPeriod(uint p);
    [StructLayout(LayoutKind.Sequential)] struct BITMAPINFOHEADER { public uint biSize; public int biWidth; public int biHeight; public ushort biPlanes; public ushort biBitCount; public uint biCompression; public uint biSizeImage; public int biXPelsPerMeter; public int biYPelsPerMeter; public uint biClrUsed; public uint biClrImportant; }
    [StructLayout(LayoutKind.Sequential)] struct BITMAPINFO { public BITMAPINFOHEADER bmiHeader; public uint bmiColors; }

    class Row {
        public double tMs, epochMs;
        public bool found, visible, fg;
        public long hwnd;
        public int l, t, w, h;
        public double whiteFrac = -1, meanR = -1, meanG = -1, meanB = -1;
        public int uniq;
        public double diffFinal = -1;
        public byte[] sig;
        public long frame_id; public RawFrameRef raw; public string dropReason="no-owned-window";
        public double captureBeginMs=-1,captureEndMs=-1;
    }
    static volatile bool s_running;
    static Thread s_thread;
    static int s_pid;
    static readonly ManualResetEvent s_ready = new ManualResetEvent(false);
    static readonly ManualResetEvent s_bound = new ManualResetEvent(false);
    static long s_boundEpoch;
    static double s_firstPollEpoch = -1;
    public static string SamplerError { get { return s_captureError; } }
    public static long SamplerReadyEpochMs { get { return s_epoch0; } }
    public static long SamplerBoundEpochMs { get { return s_boundEpoch; } }
    public static void ValidateBinding(int pid, long readyEpoch, long boundEpoch, int previousPid) {
        if (pid <= 0 || readyEpoch <= 0 || boundEpoch < readyEpoch || previousPid != 0)
            throw new InvalidOperationException("Sampler must be ready and bound once to a positive owned PID");
    }
    public static void Bind(int pid) {
        long epoch = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        ValidateBinding(pid, s_epoch0, epoch, s_pid);
        if (!s_running || !s_ready.WaitOne(0)) throw new InvalidOperationException("Sampler not ready");
        s_pid = pid;
        s_boundEpoch = epoch;
        s_bound.Set();
    }
    static string s_tag, s_framesDir;
    static List<Row> s_rows;
    static Stopwatch s_sw;
    static long s_epoch0;
    static double s_tFound = -1, s_tVisible = -1, s_tFirstVisibleAt = -1, s_tFirstWhite = -1, s_tFirstNonWhite = -1, s_tFinalLike = -1;
    static int s_whiteFrames, s_visibleFrames, s_fgFrames, s_saved;
    static double s_lastSaveMs = -1000;
    static bool s_whiteSeen, s_savedWhite, s_savedNonWhite, s_savedShell;
    static string s_finalPng = "";
    static string s_captureError = "";

    static IntPtr FindMainWindow(int pid) {
        IntPtr found = IntPtr.Zero;
        EnumWindows(delegate(IntPtr h, IntPtr l) {
            uint p; GetWindowThreadProcessId(h, out p);
            if (p != (uint)pid) return true;
            StringBuilder sb = new StringBuilder(256);
            GetClassNameW(h, sb, 256);
            if (sb.ToString() == "TAI5_WEBVIEW2_WINDOW_CLASS") { found = h; return false; }
            if (found == IntPtr.Zero) {
                RECT cr;
                if (GetClientRect(h, out cr) && (cr.Right - cr.Left) > 200 && (cr.Bottom - cr.Top) > 150) found = h;
            }
            return true;
        }, IntPtr.Zero);
        return found;
    }

    public static bool GeometryMatches(uint expectedPid,uint actualPid,bool visible,bool foreground,int width,int height,int x,int y,int actualWidth,int actualHeight,int actualX,int actualY) {
        return expectedPid>0 && expectedPid==actualPid && visible && foreground && width==actualWidth && height==actualHeight && x==actualX && y==actualY;
    }
    static bool StableOwnerGeometry(IntPtr hwnd, int width, int height, int x, int y) {
        uint owner; RECT rect; POINT point=new POINT();
        if(!IsWindow(hwnd)||GetWindowThreadProcessId(hwnd,out owner)==0||!GetClientRect(hwnd,out rect)||!ClientToScreen(hwnd,ref point))return false;
        return GeometryMatches((uint)s_pid,owner,IsWindowVisible(hwnd),GetForegroundWindow()==hwnd,width,height,x,y,rect.Right-rect.Left,rect.Bottom-rect.Top,point.X,point.Y);
    }

    static void Loop() {
        IntPtr screenDc = IntPtr.Zero, memDc = IntPtr.Zero, bmp = IntPtr.Zero, old = IntPtr.Zero;
        timeBeginPeriod(1);
        try {
        screenDc = GetDC(IntPtr.Zero);
        memDc = CreateCompatibleDC(screenDc);
        bmp = CreateCompatibleBitmap(screenDc, CAPW, CAPH);
        if (screenDc == IntPtr.Zero || memDc == IntPtr.Zero || bmp == IntPtr.Zero)
            throw new InvalidOperationException("Sampler GDI preparation failed");
        old = SelectObject(memDc, bmp);
        SetStretchBltMode(memDc, 3);
        byte[] bits = s_readback;
        BITMAPINFO bmi = new BITMAPINFO();
        bmi.bmiHeader.biSize = 40;
        bmi.bmiHeader.biWidth = CAPW;
        bmi.bmiHeader.biHeight = -CAPH;
        bmi.bmiHeader.biPlanes = 1;
        bmi.bmiHeader.biBitCount = 32;
        bmi.bmiHeader.biCompression = 0;
        IntPtr hwnd = IntPtr.Zero;
        bool foundRecorded = false;
        // Resource preparation is complete. No window enumeration/readback before Bind.
        s_epoch0 = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        s_sw = Stopwatch.StartNew();
        s_ready.Set();
        s_bound.WaitOne();
        while (s_running) {
            double tMs = s_sw.Elapsed.TotalMilliseconds;
            if (s_firstPollEpoch < 0) s_firstPollEpoch = s_epoch0 + tMs;
            if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) {
                hwnd = FindMainWindow(s_pid);
                if (hwnd != IntPtr.Zero && !foundRecorded) { foundRecorded = true; s_tFound = tMs; }
            }
            if(s_rows.Count>=MAXROWS){s_rawGate=false;s_rowBudgetDrops++;throw new InvalidOperationException("row-budget-exhausted");}
            Row r = new Row();r.frame_id=s_rows.Count;
            r.tMs = tMs;
            r.epochMs = s_epoch0 + tMs;
            r.hwnd = hwnd.ToInt64();
            r.found = hwnd != IntPtr.Zero;
            r.visible = false;
            r.fg = false;
            r.whiteFrac = -1; r.meanR = -1; r.meanG = -1; r.meanB = -1; r.uniq = -1;
            if (hwnd != IntPtr.Zero) {
                r.visible = IsWindowVisible(hwnd);
                r.fg = (GetForegroundWindow() == hwnd);
                RECT wr;
                if (GetWindowRect(hwnd, out wr)) { r.l = wr.Left; r.t = wr.Top; r.w = wr.Right - wr.Left; r.h = wr.Bottom - wr.Top; }
                r.dropReason = !r.visible ? "hidden" : (!r.fg ? "not-foreground" : "geometry-unavailable");
                if(r.visible){if(s_tVisible<0)s_tVisible=tMs;if(s_tFirstVisibleAt<0)s_tFirstVisibleAt=tMs;}
                if (r.visible && r.fg) {
                    if (s_tVisible < 0) s_tVisible = tMs;
                    if (s_tFirstVisibleAt < 0) s_tFirstVisibleAt = tMs;
                    bool settledVisible = true; // new raw baseline: capture first visible attempt, no settle delay
                    RECT cr; POINT pt = new POINT();
                    if (settledVisible && GetClientRect(hwnd, out cr) && ClientToScreen(hwnd, ref pt)) {
                        int cw = cr.Right - cr.Left, ch = cr.Bottom - cr.Top;
                        if (cw > 10 && ch > 10) {
                            int vx=GetSystemMetrics(76),vy=GetSystemMetrics(77),vw=GetSystemMetrics(78),vh=GetSystemMetrics(79);
                            if(cw>CAPW||ch>CAPH||pt.X<vx||pt.Y<vy||pt.X+cw>vx+vw||pt.Y+ch>vy+vh){r.dropReason="unsupported-geometry";s_rawGate=false;s_rows.Add(r);Thread.Sleep(2);continue;}
                            if (StableOwnerGeometry(hwnd,cw,ch,pt.X,pt.Y)) {
                                r.captureBeginMs=s_sw.Elapsed.TotalMilliseconds;
                                bool bltOk = StretchBlt(memDc, 0, 0, cw, ch, screenDc, pt.X, pt.Y, cw, ch, 0x00CC0020);
                                SelectObject(memDc,old);
                                int readRows = GetDIBits(memDc, bmp, (uint)(CAPH-ch), (uint)ch, bits, ref bmi, 0);
                                SelectObject(memDc,bmp);
                                r.captureEndMs=s_sw.Elapsed.TotalMilliseconds;
                                if (!bltOk || readRows != ch || !StableOwnerGeometry(hwnd,cw,ch,pt.X,pt.Y)) { s_rawGate=false;r.dropReason="readback-or-geometry-failed";s_rows.Add(r); Thread.Sleep(2); continue; }
                                tMs=r.captureEndMs;r.tMs=tMs;r.epochMs=s_epoch0+tMs;
                                r.raw=s_raw.Store(r.frame_id,bits,CAPW*4,cw,ch);r.dropReason=r.raw.DropReason;
                                if(s_raw.BudgetExhausted){s_rawGate=false;s_budgetDrops++;}
                                long sumR = 0, sumG = 0, sumB = 0; int white = 0; int n = SW * SH;
                                bool[] seen = new bool[4096]; int uniq = 0;
                                for (int i = 0, p = 0; p < n; p++, i += 4) {
                                    int px=p%SW,py=p/SW;
                                    int original=((int)((py+0.5)*ch/SH)*CAPW+(int)((px+0.5)*cw/SW))*4;
                                    int b = bits[original], g = bits[original + 1], rr = bits[original + 2];
                                    sumR += rr; sumG += g; sumB += b;
                                    if (rr >= 250 && g >= 250 && b >= 250) white++;
                                    int key = ((rr >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
                                    if (!seen[key]) { seen[key] = true; uniq++; }
                                }
                                r.whiteFrac = (double)white / n;
                                r.meanR = (double)sumR / n; r.meanG = (double)sumG / n; r.meanB = (double)sumB / n;
                                r.uniq = uniq;
                                byte[] sig = new byte[SIGW * SIGH * 3];
                                for (int y = 0; y < SIGH; y++) {
                                    int sy = (int)((y + 0.5) * SH / SIGH);
                                    for (int x = 0; x < SIGW; x++) {
                                        int sx = (int)((x + 0.5) * SW / SIGW);
                                        int i = ((int)((sy+0.5)*ch/SH)*CAPW+(int)((sx+0.5)*cw/SW))*4;
                                        int o = (y * SIGW + x) * 3;
                                        sig[o] = bits[i + 2]; sig[o + 1] = bits[i + 1]; sig[o + 2] = bits[i];
                                    }
                                }
                                r.sig = sig;
                                s_visibleFrames++;
                                if (r.fg) s_fgFrames++;
                                if (r.fg && r.whiteFrac >= 0.99) {
                                    s_whiteFrames++;
                                    if (s_tFirstWhite < 0) s_tFirstWhite = tMs;
                                    s_whiteSeen = true;
                                    if (!s_savedWhite) {
                                        s_savedWhite = true;

                                        s_lastSaveMs = tMs;
                                    }
                                } else if (r.fg && s_whiteSeen && !s_savedNonWhite && r.whiteFrac < 0.95) {
                                    s_savedNonWhite = true;
                                    if (s_tFirstNonWhite < 0) s_tFirstNonWhite = tMs;

                                    s_lastSaveMs = tMs;
                                } else if (r.fg && s_whiteSeen && s_saved < 5 && r.whiteFrac < 0.95 && tMs - s_lastSaveMs >= 250 && r.w > 0) {
                                    s_lastSaveMs = tMs;

                                }
                                if (!s_savedShell && r.fg && r.uniq >= 3 && r.uniq <= 140 && r.whiteFrac < 0.95 && r.meanR < 225 && r.meanG < 225) {
                                    s_savedShell = true;

                                }
                            }
                        }
                    }
                }
            }
            if(r.visible && r.fg && r.sig==null)s_rawGate=false;
            s_rows.Add(r);
            Thread.Sleep(2);
        }
        } catch (Exception ex) { s_captureError = ex.ToString(); s_ready.Set(); }
        finally {
        timeEndPeriod(1);
        if (screenDc != IntPtr.Zero) ReleaseDC(IntPtr.Zero, screenDc);
        if (old != IntPtr.Zero) SelectObject(memDc, old);
        if (bmp != IntPtr.Zero) DeleteObject(bmp);
        if (memDc != IntPtr.Zero) DeleteDC(memDc);
        }
    }

    public static string Prepare(string outDir, string tag) {
        if (Interlocked.CompareExchange(ref s_active,1,0)!=0) throw new InvalidOperationException("Sampler already active or encoding");
        s_pid = 0; s_tag = tag;
        s_ready.Reset(); s_bound.Reset(); s_epoch0 = 0; s_boundEpoch = 0; s_firstPollEpoch = -1;
        // JIT sampler methods before requesting process launch; does not capture any screen.
        foreach (string name in new string[] { "Loop", "FindMainWindow", "StableOwnerGeometry", "Bind", "Stop" }) {
            System.Reflection.MethodInfo method = typeof(FrameSampler).GetMethod(name, System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.NonPublic);
            System.Runtime.CompilerServices.RuntimeHelpers.PrepareMethod(method.MethodHandle);
        }
        s_framesDir = Path.Combine(outDir, "frames");
        Directory.CreateDirectory(s_framesDir);
        s_rows = new List<Row>(MAXROWS);
        if(s_raw==null)s_raw=new RawFrameStore(112*1024*1024,16*1024*1024);else s_raw.Reset();
        if(s_readback==null)s_readback=new byte[CAPW*CAPH*4];
        s_rawGate=true;s_budgetDrops=0;s_rowBudgetDrops=0;
        if(!System.Text.RegularExpressions.Regex.IsMatch(tag,"^[A-Za-z0-9_-]+$"))throw new ArgumentException("Invalid frame tag");
        s_tFound = -1; s_tVisible = -1; s_tFirstVisibleAt = -1; s_tFirstWhite = -1; s_tFirstNonWhite = -1; s_tFinalLike = -1;
        s_whiteFrames = 0; s_visibleFrames = 0; s_fgFrames = 0; s_saved = 0; s_lastSaveMs = -1000;
        s_whiteSeen = false; s_savedWhite = false; s_savedNonWhite = false; s_savedShell = false; s_captureError = ""; s_finalPng = "";
        s_running = true;
        s_thread = new Thread(Loop);
        s_thread.IsBackground = true;
        s_thread.Start();
        if (!s_ready.WaitOne(3000) || s_epoch0 <= 0 || !String.IsNullOrEmpty(s_captureError)) {
            s_running = false; s_bound.Set();
            if (!s_thread.Join(3000)) throw new InvalidOperationException("Sampler preparation timeout; thread still active");
            throw new InvalidOperationException("Sampler not ready: " + s_captureError);
        }
        return "prepared samplerReadyEpochMs=" + s_epoch0;
    }

    public static string Stop() {
        if(Interlocked.CompareExchange(ref s_active,2,1)!=1)throw new InvalidOperationException("Sampler not active or already encoding");
        s_running = false;
        s_bound.Set();
        if (s_thread != null && !s_thread.Join(3000)) throw new InvalidOperationException("Sampler stop timeout; preserve evidence and stop group");
        foreach(var row in s_rows) if(row.raw!=null && row.raw.Retained) {
            try {RawFrameStore.Encode(row.raw,s_framesDir,s_tag+"-frame-"+row.frame_id.ToString("D4")+".png");s_saved++;}
            catch(Exception ex){s_rawGate=false;s_captureError=ex.ToString();}
        }
        byte[] finalSig = null;
        int finalIdx = -1;
        for (int i = s_rows.Count - 1; i >= 0; i--) {
            if (s_rows[i].sig != null && s_rows[i].visible && s_rows[i].fg) { finalSig = s_rows[i].sig; finalIdx = i; break; }
        }
        Row lastVis = finalIdx >= 0 ? s_rows[finalIdx] : null;
        if (lastVis != null && lastVis.raw!=null && lastVis.raw.Retained && lastVis.raw.File!="") {
            s_finalPng = Path.Combine(s_framesDir, s_tag + "-final.png");
            File.Copy(Path.Combine(s_framesDir,lastVis.raw.File),s_finalPng,true);

        }
        if (finalSig != null) {
            for (int i = 0; i < s_rows.Count; i++) {
                Row r = s_rows[i];
                if (r.sig == null) { r.diffFinal = -1; continue; }
                long sum = 0;
                for (int k = 0; k < r.sig.Length; k++) sum += Math.Abs((int)r.sig[k] - (int)finalSig[k]);
                r.diffFinal = (double)sum / r.sig.Length;
                if (r.visible && r.fg && r.diffFinal <= 2.0 && r.whiteFrac < 0.98 && s_tFinalLike < 0) s_tFinalLike = r.tMs;
            }
        }
        int streak=0,maxStreak=0,nonForegroundRows=0;
        foreach(var row in s_rows){
            if(row.visible&&!row.fg)nonForegroundRows++;
            if(row.visible&&row.fg&&row.sig!=null&&row.raw!=null&&row.raw.Retained&&row.uniq>=3&&row.whiteFrac<0.98&&row.diffFinal>=0&&row.diffFinal<=2){streak++;if(streak>maxStreak)maxStreak=streak;}else streak=0;
        }
        bool functionalReady=s_rawGate&&!s_raw.BudgetExhausted&&maxStreak>=3;
        StringBuilder csv = new StringBuilder();
        csv.AppendLine("tMs,epochMs,found,visible,fg,hwnd,l,t,w,h,whiteFrac,meanR,meanG,meanB,uniq,diffFromFinal,valid,frame_id,captureBeginMs,captureEndMs,rawRetained,dropReason,frameFile,pixelSha256,pngSha256,rawWidth,rawHeight,rawStride");
        foreach (Row r in s_rows) {
            csv.AppendLine(string.Format(System.Globalization.CultureInfo.InvariantCulture,
                "{0:F2},{1:F0},{2},{3},{4},{5},{6},{7},{8},{9},{10:F4},{11:F1},{12:F1},{13:F1},{14},{15:F3},{16},{17},{18:F3},{19:F3},{20},{21},{22},{23},{24},{25},{26},{27}",
                r.tMs, r.epochMs, r.found ? 1 : 0, r.visible ? 1 : 0, r.fg ? 1 : 0, r.hwnd,
                r.l, r.t, r.w, r.h, r.whiteFrac, r.meanR, r.meanG, r.meanB, r.uniq, r.diffFinal, r.sig != null && r.fg ? 1 : 0,r.frame_id,r.captureBeginMs,r.captureEndMs,
                r.raw!=null&&r.raw.Retained?1:0,r.raw!=null?r.raw.DropReason:r.dropReason,r.raw!=null?r.raw.File:"",r.raw!=null?r.raw.PixelSha256:"",r.raw!=null?r.raw.PngSha256:"",r.raw!=null?r.raw.Width:0,r.raw!=null?r.raw.Height:0,r.raw!=null?r.raw.Width*4:0));
        }
        string csvPath = Path.Combine(s_framesDir, s_tag + "-frames.csv");
        File.WriteAllText(csvPath, csv.ToString(), new UTF8Encoding(false));
        var manifest=new StringBuilder("{\"instrument\":\"raw-pool-v1\",\"frames\":[");bool first=true;
        foreach(var r in s_rows){if(!first)manifest.Append(',');first=false;
            manifest.Append("{\"frame_id\":").Append(r.frame_id).Append(",\"rawRetained\":").Append(r.raw!=null&&r.raw.Retained?"true":"false")
                .Append(",\"file\":\"").Append(r.raw!=null?r.raw.File:"").Append("\",\"pixelSha256\":\"").Append(r.raw!=null?r.raw.PixelSha256:"")
                .Append("\",\"pngSha256\":\"").Append(r.raw!=null?r.raw.PngSha256:"").Append("\"}");}
        manifest.Append("]}");File.WriteAllText(Path.Combine(s_framesDir,s_tag+"-frame-manifest.json"),manifest.ToString(),new UTF8Encoding(false));
        string summary = string.Format(System.Globalization.CultureInfo.InvariantCulture,
            "samplerEpochMs={0} rows={1} tHwndFoundMs={2:F1} tFirstVisibleMs={3:F1} tFirstWhiteMs={4:F1} tFirstNonWhiteMs={5:F1} tFinalLikeMs={6:F1} visibleFrames={7} whiteFrames={8} fgFrames={9} savedShots={10} finalDiffThreshold=2.0 captureError={11} csv={12} finalPng={13}",
            s_epoch0, s_rows.Count, s_tFound, s_tVisible, s_tFirstWhite, s_tFirstNonWhite, s_tFinalLike,
            s_visibleFrames, s_whiteFrames, s_fgFrames, s_saved, s_captureError, csvPath, s_finalPng);
        Interlocked.Exchange(ref s_active,0);
        return summary + " samplerReadyEpochMs=" + s_epoch0 + " samplerBoundEpochMs=" + s_boundEpoch
            + " functionalReady=" + (functionalReady?1:0) + " completeCandidateStreak=" + maxStreak + " visibleNonForegroundRows=" + nonForegroundRows
            + " visualCoverageComplete=" + (s_rawGate&&nonForegroundRows==0?1:0) + " rawGate=" + (s_rawGate&&!s_raw.BudgetExhausted?1:0) + " rawBudgetDrops=" + s_budgetDrops + " rowBudgetDrops=" + s_rowBudgetDrops + " rawPrefixBytes=" + s_raw.PrefixBytesUsed
            + " finalFrameId=" + (lastVis!=null?lastVis.frame_id:-1) + " firstPollEpochMs=" + s_firstPollEpoch.ToString("F3", System.Globalization.CultureInfo.InvariantCulture);
    }
}
"@ + [IO.File]::ReadAllText((Join-Path $PSScriptRoot "raw-frame-store.cs")))

$existing = @(Get-Process -Name "ztrayit-d" -ErrorAction SilentlyContinue)
if ($existing.Count -gt 0) {
    throw ("ztrayit-d.exe already running (PID " + (($existing | ForEach-Object { $_.Id }) -join ",") + "); stop it before this run")
}

$settingsBackup = [System.IO.File]::ReadAllBytes($settingsPath)
$profilesBackup = [System.IO.File]::ReadAllBytes($profilesPath)
$settingsHashBefore = Get-Sha256 $settingsPath
$profilesHashBefore = Get-Sha256 $profilesPath
$userCacheHashBefore = Get-Sha256 $userCachePath
[System.IO.File]::WriteAllBytes((Join-Path $backupDir "settings.xml"), $settingsBackup)
[System.IO.File]::WriteAllBytes((Join-Path $backupDir "profiles.xml"), $profilesBackup)
if (Test-Path $userCachePath) { [System.IO.File]::WriteAllBytes((Join-Path $backupDir "components-cache-v4.json"), [System.IO.File]::ReadAllBytes($userCachePath)) }

# ---- fingerprint freeze ----
$head = ""
try { $head = (& git -C $root rev-parse HEAD 2>$null).Trim() } catch { }
$uiFiles = @(Get-ChildItem -LiteralPath $uiRoot -Recurse -File | Where-Object { $_.FullName -notmatch "\\cache\\" } | Sort-Object FullName)
$uiFileHashes = [ordered]@{}
$concat = New-Object System.Text.StringBuilder
foreach ($f in $uiFiles) {
    $rel = $f.FullName.Substring($uiRoot.Length + 1).Replace("\", "/")
    $h = Get-Sha256 $f.FullName
    $uiFileHashes[$rel] = $h
    [void]$concat.Append($rel + ":" + $h + "`n")
}
$sha256 = [System.Security.Cryptography.SHA256]::Create()
$uiSourceHash = ([BitConverter]::ToString($sha256.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($concat.ToString())))).Replace("-", "").ToLowerInvariant()
$settingsText = [System.Text.Encoding]::UTF8.GetString($settingsBackup)
$uiClassicMatch = [regex]::Match($settingsText, 'uiClassic="([^"]*)"')
$mainWinMatch = [regex]::Match($settingsText, '<MainWindow[^>]*/>')
$langMatch = [regex]::Match($settingsText, 'language="([^"]*)"')
$existingAll = @(Get-Process -Name "ztrayit-d" -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
$manifest = [ordered]@{
    createdAt = [DateTimeOffset]::Now.ToString("o")
    instrument = 'raw-pool-v1 (separate from frozen n5)'
    pixelTimestamp = 'valid tMs=captureEndMs upper bound; use captureBeginMs/EndMs interval'
    pixelFormat = 'BGRA8 opaque alpha255; RGB from same readback'
    helperSha256 = Get-Sha256 $PSCommandPath
    frameStoreSha256 = Get-Sha256 (Join-Path $PSScriptRoot 'raw-frame-store.cs')
    functionalCase = $FunctionalCase
    head = $head
    exePath = $exe
    exeSha256 = Get-Sha256 $exe
    exeSize = (Get-Item -LiteralPath $exe).Length
    userCachePath = $userCachePath
    userCacheSha256 = $userCacheHashBefore
    userCacheSize = if (Test-Path $userCachePath) { (Get-Item -LiteralPath $userCachePath).Length } else { 0 }
    settingsPath = $settingsPath
    settingsSha256 = $settingsHashBefore
    profilesPath = $profilesPath
    profilesSha256 = $profilesHashBefore
    uiClassic = if ($uiClassicMatch.Success) { $uiClassicMatch.Groups[1].Value } else { "" }
    mainWindowXml = if ($mainWinMatch.Success) { $mainWinMatch.Value } else { "" }
    language = if ($langMatch.Success) { $langMatch.Groups[1].Value } else { "" }
    ztrayitDRunningPids = $existingAll
    uiSourceFileCount = $uiFiles.Count
    uiSourceHash = $uiSourceHash
    uiSourceFiles = $uiFileHashes
}
Write-Utf8NoBom (Join-Path $outFull "manifest.json") ($manifest | ConvertTo-Json -Depth 6)

# ---- isolated dirs ----
$tmpRoot = Join-Path $env:TEMP ("ztrayit\" + $IsolationId + "-startup")
$warmCacheDir = Join-Path $tmpRoot "ui-cache-warm"
$coldCacheDir = Join-Path $tmpRoot "ui-cache-cold"
$warmSuffix = $IsolationId + "warm"
$warmUdf = Join-Path $env:TEMP ("ztrayit\webview2-data-" + $warmSuffix)
if (-not $ReuseWarm) {
    if ((Test-Path -LiteralPath $tmpRoot) -or (Test-Path -LiteralPath $warmUdf)) { throw "Isolation already exists; choose a fresh IsolationId or explicitly ReuseWarm" }
    New-Item -ItemType Directory -Force -Path $warmCacheDir | Out-Null
    New-Item -ItemType Directory -Force -Path $coldCacheDir | Out-Null
    if (-not (Test-Path $userCachePath)) { throw "user cache missing: $userCachePath" }
    if (-not $PrimeEmptyWarm) {
        Copy-Item -LiteralPath $userCachePath -Destination (Join-Path $warmCacheDir "components-cache-v4.json")
    }
    if (Test-Path -LiteralPath $warmUdf) { [void](Remove-OwnZtrayitTempDir $warmUdf ("webview2-data-" + $warmSuffix)) }
} else {
    if (-not (Test-Path (Join-Path $warmCacheDir "components-cache-v4.json"))) { throw ("warm cache missing for -ReuseWarm: " + $warmCacheDir) }
    if (-not (Test-Path $warmUdf)) { throw ("warm UDF missing for -ReuseWarm: " + $warmUdf) }
}

$logPath = Join-Path $logDir ("ztrayit-" + (Get-Date -Format "yyyy-MM-dd") + ".log")
$oldEnv = @{
    suffix = $env:ZTRAYIT_TEST_INSTANCE_SUFFIX
    cacheDir = $env:ZTRAYIT_UI_CACHE_DIR
    perf = $env:ZTRAYIT_PERF_TRACE
    wvArgs = $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
    scale = $env:ZTRAYIT_TEST_RASTER_SCALE
    startupOpt = $env:ZTRAYIT_STARTUP_OPT
    debugPort = $env:ZTRAYIT_WEBVIEW_DEBUG_PORT
}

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
    $hasShutdown = $false
    foreach ($l in $allPidLines) { if ($l -match $pidPattern -and $l -match "Tray icon manager shutdown") { $hasShutdown = $true } }
    $res.trayShutdown = $hasShutdown
    # Already-exited processes still require final log drain and strict validation.
    $msgHwnd = [IntPtr]::Zero
    foreach ($l in $allPidLines) {
        if ($l -notmatch $pidPattern) { continue }
        $m = [regex]::Match($l, "Ztrayit app initialized:.*msgWnd=0x([0-9A-Fa-f]+)")
        if (-not $m.Success) { $m = [regex]::Match($l, "Tray icon manager initialized: callbackWnd=0x([0-9A-Fa-f]+)") }
        if ($m.Success) { try { $msgHwnd = [IntPtr][Convert]::ToInt64($m.Groups[1].Value, 16) } catch { } }
    }
    if (-not $proc.HasExited -and $msgHwnd -ne [IntPtr]::Zero) {
        $res.msgHwnd = ("0x{0:X}" -f $msgHwnd.ToInt64())
        [uint32]$windowPid = 0
        [void][R276Win]::GetWindowThreadProcessId($msgHwnd, [ref]$windowPid)
        if ([R276Win]::IsWindow($msgHwnd) -and $windowPid -eq $proc.Id) {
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
    # r252 strict：graceful 须同时有本 PID 的 shutdown 日志与进程真退出；崩溃自退不算正常
    $res.graceful = $proc.HasExited -and $res.trayShutdown -and $proc.ExitCode -eq 0
    $res.exitMs = [int]$sw.ElapsedMilliseconds
    return $res
}

function Get-UdfProcs([string]$suffix) {
    $needle = "webview2-data-" + $suffix
    try {
        return @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" -ErrorAction Stop | Where-Object { $_.CommandLine -and ($_.CommandLine -match ([regex]::Escape($needle) + '(?=[\\"\s]|$)')) })
    } catch { throw ("UDF discovery failed: " + $_.Exception.Message) }
}

function Wait-UdfProcsGone([string]$suffix, [int]$timeoutMs) {
    $deadline = [DateTime]::UtcNow.AddMilliseconds($timeoutMs)
    do {
        if ((Get-UdfProcs $suffix).Count -eq 0) { return $true }
        Start-Sleep -Milliseconds 80
    } while ([DateTime]::UtcNow -lt $deadline)
    return $false
}

function Get-FrameMetric($info, [string]$key) {
    if (-not $info.ContainsKey($key)) { return $null }
    try {
        $value = [double]::Parse($info[$key], [Globalization.CultureInfo]::InvariantCulture)
        if ([double]::IsNaN($value) -or [double]::IsInfinity($value)) { return $null }
        return $value
    } catch { return $null }
}

function Get-ClockEvidence($ownLines, $requestEpoch, $createdEpoch, $readyEpoch, $boundEpoch, $firstPollEpoch, $finalLikeMs) {
    $inv = [Globalization.CultureInfo]::InvariantCulture
    $native = @($ownLines | Where-Object { $_ -match '\[ZTperf\] native process_start tMs=([0-9.]+) epochMs=([0-9.]+)(?: |$)' })
    $rec = [ordered]@{ clockOk = $false; nativeWinMainEpochMs = $null; nativeWinMainMarkTMs = $null; finalLikeFromNativeMs = $null; finalLikeFromCreatedMs = $null; requestToCreatedMs = $null; createdToBindMs = $null; nativeToFirstPollMs = $null }
    if ($native.Count -ne 1) { return $rec }
    [void]($native[0] -match '\[ZTperf\] native process_start tMs=([0-9.]+) epochMs=([0-9.]+)(?: |$)')
    try {
        $rec.nativeWinMainMarkTMs = [double]::Parse($Matches[1], $inv)
        $rec.nativeWinMainEpochMs = [double]::Parse($Matches[2], $inv)
    } catch { return $rec }
    $values = @($requestEpoch, $createdEpoch, $readyEpoch, $boundEpoch, $firstPollEpoch, $rec.nativeWinMainEpochMs)
    foreach ($value in $values) {
        if ($null -eq $value -or [double]::IsNaN([double]$value) -or [double]::IsInfinity([double]$value) -or [double]$value -le 0) { return $rec }
    }
    # UTC anchors have different precision; tolerate only 2ms quantization, never a negative interval hidden as zero.
    if ($readyEpoch -gt $requestEpoch -or $requestEpoch -gt $createdEpoch + 2 -or $createdEpoch -gt $rec.nativeWinMainEpochMs + 2 -or $boundEpoch -lt $createdEpoch - 2 -or $firstPollEpoch -lt $boundEpoch - 2) { return $rec }
    $rec.clockOk = $true
    $rec.requestToCreatedMs = $createdEpoch - $requestEpoch
    $rec.createdToBindMs = $boundEpoch - $createdEpoch
    $rec.nativeToFirstPollMs = $firstPollEpoch - $rec.nativeWinMainEpochMs
    if ($null -ne $finalLikeMs -and -not [double]::IsNaN([double]$finalLikeMs) -and -not [double]::IsInfinity([double]$finalLikeMs) -and $finalLikeMs -ge 0) {
        $rec.finalLikeFromNativeMs = $readyEpoch + $finalLikeMs - $rec.nativeWinMainEpochMs
        $rec.finalLikeFromCreatedMs = $readyEpoch + $finalLikeMs - $createdEpoch
    }
    return $rec
}

function Test-PixelGate($rows, [double]$samplerEpoch, [double]$finalLikeMs, [double]$wallDoneMs) {
    if ($wallDoneMs -le 0 -or [double]::IsNaN($wallDoneMs) -or [double]::IsInfinity($wallDoneMs) -or [double]::IsNaN($finalLikeMs) -or [double]::IsInfinity($finalLikeMs) -or $samplerEpoch -le 0 -or [double]::IsNaN($samplerEpoch) -or [double]::IsInfinity($samplerEpoch) -or $finalLikeMs -lt 0 -or $finalLikeMs -gt $wallDoneMs) { return $false }
    foreach ($row in $rows) {
        try {
            $t = [double]::Parse($row.tMs, [Globalization.CultureInfo]::InvariantCulture)
            $epoch = [double]::Parse($row.epochMs, [Globalization.CultureInfo]::InvariantCulture)
            $diff = [double]::Parse($row.diffFromFinal, [Globalization.CultureInfo]::InvariantCulture)
            $white = [double]::Parse($row.whiteFrac, [Globalization.CultureInfo]::InvariantCulture)
            if ($row.valid -eq '1' -and $row.fg -eq '1' -and $row.visible -eq '1' -and $row.found -eq '1' -and [int]$row.w -gt 10 -and [int]$row.h -gt 10 -and [int]$row.uniq -ge 3 -and $t -ge 0 -and $t -le $wallDoneMs -and [Math]::Abs($epoch - $samplerEpoch - $t) -lt 50 -and $diff -ge 0 -and $diff -le 2 -and $white -ge 0 -and $white -lt 0.98) { return $true }
        } catch { }
    }
    return $false
}

$script:ownedProcess = $null
$script:ownedSuffix = ""
$script:runResults = New-Object System.Collections.Generic.List[object]

function Invoke-Sample([string]$tag, [string]$cacheMode, [string]$wvMode, [int]$coldIdx) {
    if ($wvMode -eq "warm") { $suffix = $warmSuffix } else { $suffix = $IsolationId + "c" + $coldIdx }
    $udfDir = Join-Path $env:TEMP ("ztrayit\webview2-data-" + $suffix)
    if (-not (Wait-UdfProcsGone $suffix 1200)) { throw "UDF still occupied: $suffix" }
    if ($wvMode -ne "warm") {
        if (-not (Wait-UdfProcsGone $suffix 1200)) { throw "UDF still occupied: $suffix" }
        if (Test-Path -LiteralPath $udfDir) {
            $expectedLeaf = "webview2-data-" + $suffix
            for ($t = 0; $t -lt 4; $t++) {
                if (Remove-OwnZtrayitTempDir $udfDir $expectedLeaf) { break }
                Start-Sleep -Milliseconds 150
            }
        }
    }
    $udfBefore = Get-DirState $udfDir
    $cacheDir = if ($cacheMode -eq "warm") { $warmCacheDir } else { $coldCacheDir }
    $cacheFile = Join-Path $cacheDir "components-cache-v4.json"
    if ($cacheMode -ne "warm") {
        if (Test-Path -LiteralPath $cacheFile) { Remove-Item -LiteralPath $cacheFile -ErrorAction SilentlyContinue }
    }
    $cacheBeforeExists = Test-Path $cacheFile
    $cacheBeforeHash = if ($cacheBeforeExists) { Get-Sha256 $cacheFile } else { "" }

    $env:ZTRAYIT_TEST_INSTANCE_SUFFIX = $suffix
    $env:ZTRAYIT_UI_CACHE_DIR = $cacheDir
    $env:ZTRAYIT_PERF_TRACE = "1"
    if ($StartupOpt -ne "") { $env:ZTRAYIT_STARTUP_OPT = $StartupOpt } else { Remove-Item Env:ZTRAYIT_STARTUP_OPT -ErrorAction SilentlyContinue }
    Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue
    Remove-Item Env:ZTRAYIT_TEST_RASTER_SCALE -ErrorAction SilentlyContinue

    if ($FunctionalCase -ne 'None') {
        $listener = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback,$DebugPort)
        try { $listener.Start() } finally { $listener.Stop() }
        $env:ZTRAYIT_WEBVIEW_DEBUG_PORT = [string]$DebugPort
    } else { Remove-Item Env:ZTRAYIT_WEBVIEW_DEBUG_PORT -ErrorAction SilentlyContinue }
    $logOffset = if (Test-Path $logPath) { (Get-Item -LiteralPath $logPath).Length } else { 0 }
    $sampleLogStartOffset = $logOffset
    $functionalResult = $null
    $allPidLines = New-Object System.Collections.Generic.List[string]
    $wallSw = [System.Diagnostics.Stopwatch]::StartNew()
    $proc = $null; $pidNum = 0; $pidPattern = '(?!)'
    $launchRequestEpoch = $null; $processCreatedEpoch = $null
    $samplerReadyEpoch = $null; $samplerBoundEpoch = $null
    $samplerStart = "not-prepared"
    $stable = $false; $procExited = $false; $exitRes = $null
    $sampleError = ""; $samplerSummary = ""; $samplerStopAttempted = $false
    try {
        $samplerStart = [FrameSampler]::Prepare($outFull, $tag)
        $samplerReadyEpoch = [FrameSampler]::SamplerReadyEpochMs
        Write-Utf8NoBom (Join-Path $rawDir ($tag + "-prelaunch.json")) (ConvertTo-Json -InputObject @{ samplerReadyEpochMs = $samplerReadyEpoch; suffix = $suffix; exe = $exe })
        if (@(Get-Process ztrayit-d -ErrorAction SilentlyContinue).Count -gt 0) { throw "Concurrent standard instance; sample aborted" }
        $launchRequestEpoch = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        $proc = Start-Process -FilePath $exe -ArgumentList "--log-level=info" -WorkingDirectory $binDir -PassThru
        $script:ownedProcess = $proc
        $script:ownedSuffix = $suffix
        $pidNum = $proc.Id
        $pidPattern = "\[0*" + $pidNum + ":"
        # Bind immediately after registration; StartTime/JSON I/O must not delay PID binding.
        [FrameSampler]::Bind($pidNum)
        $samplerBoundEpoch = [FrameSampler]::SamplerBoundEpochMs
        $processCreatedEpoch = ([DateTimeOffset]($proc.StartTime.ToUniversalTime())).ToUnixTimeMilliseconds()
        Write-Utf8NoBom (Join-Path $rawDir ($tag + "-owner.json")) (ConvertTo-Json -InputObject @{ pid = $pidNum; suffix = $suffix; exe = $exe; launchRequestEpochMs = $launchRequestEpoch; processCreatedEpochMs = $processCreatedEpoch; samplerReadyEpochMs = $samplerReadyEpoch; samplerBoundEpochMs = $samplerBoundEpoch; udf = $udfDir; cache = $cacheDir })
        $deadline = $TimeoutMs
        while ($wallSw.ElapsedMilliseconds -lt $deadline) {
            $chunk = @(Read-LogChunk $logPath ([ref]$logOffset))
            foreach ($l in $chunk) {
                if ($l -match $pidPattern) {
                    [void]$allPidLines.Add($l)
                    if ($l -match "\[ZTperf\] native page_stable_received") { $stable = $true }
                }
            }
            if ($stable) { break }
            if ($proc.HasExited) { $procExited = $true; break }
            Start-Sleep -Milliseconds 12
        }
        if ($stable) {
            $settleDeadline = [System.Diagnostics.Stopwatch]::StartNew()
            while ($settleDeadline.ElapsedMilliseconds -lt $SettleMs) {
                $chunk = @(Read-LogChunk $logPath ([ref]$logOffset))
                foreach ($l in $chunk) { if ($l -match $pidPattern) { [void]$allPidLines.Add($l) } }
                Start-Sleep -Milliseconds 25
            }
        }
        $samplerStopAttempted = $true
        $samplerSummary = [FrameSampler]::Stop()
        if ($FunctionalCase -ne 'None') {
            if ($samplerSummary -notmatch 'functionalReady=1(?: |$)' -or $samplerSummary -notmatch 'rawGate=1(?: |$)' -or $samplerSummary -match 'tFinalLikeMs=-') { throw 'Initial raw/pixel evidence failed; functional actions not run' }
            $expectedIsolation = '[ZTtest] isolation suffix=' + $suffix + ' udf=' + $udfDir
            if (@($allPidLines | Where-Object { $_.EndsWith($expectedIsolation,[StringComparison]::OrdinalIgnoreCase) }).Count -ne 1) { throw 'Owned native isolation not proven' }
            $ports = @(Get-NetTCPConnection -LocalAddress '127.0.0.1' -LocalPort $DebugPort -State Listen -ErrorAction Stop)
            $ownedUdf = @(Get-UdfProcs $suffix)
            $listeners = @($ports | Where-Object { $ownedUdf.ProcessId -contains $_.OwningProcess } | Select-Object -ExpandProperty OwningProcess -Unique)
            if ($listeners.Count -ne 1) { throw 'Debug port is not owned by exact-suffix WebView process' }
            $proof = @{functionalCase=$FunctionalCase;dedup='1';pid=$pidNum;exe=$exe;suffix=$suffix;udf=$udfDir;port=$DebugPort;listenerAddress='127.0.0.1';listenerPid=$listeners[0];listenerSuffix=$suffix;expectedUrl=([Uri](Join-Path $uiRoot 'index.html')).AbsoluteUri;logPath=$logPath;logStartOffset=$sampleLogStartOffset}
            $proofPath=Join-Path $rawDir ($tag+'-functional-owner.json')
            $resultPath=Join-Path $rawDir ($tag+'-functional.json')
            if ($FunctionalCase -eq 'TrayReopen') {
                $proof.dedup='0'
                $main = [IntPtr][long](@(Import-Csv (Join-Path $framesDir ($tag+'-frames.csv')) | Where-Object {$_.valid -eq '1' -and $_.fg -eq '1'})[-1].hwnd)
                $msg = [IntPtr]::Zero
                $selfId=0
                foreach ($l in $allPidLines) {
                    if ($l -match 'Ztrayit app initialized:.*msgWnd=0x([0-9A-Fa-f]+)') { $msg=[IntPtr][Convert]::ToInt64($Matches[1],16) }
                    if ($l -match 'Tray icon (?:added|updated): key=self uID=(\d+)') { $selfId=[int]$Matches[1] }
                }
                if (!$selfId -or $msg -eq [IntPtr]::Zero) { throw 'Missing self HWND/ID' }
                $events=@()
                function Invoke-TrayStep([string]$action) {
                    if (![TrayReopen]::State($pidNum,$main,$true)){throw 'Main is not foreground'}
                    $proof.step=$action
                    Write-Utf8NoBom $proofPath (ConvertTo-Json -InputObject $proof)
                    $stepOut=Join-Path $rawDir ($tag+'-'+$cycle+'-'+$action+'.json')
                    & node (Join-Path $PSScriptRoot 'functional-language-client.cjs') --owner $proofPath --out $stepOut
                    if ($LASTEXITCODE -ne 0 -or (Get-Content $stepOut -Raw -Encoding UTF8 | ConvertFrom-Json).ok -ne $true){throw "Tray step failed $action"}
                }
                foreach ($cycle in 1..3) {
                    Invoke-TrayStep ("close"+$cycle)
                    $timer=[Diagnostics.Stopwatch]::StartNew()
                    while (![TrayReopen]::State($pidNum,$main,$false) -and $timer.ElapsedMilliseconds -lt 2000){Start-Sleep -Milliseconds 10}
                    if (![TrayReopen]::State($pidNum,$main,$false)){throw 'Close not hidden'}
                    if ($cycle -ne 3){Start-Sleep -Milliseconds 400}
                    $activation=[TrayReopen]::Activate($pidNum,$msg,$selfId,($cycle -eq 2))
                    while (![TrayReopen]::State($pidNum,$main,$true) -and $timer.ElapsedMilliseconds -lt 4500){Start-Sleep -Milliseconds 10}
                    if (![TrayReopen]::State($pidNum,$main,$true)){throw "Not visible/foreground after $activation"}
                    $events+=@{cycle=$cycle;activation=$activation;hwnd=$main.ToInt64();selfId=$selfId;visibleForeground=$true}
                    Write-Utf8NoBom $resultPath (ConvertTo-Json -InputObject @{events=$events;ok=$false} -Depth 5)
                    Invoke-TrayStep 'interact'
                }
                Write-Utf8NoBom $resultPath (ConvertTo-Json -InputObject @{events=$events;ok=$true} -Depth 5)
            } else {
            Write-Utf8NoBom $proofPath (ConvertTo-Json -InputObject $proof -Depth 5)
            & node (Join-Path $PSScriptRoot 'functional-language-client.cjs') --owner $proofPath --out $resultPath
            if ($LASTEXITCODE -ne 0) { throw 'Functional client failed' }
            }
            $functionalResult = Get-Content $resultPath -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($functionalResult.ok -ne $true) { throw 'Functional result gate failed' }
            if ($FunctionalCase -eq 'Reload') {
                # Independent post-reload desktop sample after CDP confirms the new document.
                $reloadTag = $tag + '-reload'
                [void][FrameSampler]::Prepare($outFull,$reloadTag)
                try {
                    [FrameSampler]::Bind($pidNum)
                    Start-Sleep -Milliseconds 250
                } finally {
                    $reloadSummary = [FrameSampler]::Stop()
                    Write-Utf8NoBom (Join-Path $rawDir ($reloadTag+'.txt')) $reloadSummary
                }
                if ($reloadSummary -notmatch 'functionalReady=1(?: |$)' -or [FrameSampler]::SamplerError) { throw 'Reload desktop frames insufficient' }
                $initialHash = Get-Sha256 (Join-Path $framesDir ($tag+'-final.png'))
                $reloadHash = Get-Sha256 (Join-Path $framesDir ($reloadTag+'-final.png'))
                if (-not $initialHash -or $initialHash -ne $reloadHash) { throw 'Reload final screen differs from initial' }
            }
        }
        # final drain
        $chunk = @(Read-LogChunk $logPath ([ref]$logOffset))
        foreach ($l in $chunk) { if ($l -match $pidPattern) { [void]$allPidLines.Add($l) } }
    } catch {
        $sampleError = $_.Exception.Message
    } finally {
        if (-not $samplerStopAttempted -and $samplerStart -ne "not-prepared") {
            try { $samplerStopAttempted = $true; $samplerSummary = [FrameSampler]::Stop() }
            catch { $sampleError += " Sampler stop failed: " + $_.Exception.Message }
        }
        try {
            Write-Utf8NoBom (Join-Path $rawDir ($tag + "-owner.json")) (ConvertTo-Json -InputObject @{ pid = $pidNum; suffix = $suffix; exe = $exe; launchRequestEpochMs = $launchRequestEpoch; processCreatedEpochMs = $processCreatedEpoch; samplerReadyEpochMs = $samplerReadyEpoch; samplerBoundEpochMs = $samplerBoundEpoch; udf = $udfDir; cache = $cacheDir; error = $sampleError })
        } catch { $sampleError += " Owner evidence write failed: " + $_.Exception.Message }
        $exitRes = Stop-OwnProcessGracefully $proc $pidPattern $allPidLines $logPath ([ref]$logOffset) 10000
        $wallDoneMs = [int]$wallSw.ElapsedMilliseconds
    }
    if ([FrameSampler]::SamplerError) { $sampleError += " Sampler error: " + [FrameSampler]::SamplerError }
    try { $udfGone = Wait-UdfProcsGone $suffix 2500 } catch { $udfGone = $false; $sampleError += $_.Exception.Message }
    $isolationExpected = "[ZTtest] isolation suffix=" + $suffix + " udf=" + $udfDir
    $isolationOk = @($allPidLines | Where-Object { $_.EndsWith($isolationExpected, [StringComparison]::OrdinalIgnoreCase) }).Count -eq 1
    $functionalGate = $true
    if ($FunctionalCase -ne 'None') {
        $functionalGate = $null -ne $functionalResult -and $functionalResult.ok -eq $true
        if ($FunctionalCase -in @('Reload','PagesIdle','PagesEarly')) {
            $ids = @($allPidLines | ForEach-Object { if ($_ -match 'webview2_navigation_start .*sdkNavigationId=(\d+)') { $Matches[1] } })
            if ($ids.Count -ne 2 -or $ids[0] -eq $ids[1]) { $functionalGate=$false }
        }
        if ($FunctionalCase -eq 'TrayReopen') {
            $functionalGate = $functionalGate -and @($allPidLines | Where-Object {$_ -match 'native show_gate_capture_begin '}).Count -eq 1 -and
                @($allPidLines | Where-Object {$_ -match 'native show_gate_capture_end .*ok=1'}).Count -eq 1 -and
                @($allPidLines | Where-Object {$_ -match 'native show_gate_restore '}).Count -eq 3 -and
                @($allPidLines | Where-Object {$_ -match 'show_gate_pushstrings_skip|show_gate_capture_fail|show_gate_error_shell|show_gate_timeout |CapturePreview gate failed|\[ERROR'}).Count -eq 0
        } else {
        $orderedMarks=@($allPidLines | Where-Object { $_ -match 'native_p0_boot_snapshot|native_p0_boot_confirmed|show_gate_pushstrings_skip' })
        if ($orderedMarks.Count -ne 3 -or $orderedMarks[0] -notmatch 'native_p0_boot_snapshot' -or $orderedMarks[1] -notmatch 'native_p0_boot_confirmed' -or $orderedMarks[2] -notmatch 'show_gate_pushstrings_skip') { $functionalGate=$false }
        foreach ($mark in @('native_p0_boot_snapshot','native_p0_boot_confirmed','show_gate_pushstrings_skip')) {
            if (@($allPidLines | Where-Object { $_ -match $mark }).Count -ne 1) { $functionalGate=$false }
        }
        }
    }
    $failed = (-not $functionalGate -or -not $isolationOk -or -not $stable -or -not $exitRes.graceful -or -not $exitRes.trayShutdown -or -not $udfGone -or $sampleError -ne "")
    Start-Sleep -Milliseconds 120

    # parse cache/UI perf summaries
    $uiReady = $null; $pageJson = $null
    foreach ($l in $allPidLines) {
        if ($l -match "\[ZTui\] ready (.+)$") { try { $uiReady = $Matches[1] | ConvertFrom-Json } catch { } }
        if ($l -match "\[ZTperf\] page (.+)$") { try { $pageJson = $Matches[1] | ConvertFrom-Json } catch { } }
    }
    $cacheHits = $null; $totalComponents = $null; $mode = ""; $cacheStatus = ""; $compiledCount = $null; $cachePersisted = $null; $cacheWriteError = ""
    if ($uiReady) {
        $cacheHits = $uiReady.cacheHits; $totalComponents = $uiReady.totalComponents; $mode = [string]$uiReady.mode
        $cacheStatus = [string]$uiReady.cacheStatus; $compiledCount = $uiReady.compiledCount
        $cachePersisted = $uiReady.cachePersisted; $cacheWriteError = [string]$uiReady.cacheWriteError
    }
    $expectedHit = ($cacheMode -eq "warm" -and -not $PrimeEmptyWarm)
    $verifyOk = $false
    if ($null -ne $uiReady) {
        if ($expectedHit) {
            $verifyOk = ($mode -eq "cache-hit") -and ($cacheHits -eq $totalComponents) -and ($uiReady.cacheMisses -eq 0)
        } else {
            $verifyOk = ($cacheHits -eq 0) -and ($compiledCount -eq $totalComponents)
        }
    }
    if ($PrimeEmptyWarm) {
        $verifyOk = $verifyOk -and -not $cacheBeforeExists -and $mode -eq 'compiled' -and
            $totalComponents -gt 0 -and $cachePersisted -eq $true -and -not $cacheWriteError -and (Test-Path $cacheFile)
    }
    $cacheAfterExists = Test-Path $cacheFile
    $cacheAfterHash = if ($cacheAfterExists) { Get-Sha256 $cacheFile } else { "" }

    $frameInfo = @{}
    foreach ($m in [regex]::Matches($samplerSummary, '(\w+)=([^\s]+)')) { $frameInfo[$m.Groups[1].Value] = $m.Groups[2].Value }
    $pixelGate = $false
    try {
        $csvPath = Join-Path $framesDir ($tag + "-frames.csv")
        $pixelGate = $frameInfo.ContainsKey("samplerEpochMs") -and $frameInfo.ContainsKey("tFinalLikeMs") -and (Test-PixelGate @(Import-Csv -LiteralPath $csvPath) ([double]$frameInfo["samplerEpochMs"]) ([double]$frameInfo["tFinalLikeMs"]) $wallDoneMs)
    } catch { $sampleError += " Pixel evidence unavailable: " + $_.Exception.Message }
    $clockEvidence = Get-ClockEvidence $allPidLines $launchRequestEpoch $processCreatedEpoch $samplerReadyEpoch $samplerBoundEpoch $(Get-FrameMetric $frameInfo "firstPollEpochMs") $(Get-FrameMetric $frameInfo "tFinalLikeMs")
    $rawGate = $frameInfo.ContainsKey("rawGate") -and $frameInfo["rawGate"] -eq '1'
    $pixelGate = $pixelGate -and $rawGate
    $failed = $failed -or -not $pixelGate -or -not $verifyOk -or -not $clockEvidence.clockOk
    $lines = New-Object System.Collections.Generic.List[string]
    $lines.Add(("SAMPLE tag=" + $tag + " cacheMode=" + $cacheMode + " wvMode=" + $wvMode + " suffix=" + $suffix + " startupOpt=" + $StartupOpt +
        " pid=" + $pidNum + " stable=" + $stable + " procExited=" + $procExited +
        " timeoutMs=" + $TimeoutMs + " wallDoneMs=" + $wallDoneMs +
        " launchRequestEpochMs=" + $launchRequestEpoch + " processCreatedEpochMs=" + $processCreatedEpoch + " samplerReadyEpochMs=" + $samplerReadyEpoch + " samplerBoundEpochMs=" + $samplerBoundEpoch + " " + $samplerStart +
        " cacheDir=" + $cacheDir + " cacheBeforeExists=" + $cacheBeforeExists + " cacheBeforeSha=" + $cacheBeforeHash +
        " cacheAfterExists=" + $cacheAfterExists + " cacheAfterSha=" + $cacheAfterHash +
        " udfDir=" + $udfDir + " udfBeforeExists=" + $udfBefore.exists + " udfBeforeFiles=" + $udfBefore.files + " udfBeforeBytes=" + $udfBefore.bytes))
    $lines.Add(("FINGERPRINT exeSha=" + (Get-Sha256 $exe) + " userCacheSha=" + (Get-Sha256 $userCachePath) + " uiSourceHash=" + $uiSourceHash + " uiClassic=" + $manifest.uiClassic + " mainWindow=" + $manifest.mainWindowXml))
    $lines.Add(("CACHE_VERIFY expectWarm=" + $expectedHit + " ok=" + $verifyOk + " mode=" + $mode + " cacheStatus=" + $cacheStatus +
        " cacheHits=" + $cacheHits + " totalComponents=" + $totalComponents + " cacheMisses=" + $(if ($uiReady) { $uiReady.cacheMisses } else { "" }) +
        " compiledCount=" + $compiledCount + " cachePersisted=" + $cachePersisted + " cacheWriteError=" + $cacheWriteError))
    $lines.Add(("STATUS pixelGate=" + $pixelGate + " isolationOk=" + $isolationOk + " failed=" + $failed + " udfGone=" + $udfGone + " error=" + $sampleError))
    $lines.Add(("CLOCKS " + (ConvertTo-Json -InputObject $clockEvidence -Compress)))
    $lines.Add(("FRAME_SUMMARY " + $samplerSummary))
    $lines.Add(("EXIT graceful=" + $exitRes.graceful + " trayShutdown=" + $exitRes.trayShutdown + " forced=" + $exitRes.forced + " exitMs=" + $exitRes.exitMs + " msgHwnd=" + $exitRes.msgHwnd + " posted=" + $exitRes.posted + " exitGate=" + $(if ($exitRes.trayShutdown) { "TrayIconManager.shutdown" } else { "none" })))
    foreach ($l in $allPidLines) { $lines.Add($l) }
    Write-Utf8NoBom (Join-Path $rawDir ($tag + ".txt")) ($lines -join "`n")

    $frameInfo = @{}
    foreach ($m in [regex]::Matches($samplerSummary, '(\w+)=([^\s]+)')) { $frameInfo[$m.Groups[1].Value] = $m.Groups[2].Value }
    $rec = [ordered]@{
        tag = $tag; cacheMode = $cacheMode; wvMode = $wvMode; suffix = $suffix; pid = $pidNum; stable = $stable
        verifyOk = $verifyOk; mode = $mode; cacheHits = $cacheHits; totalComponents = $totalComponents; compiledCount = $compiledCount
        udfBeforeExists = $udfBefore.exists; udfBeforeFiles = $udfBefore.files; udfBeforeBytes = $udfBefore.bytes
        cacheBeforeExists = $cacheBeforeExists; cacheAfterExists = $cacheAfterExists
        samplerEpochMs = Get-FrameMetric $frameInfo "samplerEpochMs"
        tHwndFoundMs = Get-FrameMetric $frameInfo "tHwndFoundMs"
        tFirstVisibleMs = Get-FrameMetric $frameInfo "tFirstVisibleMs"
        tFirstWhiteMs = Get-FrameMetric $frameInfo "tFirstWhiteMs"
        tFirstNonWhiteMs = Get-FrameMetric $frameInfo "tFirstNonWhiteMs"
        tFinalLikeMs = Get-FrameMetric $frameInfo "tFinalLikeMs"
        rows = [int]$frameInfo["rows"]; visibleFrames = [int]$frameInfo["visibleFrames"]; whiteFrames = [int]$frameInfo["whiteFrames"]
        wallDoneMs = $wallDoneMs
        exitGraceful = $exitRes.graceful; exitTrayShutdown = $exitRes.trayShutdown; exitForced = $exitRes.forced; exitMs = $exitRes.exitMs
    }
    $rec.primeEmptyWarm = [bool]$PrimeEmptyWarm
    $rec.functionalCase = $FunctionalCase
    $rec.functionalGate = $functionalGate
    $rec.instrument = "raw-pool-v1 (new baseline; not n5 sampler)"
    $rec.visualCoverageComplete = $frameInfo["visualCoverageComplete"] -eq '1'
    $rec.visibleNonForegroundRows = Get-FrameMetric $frameInfo "visibleNonForegroundRows"
    $rec.completeCandidateStreak = Get-FrameMetric $frameInfo "completeCandidateStreak"
    $rec.rawGate = $rawGate
    $rec.rawBudgetDrops = Get-FrameMetric $frameInfo "rawBudgetDrops"
    $rec.clockOk = $clockEvidence.clockOk
    $rec.clocks = $clockEvidence
    $rec.firstPollEpochMs = Get-FrameMetric $frameInfo "firstPollEpochMs"
    $rec.sampleClockOrigin = "samplerReadyEpochMs (prepared before launch request)"
    $rec.pixelGate = [bool]$pixelGate
    $rec.isolationOk = $isolationOk
    $rec.expectedSuffix = $suffix
    $rec.expectedUdf = $udfDir
    $rec.failed = [bool]$failed
    $rec.udfGone = $udfGone
    $rec.cacheBeforeSha256 = $cacheBeforeHash
    $rec.cacheAfterSha256 = $cacheAfterHash
    $rec.cacheStatus = $cacheStatus
    $rec.error = $sampleError
    $rec.launchRequestEpochMs = $launchRequestEpoch
    $rec.processCreatedEpochMs = $processCreatedEpoch
    $rec.samplerReadyEpochMs = $samplerReadyEpoch
    $rec.samplerBoundEpochMs = $samplerBoundEpoch
    $rec.unknownFrames = "Rows with valid=0 or fg=0 and unsampled intervals are unknown"
    $script:runResults.Add($rec)
    Write-Utf8NoBom (Join-Path $outFull "runs.json") (ConvertTo-Json -InputObject @($script:runResults.ToArray()) -Depth 5)
    if ($failed -or -not $verifyOk) { throw "Sample failed; evidence persisted: $tag pid=$pidNum" }
    Write-Output ("DONE " + $tag + " pid=" + $pidNum + " stable=" + $stable + " verifyOk=" + $verifyOk + " mode=" + $mode + " hits=" + $cacheHits + "/" + $totalComponents + " wvUdfExistsBefore=" + $udfBefore.exists + " frames tVisible=" + $rec.tFirstVisibleMs + " tWhite=" + $rec.tFirstWhiteMs + " tNonWhiteAfterWhite=" + $rec.tFirstNonWhiteMs + " tFinalLike=" + $rec.tFinalLikeMs + " exitGraceful=" + $exitRes.graceful + " trayShutdown=" + $exitRes.trayShutdown + " forced=" + $exitRes.forced)
}

$restoreInfo = ""
try {
    if (-not $SkipRuns) {
        for ($i = 1; $i -le $PrimeSamples; $i++) { Invoke-Sample ("prime-warm-" + $i) "warm" "warm" 0 }
        for ($i = 1; $i -le $WarmSamples; $i++) { Invoke-Sample ("warm-" + $i) "warm" "warm" 0 }
        for ($i = 1; $i -le $ColdUiSamples; $i++) { Invoke-Sample ("cold-ui-" + $i) "cold" "warm" 0 }
        for ($i = 1; $i -le $ColdWvSamples; $i++) { Invoke-Sample ("cold-wv-" + $i) "warm" "cold" (10 + $i) }
        for ($i = 1; $i -le $ColdBothSamples; $i++) { Invoke-Sample ("cold-both-" + $i) "cold" "cold" (20 + $i) }
    }
    Write-Utf8NoBom (Join-Path $outFull "runs.json") ($script:runResults | ConvertTo-Json -Depth 5)
} finally {
    # restore env
    if ($null -eq $oldEnv.debugPort) { Remove-Item Env:ZTRAYIT_WEBVIEW_DEBUG_PORT -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_WEBVIEW_DEBUG_PORT=$oldEnv.debugPort }
    if ($null -eq $oldEnv.suffix) { Remove-Item Env:ZTRAYIT_TEST_INSTANCE_SUFFIX -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_TEST_INSTANCE_SUFFIX = $oldEnv.suffix }
    if ($null -eq $oldEnv.cacheDir) { Remove-Item Env:ZTRAYIT_UI_CACHE_DIR -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_UI_CACHE_DIR = $oldEnv.cacheDir }
    if ($null -eq $oldEnv.perf) { Remove-Item Env:ZTRAYIT_PERF_TRACE -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_PERF_TRACE = $oldEnv.perf }
    if ($null -eq $oldEnv.wvArgs) { Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue } else { $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $oldEnv.wvArgs }
    if ($null -eq $oldEnv.scale) { Remove-Item Env:ZTRAYIT_TEST_RASTER_SCALE -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_TEST_RASTER_SCALE = $oldEnv.scale }
    if ($null -eq $oldEnv.startupOpt) { Remove-Item Env:ZTRAYIT_STARTUP_OPT -ErrorAction SilentlyContinue } else { $env:ZTRAYIT_STARTUP_OPT = $oldEnv.startupOpt }
    Write-Utf8NoBom (Join-Path $outFull "runs.json") (ConvertTo-Json -InputObject @($script:runResults.ToArray()) -Depth 5)
    $unsafeRestore = @(Get-Process ztrayit-d -ErrorAction SilentlyContinue).Count -gt 0
    if ($script:ownedSuffix -and (Get-UdfProcs $script:ownedSuffix).Count -gt 0) { $unsafeRestore = $true }
    if ($unsafeRestore) {
        Write-Utf8NoBom (Join-Path $outFull "restore.txt") "RESTORE_DEFERRED: live process/UDF; backups preserved; do not continue matrix."
        throw "RESTORE_DEFERRED: process still alive; shared config left in place"
    }
    # restore settings/profiles bytes
    [System.IO.File]::WriteAllBytes($settingsPath, $settingsBackup)
    [System.IO.File]::WriteAllBytes($profilesPath, $profilesBackup)
    $settingsHashAfter = Get-Sha256 $settingsPath
    $profilesHashAfter = Get-Sha256 $profilesPath
    $userCacheHashAfter = Get-Sha256 $userCachePath
    $restoreInfo = ("CONFIG_RESTORED settingsSame=" + ($settingsHashBefore -eq $settingsHashAfter) + " profilesSame=" + ($profilesHashBefore -eq $profilesHashAfter) + " userCacheSame=" + ($userCacheHashBefore -eq $userCacheHashAfter))
    Write-Utf8NoBom (Join-Path $outFull "restore.txt") ($restoreInfo + "`n" + "userCacheHashBefore=" + $userCacheHashBefore + "`n" + "userCacheHashAfter=" + $userCacheHashAfter + "`n")
    if ($settingsHashBefore -ne $settingsHashAfter -or $profilesHashBefore -ne $profilesHashAfter -or $userCacheHashBefore -ne $userCacheHashAfter) { throw "Config/cache hash verification failed" }
}
# Isolated UDF/cache retained for evidence; no automatic process or tray cleanup.
Write-Output $restoreInfo
Write-Output ("OUT_DIR=" + $outFull)
