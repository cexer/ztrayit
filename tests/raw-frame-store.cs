// Pure bounded raw storage. No desktop/Win32 calls; encoding is invoked only after sampler join.
public sealed class RawFrameRef {
    public long Id; public int Width,Height,Offset,Length; public byte[] Pool;
    public bool Retained; public string DropReason="",File="",PixelSha256="",PngSha256="";
}
public sealed class RawFrameStore {
    readonly byte[] prefix,latest; int used; RawFrameRef last;
    public bool BudgetExhausted { get; private set; }
    public int PrefixBytesUsed { get { return used; } }
    public RawFrameStore(int prefixBytes,int maxFrameBytes) {
        if(prefixBytes<0||maxFrameBytes<=0)throw new ArgumentOutOfRangeException();
        prefix=new byte[prefixBytes]; latest=new byte[maxFrameBytes];
    }
    public void Reset(){used=0;last=null;BudgetExhausted=false;}
    public RawFrameRef Store(long id,byte[] source,int stride,int width,int height) {
        int row=checked(width*4),length=checked(row*height);
        if(width<=0||height<=0||stride<row||source==null||source.Length<checked(stride*height)||length>latest.Length)throw new ArgumentException("raw geometry/budget");
        var f=new RawFrameRef{Id=id,Width=width,Height=height,Length=length,Retained=true};
        if(length<=prefix.Length-used){f.Pool=prefix;f.Offset=used;used+=length;}
        else {BudgetExhausted=true;if(last!=null&&Object.ReferenceEquals(last.Pool,latest)){last.Retained=false;last.DropReason="latest-overwritten";}f.Pool=latest;f.DropReason="prefix-budget-exhausted";}
        for(int y=0;y<height;y++){Buffer.BlockCopy(source,y*stride,f.Pool,f.Offset+y*row,row);for(int x=3;x<row;x+=4)f.Pool[f.Offset+y*row+x]=255;}
        last=f;return f;
    }
    public static string Hash(byte[] bytes,int offset,int length) {
        using(var h=System.Security.Cryptography.SHA256.Create())return BitConverter.ToString(h.ComputeHash(bytes,offset,length)).Replace("-","").ToLowerInvariant();
    }
    public static void Encode(RawFrameRef f,string directory,string name) {
        if(f==null||!f.Retained)throw new InvalidOperationException("Raw frame not retained");
        using(var bmp=new Bitmap(f.Width,f.Height,PixelFormat.Format32bppArgb)) {
            var data=bmp.LockBits(new Rectangle(0,0,f.Width,f.Height),ImageLockMode.WriteOnly,PixelFormat.Format32bppArgb);
            try {for(int y=0;y<f.Height;y++)Marshal.Copy(f.Pool,f.Offset+y*f.Width*4,IntPtr.Add(data.Scan0,y*data.Stride),f.Width*4);}
            finally {bmp.UnlockBits(data);}
            bmp.Save(Path.Combine(directory,name),ImageFormat.Png);
        }
        f.File=name;f.PixelSha256=Hash(f.Pool,f.Offset,f.Length);
        byte[] png=System.IO.File.ReadAllBytes(Path.Combine(directory,name));f.PngSha256=Hash(png,0,png.Length);
    }
}