"""In-place Release host with the actual bin/ui, bin/settings and bin/log. Only post to this child's verified HWNDs."""
import argparse
from datetime import datetime
import ctypes as c
import ctypes.wintypes as w
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from PIL import Image, ImageChops

root = Path(__file__).resolve().parents[1]
exe = root / "bin/ztrayit.exe"
u, k, g = c.windll.user32, c.windll.kernel32, c.windll.gdi32
u.FindWindowW.restype = w.HWND
u.GetForegroundWindow.restype = w.HWND
u.GetDC.restype = g.CreateCompatibleDC.restype = g.CreateCompatibleBitmap.restype = g.SelectObject.restype = w.HANDLE
u.SetProcessDPIAware()
APP = 0x8000


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest() if path.exists() else None


def owned(h):
    pid = w.DWORD()
    return h and u.GetWindowThreadProcessId(h, c.byref(pid)) and pid.value == proc.pid and proc.poll() is None


def send(h, msg, wp=0, lp=0):
    if not owned(h) or not u.PostMessageW(h, msg, wp, lp):
        raise RuntimeError("window ownership or post failed")


def wait(fn, timeout=6):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        result = fn()
        if result:
            return result
        if proc.poll() is not None:
            raise RuntimeError("premature exit")
        time.sleep(.01)
    raise TimeoutError(str(fn))


def log():
    lines = []
    for file in sorted((data / "log").glob("*.log")):
        with file.open("rb") as stream:
            start = offsets.get(file, 0)
            if start <= file.stat().st_size:
                stream.seek(start)
            for line in stream.read().decode("utf8", "replace").splitlines():
                if "[%08d:" % proc.pid in line:
                    lines.append(line)
    return "\n".join(lines)


def main_hwnd():
    found = []
    @c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
    def check(h, _):
        name = c.create_unicode_buffer(128)
        if owned(h) and u.GetClassNameW(h, name, 128) and name.value == "ZionJSWkeHost":
            found.append(h)
        return True
    u.EnumWindows(check, 0)
    return found[0] if len(found) == 1 else None


def rect():
    r = w.RECT()
    assert owned(host) and u.GetClientRect(host, c.byref(r))
    return r.right, r.bottom


def capture(name="initial"):
    # Print only this client's own surface. Never copy desktop pixels.
    width, height = rect()
    dc = w.HANDLE(u.GetDC(host))
    mem = w.HANDLE(g.CreateCompatibleDC(dc))
    bmp = w.HANDLE(g.CreateCompatibleBitmap(dc, width, height))
    old = w.HANDLE(g.SelectObject(mem, bmp))
    try:
        assert owned(host) and u.PrintWindow(host, mem, 3 if u.GetWindowLongW(host, -20) & 0x80000 else 1)
        g.SelectObject(mem, old)
        info = (c.c_int * 10)(40, width, -height, 1 | (32 << 16))
        pixels = c.create_string_buffer(width * height * 4)
        assert g.GetDIBits(mem, bmp, 0, height, pixels, info, 0) == height
        im = Image.frombytes("RGB", (width, height), pixels.raw, "raw", "BGRX")
        im.save(out / (name + ".png"))
        assert im.getcolors(16) is None
        return im
    finally:
        g.SelectObject(mem, old)
        g.DeleteObject(bmp)
        g.DeleteDC(mem)
        u.ReleaseDC(host, dc)


