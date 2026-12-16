$ErrorActionPreference='Stop'
$out=Join-Path (Split-Path -Parent $PSScriptRoot) 'tmp/gdi-readback-offline'
[void](New-Item -ItemType Directory -Path $out -ErrorAction SilentlyContinue)
$cs=@"
using System;using System.IO;using System.Drawing;using System.Drawing.Imaging;using System.Runtime.InteropServices;
public class GdiProbeResult {public int Height;public bool OldStartBlack;public string PixelSha256,PngSha256,File;}
public static class GdiReadbackProbe {
 [StructLayout(LayoutKind.Sequential)]struct RECT{public int l,t,r,b;}
 [StructLayout(LayoutKind.Sequential)]struct BIH{public uint size;public int width,height;public ushort planes,bits;public uint compression,imageSize;public int x,y;public uint used,important;}
 [StructLayout(LayoutKind.Sequential)]struct BMI{public BIH h;public uint colors;}
 [DllImport("user32.dll")]static extern IntPtr GetDC(IntPtr h);[DllImport("user32.dll")]static extern int ReleaseDC(IntPtr h,IntPtr d);
 [DllImport("user32.dll")]static extern int FillRect(IntPtr d,ref RECT r,IntPtr b);
 [DllImport("gdi32.dll")]static extern IntPtr CreateCompatibleDC(IntPtr d);[DllImport("gdi32.dll")]static extern IntPtr CreateCompatibleBitmap(IntPtr d,int w,int h);
 [DllImport("gdi32.dll")]static extern IntPtr SelectObject(IntPtr d,IntPtr o);[DllImport("gdi32.dll")]static extern bool DeleteObject(IntPtr o);[DllImport("gdi32.dll")]static extern bool DeleteDC(IntPtr d);
 [DllImport("gdi32.dll")]static extern IntPtr CreateSolidBrush(uint c);[DllImport("gdi32.dll")]static extern bool SetPixelV(IntPtr d,int x,int y,uint c);[DllImport("gdi32.dll")]static extern bool GdiFlush();
 [DllImport("gdi32.dll")]static extern int GetDIBits(IntPtr d,IntPtr b,uint start,uint lines,byte[] data,ref BMI info,uint usage);
 static void Check(bool value,string msg){if(!value)throw new Exception(msg);}
 public static GdiProbeResult Run(int height,string output){
  const int cap=2048,w=891;IntPtr display=IntPtr.Zero,dc=IntPtr.Zero,bmp=IntPtr.Zero,old=IntPtr.Zero,black=IntPtr.Zero,white=IntPtr.Zero;
  try{
   display=GetDC(IntPtr.Zero);dc=CreateCompatibleDC(display);bmp=CreateCompatibleBitmap(display,cap,cap);Check(display!=IntPtr.Zero&&dc!=IntPtr.Zero&&bmp!=IntPtr.Zero,"GDI allocation");old=SelectObject(dc,bmp);
   black=CreateSolidBrush(0);white=CreateSolidBrush(0xffffff);var all=new RECT{r=cap,b=cap};FillRect(dc,ref all,black);var client=new RECT{r=w,b=height};FillRect(dc,ref client,white);
   Check(SetPixelV(dc,0,0,0x0000ff)&&SetPixelV(dc,w-1,height-1,0xff0000),"draw known top red/bottom blue");GdiFlush();SelectObject(dc,old);
   var info=new BMI{h=new BIH{size=40,width=cap,height=-cap,planes=1,bits=32}};var data=new byte[cap*cap*4];bool wrongBlack=false;
   if(height==661){Check(GetDIBits(dc,bmp,0,(uint)height,data,ref info,0)==height,"old read rows");wrongBlack=true;for(int y=0;y<height;y++)for(int x=0;x<w;x++){int i=(y*cap+x)*4;if(data[i]!=0||data[i+1]!=0||data[i+2]!=0)wrongBlack=false;}Check(wrongBlack,"old start=0 must reproduce black non-full-height read");}
   Check(GetDIBits(dc,bmp,(uint)(cap-height),(uint)height,data,ref info,0)==height,"correct read rows");int bottom=((height-1)*cap+w-1)*4,mid=((height/2)*cap+w/2)*4;
   Check(data[0]==0&&data[1]==0&&data[2]==255,"top red orientation");Check(data[bottom]==255&&data[bottom+1]==0&&data[bottom+2]==0,"bottom blue orientation");Check(data[mid]==255&&data[mid+1]==255&&data[mid+2]==255,"white body");
   var store=new RawFrameStore(w*height*4,w*height*4);var frame=store.Store(height,data,cap*4,w,height);string name="height-"+height+".png";RawFrameStore.Encode(frame,output,name);
   using(var image=new Bitmap(Path.Combine(output,name))){Check(image.GetPixel(0,0).R==255&&image.GetPixel(0,0).B==0,"PNG top red");Check(image.GetPixel(w-1,height-1).B==255&&image.GetPixel(w-1,height-1).R==0,"PNG bottom blue");}
   return new GdiProbeResult{Height=height,OldStartBlack=wrongBlack,PixelSha256=frame.PixelSha256,PngSha256=frame.PngSha256,File=name};
  }finally{if(dc!=IntPtr.Zero&&old!=IntPtr.Zero)SelectObject(dc,old);if(bmp!=IntPtr.Zero)DeleteObject(bmp);if(black!=IntPtr.Zero)DeleteObject(black);if(white!=IntPtr.Zero)DeleteObject(white);if(dc!=IntPtr.Zero)DeleteDC(dc);if(display!=IntPtr.Zero)ReleaseDC(IntPtr.Zero,display);}
 }
}
"@
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition ($cs+[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'raw-frame-store.cs')))
$results=@(foreach($h in @(1,2,661,1024,2047,2048)){[GdiReadbackProbe]::Run($h,$out)})
$text=[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'startup-whitescreen-real.ps1'))
if(-not $text.Contains('GetDIBits(memDc, bmp, (uint)(CAPH-ch), (uint)ch')){throw 'Production sampler offset differs from regression'}
[IO.File]::WriteAllText((Join-Path $out 'results.json'),(ConvertTo-Json -InputObject $results -Depth 4),(New-Object Text.UTF8Encoding($false)))
Write-Output 'GDI_READBACK_OFFLINE_PASS real memory DC, heights 1/2/661/1024/2047/2048, old black reproduced, fixed top/bottom and same-pixel PNG/hash; NO desktop capture/product'