using System;
using System.Text;
using System.Threading;
using System.Runtime.InteropServices;

public static class TrayReopen {
    delegate bool EnumProc(IntPtr h,IntPtr arg);
    [DllImport("user32.dll")] static extern bool EnumThreadWindows(uint thread,EnumProc cb,IntPtr arg);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll",CharSet=CharSet.Unicode,ExactSpelling=true)] static extern int GetClassNameW(IntPtr h,[Out] StringBuilder name,int size);
    [DllImport("user32.dll")] static extern bool PostMessageW(IntPtr h,uint msg,IntPtr w,IntPtr l);
    [DllImport("user32.dll")] static extern IntPtr SendMessageTimeoutW(IntPtr h,uint msg,IntPtr w,IntPtr l,uint flags,uint timeout,out IntPtr result);
    [DllImport("user32.dll")] static extern uint GetMenuItemID(IntPtr menu,int pos);
    [DllImport("user32.dll")] static extern int GetMenuItemCount(IntPtr menu);
    [DllImport("user32.dll")] static extern uint GetMenuState(IntPtr menu,uint item,uint flags);
    [DllImport("user32.dll",CharSet=CharSet.Unicode,ExactSpelling=true)] static extern int GetMenuStringW(IntPtr menu,uint item,[Out] StringBuilder label,int size,uint flags);
    [DllImport("oleacc.dll")] static extern int AccessibleObjectFromWindow(IntPtr h,uint id,ref Guid iid,[MarshalAs(UnmanagedType.Interface)]out Accessibility.IAccessible menu);
    static uint Owner(IntPtr h,int pid) {
        uint p; uint t=GetWindowThreadProcessId(h,out p);
        if(t==0||p!=pid)throw new Exception("Not an owned window");
        return t;
    }
    static void Post(int pid,IntPtr h,uint msg,int w,int l) {
        Owner(h,pid);
        if(!PostMessageW(h,msg,new IntPtr(w),new IntPtr(l)))throw new Exception("Post failed");
    }
    public static bool State(int pid,IntPtr h,bool shown) {
        Owner(h,pid);
        return shown ? IsWindowVisible(h)&&GetForegroundWindow()==h : !IsWindowVisible(h);
    }
    public static string Activate(int pid,IntPtr owner,int self,bool menu) {
        uint thread=Owner(owner,pid);
        if(self<=0)throw new Exception("Missing self icon");
        Post(pid,owner,0x800A,self,menu?0x205:0x202);
        if(!menu)return "WM_LBUTTONUP";
        IntPtr popup=IntPtr.Zero;
        try {
            for(int i=0;i<150&&popup==IntPtr.Zero;i++){
                Thread.Sleep(10);
                EnumThreadWindows(thread,delegate(IntPtr h,IntPtr arg){
                    StringBuilder name=new StringBuilder(64);
                    GetClassNameW(h,name,64);
                    if(IsWindowVisible(h)&&name.ToString()=="#32768"){popup=h;return false;}
                    return true;
                },IntPtr.Zero);
            }
            if(popup==IntPtr.Zero)throw new Exception("Owned popup not found");
            Owner(popup,pid);
            IntPtr hm;
            if(SendMessageTimeoutW(popup,0x1E1,IntPtr.Zero,IntPtr.Zero,2,300,out hm)==IntPtr.Zero||
               hm==IntPtr.Zero||GetMenuItemCount(hm)!=3||GetMenuItemID(hm,0)!=200)
                throw new Exception("Unexpected self menu");
            StringBuilder text=new StringBuilder(128);
            if(GetMenuStringW(hm,0,text,128,0x400)==0)throw new Exception("Menu label missing");
            Guid iid=typeof(Accessibility.IAccessible).GUID;
            Accessibility.IAccessible accessible;
            int hr=AccessibleObjectFromWindow(popup,unchecked((uint)-4),ref iid,out accessible);
            if(hr<0||accessible==null)throw new Exception("Popup accessibility unavailable: "+hr);
            try {
                string name=accessible.get_accName(1);
                string label=text.ToString().Replace("&","").Trim();
                if(String.IsNullOrEmpty(name)||name.Replace("&","").Trim()!=label ||
                   Convert.ToInt32(accessible.get_accRole(1))!=0x0c ||
                   (GetMenuState(hm,0,0x400)&3)!=0 || GetMenuItemID(hm,0)!=200)
                    throw new Exception("Accessible menu option mismatch: "+name+" / "+label);
                Owner(popup,pid);
                accessible.accDoDefaultAction(1);
                return "WM_RBUTTONUP popup="+popup+" MSAA IDM_OPTIONS=200 "+name;
            } finally { Marshal.ReleaseComObject(accessible); }
        } catch {
            Post(pid,owner,0x1F,0,0); // Cancel only this menu loop
            throw;
        }
    }
}