def check_icons():
    # Compare both native window icons with the EXE's own icon on two backgrounds.
    # An incorrect AND mask can be invisible when painted on black alone.
    u.SendMessageW.restype = c.c_ssize_t
    u.LoadIconW.restype = k.LoadLibraryExW.restype = w.HANDLE
    module = k.LoadLibraryExW(str(exe), None, 2)  # LOAD_LIBRARY_AS_DATAFILE
    assert module
    size = u.GetSystemMetrics(11)  # SM_CXICON
    dc = w.HANDLE(u.GetDC(None))
    mem = w.HANDLE(g.CreateCompatibleDC(dc))
    bmp = w.HANDLE(g.CreateCompatibleBitmap(dc, size, size))
    old = w.HANDLE(g.SelectObject(mem, bmp))

    def paint(icon, rop):
        g.SelectObject(mem, bmp)
        assert g.PatBlt(mem, 0, 0, size, size, rop)
        assert u.DrawIconEx(mem, 0, 0, w.HANDLE(icon), size, size, 0, None, 3)
        g.SelectObject(mem, old)
        info = (c.c_int * 10)(40, size, -size, 1 | (32 << 16))
        pixels = c.create_string_buffer(size * size * 4)
        assert g.GetDIBits(mem, bmp, 0, size, pixels, info, 0) == size
        return Image.frombytes("RGB", (size, size), pixels.raw, "raw", "BGRX")

    try:
        original = u.LoadIconW(w.HANDLE(module), 101)  # IDI_TRAYIT_APP
        assert original and owned(host)
        icons = [u.SendMessageW(host, 0x7f, kind, 0) for kind in (0, 1)]
        assert all(icons)
        differences = {}
        for color, rop in (("white", 0x00FF0062), ("black", 0x00000042)):
            expected = paint(original, rop)
            expected.save(out / ("resource-" + color + ".png"))
            for name, icon in zip(("small", "large"), icons):
                actual = paint(icon, rop)
                actual.save(out / (name + "-" + color + ".png"))
                differences[name + "-" + color] = ImageChops.difference(expected, actual).getbbox()
        report["iconDiff"] = differences
        print("Icon differences", differences)
        assert not any(differences.values()), differences
    finally:
        g.SelectObject(mem, old)
        g.DeleteObject(bmp)
        g.DeleteDC(mem)
        u.ReleaseDC(None, dc)
        k.FreeLibrary(w.HANDLE(module))


def probe(tab):
    n = log().count("Probe ok=1 result=")
    send(msg, APP + 13)
    wait(lambda: log().count("Probe ok=1 result=") > n)
    text = log()
    controls = json.loads(re.findall(r"WKE controls=(\{.*\})", text)[-1])
    result = json.loads(re.findall(r"Probe ok=1 result=(\{.*\})", text)[-1])
    report["steps"].append([result, controls])
    print(result, controls, flush=True)
    assert not controls.get("error") and not result.get("errors") and result["ok"]
    assert result["activeTab"] == tab and result["tabs"] == 5
    assert controls["autoLayouts"] == 1, controls
    assert controls["layoutStats"]["passes"] > 0
    return controls


def click(controls, idx):
    pointer(controls, controls["points"][idx])


def pointer(controls, point, right=False):
    width, height = rect()
    x, y = point[:2]
    scale = width / controls["width"]
    x, y = round(x*scale), round(y*scale)
    assert 0 < x < width and 0 < y < height and u.IsWindowVisible(host)
    pos = x | (y << 16)
    events = [(0x204, 2), (0x205, 0)] if right else [(0x201, 1), (0x202, 0)]
    for event, flags in [(0x200, 0)] + events:
        send(host, event, flags, pos)
    time.sleep(.15)


def hover_checks(controls):
    points = controls["checks"]
    assert len(points) == 15
    scale = rect()[0] / controls["width"]
    def move(point):
        x,y = [round(v*scale) for v in point]
        send(host, 0x200, 0, x | (y << 16))
    # Prime the layered surface before comparing two hover/leave cycles.
    move(points[0])
    time.sleep(.12)
    move((4,12))
    send(host, 0x2A3)
    time.sleep(.12)
    before = capture("hover-before")
    for idx in (0,3,6,7,11,14,13,1):
        move(points[idx])
        move(points[(idx+1)%len(points)])
        time.sleep(.04)
    move((4,12))
    send(host, 0x2A3)
    time.sleep(.12)
    after = capture("hover-after")
    report["hoverDiff"] = ImageChops.difference(before,after).getbbox()
    assert report["hoverDiff"] is None, report["hoverDiff"]


def check_tray_labels():
    group = re.search(r"Tray icon added: key=group:.*? uID=(\d+)",log())
    if not group:
        print("No managed tray group; menu labels not exercised")
        return

    def find_popup():
        found = []
        @c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
        def visit(h, _):
            name = c.create_unicode_buffer(64)
            if owned(h) and u.GetClassNameW(h,name,64) and name.value=="#32768" and u.IsWindowVisible(h):
                found.append(h)
            return True
        u.EnumWindows(visit,0)
        return found[0] if len(found)==1 else None

    send(msg,APP+10,int(group[1]),0x205)
    try:
        h=wait(find_popup,3)
        u.SendMessageW.restype=c.c_ssize_t
        menu=w.HANDLE(u.SendMessageW(h,0x1E1,0,0)) # MN_GETHMENU
        assert u.IsMenu(menu)
        labels=[]
        for i in range(u.GetMenuItemCount(menu)):
            value=c.create_unicode_buffer(512)
            if u.GetMenuStringW(menu,i,value,512,0x400):
                labels.append(value.value)
        # Do not record managed application titles.
        pairs=[]
        for locale in ("zh_CN","en_US"):
            strings={s.get("key"):s.text for s in ET.parse(data/"lang"/(locale+".xml")).iter("S")}
            pairs.append([strings["menu.place-in-tray"],strings["menu.edit-profile"]])
        matches=[pair for pair in pairs if all(value in labels for value in pair)]
        assert len(matches)==1
        report["trayLabels"]=matches[0]
    finally:
        send(msg,0x1F) # WM_CANCELMODE on the verified popup owner
        wait(lambda:not find_popup())


def hover_title(controls):
    scale = rect()[0] / controls["width"]
    saved = w.POINT()
    assert u.GetCursorPos(c.byref(saved))
    u.WindowFromPoint.restype = w.HWND
    def move(x,y):
        pos = w.POINT(x,y)
        assert owned(host) and u.ClientToScreen(host,c.byref(pos))
        assert u.WindowFromPoint(pos) == host, "title bar is obscured"
        assert u.SetCursorPos(pos.x,pos.y)
        time.sleep(.12)
        current = w.POINT()
        assert u.GetCursorPos(c.byref(current)) and (current.x,current.y)==(pos.x,pos.y), "cursor left hover target"
    try:
        for idx, point in enumerate(controls["buttons"]):
            x,y = [round(v*scale) for v in point]
            move(40,y)
            idle = capture("title-idle")
            move(x,y)
            hot = capture("title-hover-" + str(idx))
            move(40,y)  # Non-client caption. The host must forward the real leave.
            after = capture("title-left")
            assert ImageChops.difference(idle,after).getbbox() is None, idx
            diff = ImageChops.difference(idle,hot).getbbox()
            assert diff and diff[0]<=x<diff[2] and diff[1]<=y<diff[3], (idx,diff)
            report.setdefault("titleHover",[]).append(diff)
        x,y=controls["checks"][0]
        move(round(x*scale),round(y*scale))
        idle=capture("tip-pending")
        time.sleep(.5)
        shown=capture("tip-visible")
        report["tipBounds"]=ImageChops.difference(idle,shown).getbbox()
        move(40,12)
        assert report["tipBounds"],"hover did not show a tip"
    finally:
        u.SetCursorPos(saved.x,saved.y)


def modules():
    handle = w.HANDLE(int(proc._handle))
    handles = (w.HMODULE * 1024)()
    size = w.DWORD()
    assert k.K32EnumProcessModules(handle, handles, c.sizeof(handles), c.byref(size))
    names, runtime = [], []
    for h in handles[:size.value//c.sizeof(w.HMODULE)]:
        buf = c.create_unicode_buffer(1024)
        assert k.K32GetModuleFileNameExW(handle, w.HMODULE(h), buf, len(buf))
        if Path(buf.value).name.lower() in ("zionjs.dll", "lua51.dll", "wke.dll", "msvcp140.dll", "vcruntime140.dll", "vcruntime140_1.dll"):
            runtime.append(buf.value)
        if re.search("wke.dll|webview2", buf.value, re.I):
            names.append(Path(buf.value))
    assert {data / "zionjs.dll",data / "lua51.dll"} <= set(map(Path,runtime)),runtime
    report["runtime"] = runtime
    report["engines"] = list(map(str, names))
    assert names == [data / "wke.dll"], names


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--icons-only",action="store_true")
    parser.add_argument("--cache", choices=["written", "hit", "memory"])
    parser.add_argument("--no-cursor", action="store_true", help="Skip only real pointer movement over the title bar")
    parser.add_argument("--explicit", action="store_true")
    parser.add_argument("--sha", required=True)
    parser.add_argument("--home",type=Path,help="Extracted Release directory")
    args = parser.parse_args()
    if args.home:
        exe = args.home.resolve() / "ztrayit.exe"
    assert __debug__ and sha(exe) == args.sha.lower()
    data = exe.parent
    out = root / ("tmp/dist-native" if args.home else "tmp/wke-native")
    out.mkdir(exist_ok=True, parents=True)
    suffix = ""
    if args.home and data != (root/"bin").resolve():
        suffix = "dist" + os.urandom(6).hex()
    messageClass = "ZTrayItAppMessageWindow" + ("_"+suffix if suffix else "")
    if u.FindWindowW(messageClass, None):
        raise RuntimeError("Existing desktop instance is running")
    offsets = {p:p.stat().st_size for p in (data / "log").glob("*.log")}
    cmd = [str(exe)] + (["--engine=wke"] if args.explicit else [])
    report = dict(cmd=cmd, sha=sha(exe), steps=[])
    msg = None
    env = os.environ.copy()
    env.pop("ZTRAYIT_TEST_INSTANCE_SUFFIX", None)
    if suffix:
        env["ZTRAYIT_TEST_INSTANCE_SUFFIX"] = suffix
    env["ZTRAYIT_PERF_TRACE"] = "1"
    proc = subprocess.Popen(cmd, cwd=data, env=env)
    try:
        report["pid"] = proc.pid
        print(out, proc.pid, flush=True)
        msg = wait(lambda: u.FindWindowW(messageClass, None))
        assert owned(msg)
        times = [c.c_ulonglong() for _ in range(4)]
        assert k.GetProcessTimes(w.HANDLE(int(proc._handle)), *(c.byref(t) for t in times))
        report["created"] = times[0].value/10000000 - 11644473600
        wait(lambda: "ZionJS application ready" in log())
        expected = "ZionJS app.xml cache=" + (args.cache or "")
        assert expected in log(), expected
        file = "app.html"
        assert "file="+file in log(), file
        report["readyObservedMs"] = round((time.time()-report["created"])*1000, 2)
        ready = next(line[:23] for line in log().splitlines() if "ZionJS application ready" in line)
        report["readyLogMs"] = round((datetime.fromisoformat(ready).timestamp()-report["created"])*1000, 2)
        host = wait(main_hwnd)
        wait(lambda: u.IsWindowVisible(host))
        # The layered window can be visible before WKE presents its first frame.
        time.sleep(.35)
        if args.icons_only:
            capture("icon-window")
            check_icons()
            raise SystemExit(0)
        capture()
        modules()
        assert "UI engine=wke" in log() and ("Test instance suffix active" in log()) == bool(suffix)
        if suffix:
            assert "Test instance suffix active: "+suffix in log()
        controls = probe("options")
        if controls["theme"] == "winxp":
            assert all(button[1] == 14.5 for button in controls["buttons"])
        elif controls["theme"] == "win98":
            assert all(button[1]==12 for button in controls["buttons"])
        hover_checks(controls)
        report["titleHoverSkipped"] = args.no_cursor
        if not args.no_cursor:
            hover_title(controls)
        frame = w.RECT()
        assert u.GetWindowRect(host, c.byref(frame))
        assert rect() == (frame.right-frame.left, frame.bottom-frame.top)
        def hit(x, y):
            assert owned(host)
            return u.SendMessageW(host, 0x84, 0, ((x+frame.left)&65535) | (((y+frame.top)&65535)<<16))
        assert hit(50, 10) == 2 and hit(1, 100) == 10 and hit(rect()[0]-2, 100) == 11
        assert hit(rect()[0]-12, 12) == 1
        pointer(controls, controls['buttons'][1])
        wait(lambda: u.IsZoomed(host))
        controls = probe("options")
        pointer(controls, controls["buttons"][1])
        wait(lambda: not u.IsZoomed(host))
        controls = probe("options")
        initial = controls["points"][5][2]
        for value in (not initial, initial):
            click(controls, 5)
            controls = probe("options")
            assert controls["points"][5][2] == value
            assert ET.parse(data/"settings/settings.xml").find("Options").get("singleClickActivate") == str(int(value))
        for idx, tab in enumerate(["windows", "activewin", "profiles", "logs", "options"], 1):
            click(controls, idx % 5)
            controls = probe(tab)
            if tab == "logs":
                capture("logs")
            if tab in ("activewin", "logs"):
                pointer(controls, controls["editor"], True)
                menu = probe(tab)
                assert menu["menu"] and menu["editActions"] == (4 if tab == "activewin" else 2)
                capture(tab + "-editor-menu")
                send(host, 0x100, 27)
                send(host, 0x101, 27)
                assert probe(tab)["menu"] == 0
            if tab == "activewin":
                assert controls["active"]
                pointer(controls, controls["active"], True)
                assert probe(tab)["menu"] > 0
                capture("active-menu")
                click(controls, 2)
                assert probe(tab)["menu"] == 0
        original_width, original_height = rect()
        assert owned(host) and u.SetWindowPos(host, 0, 0, 0, original_width+40, original_height+24, 0x16)
        time.sleep(.2)
        assert probe("options")["width"] != controls["width"]
        assert owned(host) and u.SetWindowPos(host, 0, 0, 0, original_width, original_height, 0x16)
        wait(lambda: rect() == (original_width,original_height))
        # WM_SIZE can precede the WKE layout pass: innerWidth is restored while
        # title buttons still have coordinates from the enlarged window.
        def restored_layout():
            now = probe("options")
            if now["width"] == controls["width"] and now["buttons"] == controls["buttons"]:
                return now
        controls = wait(restored_layout, timeout=2)
        pointer(controls, controls["buttons"][0])
        wait(lambda: u.IsIconic(host))
        icon = int(wait(lambda: re.findall(r"Tray icon added: key=self uID=(\d+)", log()))[-1])
        def activate_tray(tab, event=0x202):
            send(msg, APP+10, icon, event)
            # Queue the probe after the callback so an already visible HWND
            # cannot satisfy this test before the click has been processed.
            current = probe(tab)
            def activated():
                state = (bool(u.IsWindowVisible(host)), bool(u.IsIconic(host)), u.GetForegroundWindow()==host)
                history = report.setdefault("trayStates", [])
                if not history or history[-1] != state:
                    history.append(state)
                    print("tray visible/iconic/foreground", state, flush=True)
                return state==(True, False, True)
            wait(activated)
            return current
        controls = activate_tray("options")
        pointer(controls, controls["buttons"][2])
        wait(lambda: not u.IsWindowVisible(host))
        controls = activate_tray("options")
        click(controls, 3)
        probe("profiles")
        for event in (0x202,0x203,0x202):
            activate_tray("profiles",event)
        report["selfTrayActivates"] = True
        send(msg, 0x111, 200)
        time.sleep(.2)
        probe("options")
        check_tray_labels()
        report["interaction"] = True
    finally:
        try:
            if owned(msg):
                send(msg, APP+32)
            report["exit"] = proc.wait(timeout=12)
        finally:
            report["shutdown"] = "Tray icon manager shutdown" in log() and "Web ui shutdown" in log()
            (out/"result.json").write_text(json.dumps(report, indent=2), "utf8")
            print(report.get("readyObservedMs"), report.get("exit"), report["shutdown"])
        assert report["exit"] == 0 and report["shutdown"]
        assert "WKE rejected" not in log()
