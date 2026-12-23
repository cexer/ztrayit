"""Headless smoke against the actual x64 WKE runtime. Only the native data provider is mocked."""
import ctypes as c
from ctypes import wintypes as win
import json
import subprocess
import sys
baseline = sys.argv[sys.argv.index("--compare")+1] if "--compare" in sys.argv else None
example = "--example" in sys.argv
from pathlib import Path
import time
import re
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
shots = root / "tmp" / "wke-smoke"
# Exercise WebKit editing without reading or replacing the desktop clipboard.
private_clipboard = "--edit" in sys.argv
if private_clipboard:
    if not __debug__:
        raise RuntimeError("Clipboard isolation checks require assertions")
    user = c.WinDLL("user32", use_last_error=True)
    user.CreateWindowStationW.restype = user.CreateDesktopW.restype = c.c_void_p
    station = user.CreateWindowStationW("ZuiTest%d" % time.time_ns(), 1, 0x37f, None)
    assert station and user.SetProcessWindowStation(c.c_void_p(station))
    desktop = user.CreateDesktopW("Default", None, None, 0, 0x1ff, None)
    assert desktop and user.SetThreadDesktop(c.c_void_p(desktop))
    assert user.OpenClipboard(None)
    assert not user.CountClipboardFormats()
    user.CloseClipboard()
dll = root / "bin/wke.dll"
w = c.CDLL(str(dll))
P, S, V, I = c.c_void_p, c.c_char_p, c.c_longlong, c.c_int
Callback = c.CFUNCTYPE(V, P)
for name, result, args in [
    ("wkeInitialize", None, []), ("wkeCreateWebView", P, []), ("wkeDestroyWebView", None, [P]),
    ("wkeLoadHTML", None, [P, S]), ("wkeResize", None, [P, I, I]),
    ("wkeFireKeyDownEvent", c.c_bool, [P, I, I, c.c_bool]), ("wkeFireKeyUpEvent", c.c_bool, [P, I, I, c.c_bool]),
    ("wkeSetFocus", None, [P]), ("wkeKillFocus", None, [P]), ("wkeEditorPaste", None, [P]),
    ("wkeFireMouseEvent", c.c_bool, [P, I, I, I, I]),
    ("wkeFireContextMenuEvent", c.c_bool, [P, I, I, I]),
    ("wkePaint2", None, [P, P, I]), ("wkeFinalize", None, []),
    ("wkeRunJS", V, [P, S]), ("wkeGlobalExec", P, [P]), ("wkeJSParam", V, [P, I]),
    ("wkeJSIsNumber", c.c_bool, [P,V]), ("wkeJSToDouble", c.c_double, [P,V]),
    ("wkeJSString", V, [P, S]), ("wkeJSToTempString", S, [P, V]), ("wkeJSBindFunction", None, [S, Callback, I])
]:
    fn = getattr(w, name)
    fn.restype, fn.argtypes = result, args


def strings(lang):
    return {n.get("key"): n.text for n in ET.parse(root / ("src/lang/" + lang + ".xml")).iter("S")}


calls = []
profiles = [{"name": "Sample", "appName": "EDITOR.EXE", "enabled": True, "showInTray": True}]
windows = [{"appName": "EDITOR.EXE", "title": "<Panel>", "className": "Demo", "hwnd": 42,
            "profileName": "Sample", "managed": True, "x": 1, "y": 2, "w": 600, "h": 450}]
responses = {
    "getBootstrap": {"strings": strings("zh_CN"), "version": "WKE preview", "language": "zh_CN",
                     "themes": ["modern","win98","winxp","sample-dark"],
                     "options": {"uiTheme": "win98", "selfTrayIcon": True, "groupIcons": True},
                     "languages": [{"name": "zh_CN", "displayName": "简体中文"}, {"name": "en_US"}],
                     "scanIntervalMs": 3000, "logLevels": ["INFO", "DEBUG"], "logLevel": "INFO"},
    "getManagedWindows": {"windows": windows}, "getActiveWindows": {"windows": windows},
    "getProfiles": {"profiles": profiles}, "getShellIcons": {"icons": [{"iconKey": "demo", "tooltip": "Preview"}]},
    "getLogs": {"lines": ["[INFO] WKE ready\n", "[DEBUG] One embedded view\r\n", "first\nsecond\n\n", "last "], "minLevel": "INFO"}
}


@Callback
def bridge(es):
    name = w.wkeJSToTempString(es,w.wkeJSParam(es,0)).decode()
    raw = w.wkeJSToTempString(es,w.wkeJSParam(es,1)).decode()
    if name=="window.readTheme":
        assert raw in responses["getBootstrap"]["themes"]
        if raw == "sample-dark": raw = "modern"
        return w.wkeJSString(es,theme_css(raw))
    request = {"name":name,"args":json.loads(raw)}
    if request["name"] == "saveProfile":
        profiles[0] = request["args"]["profile"]
    calls.append(request)
    return w.wkeJSString(es, json.dumps(responses.get(request["name"], {"ok": True})).encode())


def pump(seconds):
    end = time.monotonic() + seconds
    msg = win.MSG()
    while time.monotonic() < end:
        while c.windll.user32.PeekMessageW(c.byref(msg), 0, 0, 0, 1):
            c.windll.user32.TranslateMessage(c.byref(msg))
            c.windll.user32.DispatchMessageW(c.byref(msg))
        time.sleep(0.005)


def js(expr):
    result = w.wkeRunJS(view, expr.encode())
    # Avoid the old WKE string table's prefix comparison for numeric results.
    if w.wkeJSIsNumber(w.wkeGlobalExec(view),result):
        n = w.wkeJSToDouble(w.wkeGlobalExec(view), result)
        return str(int(n)) if n.is_integer() else str(n)
    return w.wkeJSToTempString(w.wkeGlobalExec(view), result).decode()


def choose_theme(name):
    js("var picker=document.getElementById('theme');picker.value="+json.dumps(name)+";picker.onchange()")
    pump(.08)
    assert js("document.body.className") == name
    assert js("document.getElementById('theme').value") == name


def surface(width=880,height=660):
    from PIL import Image
    buf = c.create_string_buffer(width*height*4)
    w.wkePaint2(view,buf,width*4)
    return Image.frombytes("RGB",(width,height),buf.raw,"raw","BGRX")


def check_frame(im, margin):
    # Sample the blue strip away from text, icon and window controls.
    for x in (margin+250,margin+600):
        blue = [y for y in range(36) if im.getpixel((x,y+margin))[2]-im.getpixel((x,y+margin))[0]>50]
        assert blue == list(range(3,21)), (x,blue)
    title = json.loads(js("""JSON.stringify(['titlebar','minimize','maximize','close','tab-options'].map(function(id) {
        var rect = document.getElementById(id).getBoundingClientRect();
        return [rect.top,rect.height];
    }))"""))
    assert title == [[margin+3,18]] + [[margin+5,14]]*3 + [[margin+29,27]], title

    # Walk from the desktop inward, away from the bevel's mitered corners.
    for axis in (0,1):
        for end, layers in ((False,[173,255,192]),(True,[0,128,192])):
            for along in (32,130,430):
                for i,gray in enumerate(([255]*margin)+layers):
                    pixel = [margin+along,margin+along]
                    pixel[axis] = im.size[axis]-1-i if end else i
                    actual = im.getpixel(tuple(pixel))
                    assert actual == (gray,)*3, (pixel,actual,gray)

    # Display Properties uses two continuous shadow strips on the shared tab host.
    right,bottom,inner_right,inner_bottom,left,inner_left=json.loads(js("""(function(){
        var frame=document.getElementById('main-panel').getBoundingClientRect();
        var page=document.getElementById('page').getBoundingClientRect();
        return JSON.stringify([frame.right,frame.bottom,page.right,page.bottom,frame.left,page.left]);
    })()"""))
    assert (inner_left-left,right-inner_right,bottom-inner_bottom)==(8,8,8)
    assert right==im.width-margin-11
    for offset in range(1,32):
        for depth in (1,2,3):
            gray = (0,128,192)[min(offset,depth)-1]
            color = (gray,)*3
            assert im.getpixel((right-depth,bottom-offset))==color
            assert im.getpixel((right-offset,bottom-depth))==color


def white_desktop():
    # Render the surround in the engine so clipping and body background propagation are tested.
    w.wkeResize(view,928,708)
    js("document.documentElement.style.cssText='background:white;padding:24px';ZUI.layout()")
    pump(.15)
    image = surface(928,708)
    check_frame(image,24)
    image.save(shots / "frame-white.png")
    js("document.documentElement.style.cssText=''")
    w.wkeResize(view,880,660)
    pump(.15)


def check_alignment(name):
    # Compare the actual ink, not just the line box, with each checkbox and peer.
    selector = {"options":"#checks", "activewin":"#finder-tools",
                "logs":"#log-tools","profiles":"#profile-form"}[name]
    groups = json.loads(js("""JSON.stringify([].map.call(document.querySelectorAll('%s .zui-checkbox'),function(n){
        function rect(e){var r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height]}
        var peers=n.parentNode.querySelectorAll('button,input[type=text]');
        return [rect(n.firstElementChild),rect(n.lastElementChild),[].map.call(peers,rect)]
    }))""" % selector))
    assert len(groups) == {"profiles":25,"options":15}.get(name,1)
    im = surface()
    errors = []
    for check, text, peers in groups:
        cx,cy,cw,ch = check
        center = cy+ch/2
        left, top, width, height = text
        ink = [y for y in range(top,top+height)
               if any(max(im.getpixel((x,y))) < 100 for x in range(left,left+width))]
        assert ink, (name, check,text)
        errors.append(abs((ink[0]+ink[-1]+1)/2-center))
        for _,y,_,h in peers:
            assert abs(y+h/2-center)<=0.5, (name, check,peers)
    print(name,"max ink offset",max(errors))
    assert max(errors)<=1, (name, errors)
    if name=="options":
        check_frame(im,0)
        assert js("getComputedStyle(document.querySelector('fieldset')).borderTopLeftRadius") == "7px"


def tile_metrics(selector):
    groups = json.loads(js("""JSON.stringify([].map.call(document.querySelectorAll('%s .zui-tilelayout'),function(host){
        var origin=host.getBoundingClientRect(), children=host.children, first=children[0].getBoundingClientRect();
        return [host.clientWidth,[].map.call(children,function(n){
          var b=n.getBoundingClientRect();return [b.left-origin.left,b.top-first.top,b.width,b.height]})]
    }))""" % selector))
    assert groups
    results=[]
    for width,items in groups:
        columns=max(1,(width+8)//148)
        first=[v for v in items if v[1]==0]
        assert len(first)==min(columns,len(items)),(width,items)
        for a,b in zip(first,first[1:]):
            assert b[0]-(a[0]+a[2])==8,(width,first)
        if columns<len(items):
            assert items[columns][1]-items[0][3]==6,(width,items)
        assert max(v[0]+v[2] for v in items)<=width
        results.append((width,columns))
    return results


def check_reflow():
    for width,expected in [(880,3),(980,4),(1160,5),(980,4),(880,3)]:
        w.wkeResize(view,width,660)
        pump(.12)
        sizes=tile_metrics("#profile-form")
        print("profile resize",width,sizes)
        assert len(sizes)==3 and all(n==expected for _,n in sizes),sizes
        if width==980:
            surface(width).save(shots/"profiles-four.png")


def check_message_overflow():
    choose_theme("modern")
    for text in (strings("zh_CN")["message.confirm-delete"] + " Sample",
                 "First line\nSecond line", "Long message " * 100, "OK"):
        js("$('#overlay').messagebox.show(" + json.dumps(text) + ")")
        size = json.loads(js("""JSON.stringify((function () {
            var node = $('#overlay .zui-messagebox-text')[0];
            node.scrollTop = node.scrollHeight;
            return [node.clientWidth, node.offsetWidth, node.clientHeight, node.scrollHeight, node.scrollTop];
        })())"""))
        width, outer, height, content, top = size
        if len(text) > 100:
            assert 0 < height < content and top > 0, size
        else:
            assert width == outer and 0 < height == content and top == 0, size
        js("$('#cancel')[0].click()")
    choose_theme("win98")
    print("Modern message box overflow passed")


def check_window_focus():
    # Only the offscreen WebView receives focus. No system input or HWND activation.
    js("$('#tab-options')[0].click()")
    for name in ("win98", "winxp", "modern"):
        choose_theme(name)
        w.wkeSetFocus(view)
        for key in ("language", "theme"):
            assert js("$('#%s')[0].focus();document.activeElement.id" % key) == key
        pump(.04)
        assert js("$('html').is('[inactive]')") == "false"
        box = js("JSON.stringify($('#titlebar')[0].getBoundingClientRect().bottom)")
        height = int(float(box))
        def title():
            return surface().crop((0, 0, 880, height))
        active = title()
        w.wkeKillFocus(view)
        pump(.04)
        assert js("$('html').is('[inactive]')") == "true"
        inactive = title()
        assert active.getpixel((400, 10)) != inactive.getpixel((400, 10)), name
        w.wkeSetFocus(view)
        pump(.04)
        assert js("$('html').is('[inactive]')") == "false"
        assert title().tobytes() == active.tobytes(), name
        active.save(shots / (name + "-focused.png"))
        inactive.save(shots / (name + "-inactive.png"))
    choose_theme("win98")
    print("WKE window focus and inactive title colors passed")


def check_title_buttons(classic):
    theme = "classic" if classic else "modern"
    start = len(calls)
    for state in ("minimize", "maximize", "restore", "close"):
        key = "maximize" if state == "restore" else state
        responses["getWindowState"] = {"maximized": state == "restore"}
        js("var ev=document.createEvent('Event');ev.initEvent('resize',false,false);window.dispatchEvent(ev)")
        def rect():
            return json.loads(js("JSON.stringify((function(){var r=document.getElementById('" + key +
                                 "').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})())"))
        x,y,width,height = rect()
        def sample(msg, flags, inside=True):
            w.wkeFireMouseEvent(view,msg,x+width//2 if inside else 20,y+height//2,flags)
            pump(.025)
            assert rect() == [x,y,width,height], (theme,state,rect())
            return surface().crop((x,y,x+width,y+height))
        idle = sample(0x200,0,False)
        hover = sample(0x200,0)
        if state=="close":
            surface().save(shots / (theme+"-close-hover.png"))
        pressed = sample(0x201,1)
        sample(0x200,1,False)
        sample(0x202,0,False)
        sample(0x200,0)
        left = sample(0x2a3,0,False)
        colors = [im.getpixel((3,3)) for im in (idle,hover,pressed,left)]
        print(theme,state,colors)
        assert idle.tobytes() == left.tobytes(), (theme,state,"stuck hover")
        assert hover.tobytes() != idle.tobytes() and pressed.tobytes() != hover.tobytes(), (theme,state)
        assert colors[1] == ((223,223,223) if classic else (74,85,104)), (theme,state,colors)
        if classic:
            assert hover.getpixel((0,0)) == (255,255,255)
            assert pressed.getpixel((0,0)) == (0,0,0)
    assert not any(call["name"] in ("window.minimize","window.toggleMaximize","window.close") for call in calls[start:])


def check_tip(selector, expected, name):
    coords = js("""(function(n){var b=n.getBoundingClientRect();
        return JSON.stringify([b.left+7,b.top+b.height/2]);})(document.querySelector(%s))"""%json.dumps(selector))
    x,y = map(int,json.loads(coords))
    assert 0<x<880 and 0<y<660
    w.wkeFireMouseEvent(view,0x200,x,y,0)
    pump(.10)
    assert js("document.querySelector('.zui-tooltip').offsetWidth")=="0"
    before=surface()
    pump(.47)
    content, left,top,right,bottom=json.loads(js("""(function(n){
        var r=n.getBoundingClientRect();return JSON.stringify([n.textContent,r.left,r.top,r.right,r.bottom])
    })(document.querySelector('.zui-tooltip'))"""))
    assert content==expected and 0<=left<right<=880 and 0<=top<bottom<=660, (selector,content,expected,left,top,right,bottom,js("window.__zionjsError"))
    assert not (left<=x<right and top<=y<bottom)
    after=surface()
    from PIL import ImageChops
    assert ImageChops.difference(before,after).crop((left,top,right,bottom)).getbbox()
    assert after.getpixel((left,top))==(0,0,0) if js("document.body.className")=="win98" else True
    after.save(shots/("tip-"+name+".png"))
    w.wkeFireMouseEvent(view,0x2a3,0,0,0)
    pump(.05)
    assert js("document.querySelector('.zui-tooltip').offsetWidth")=="0",name


def check_hover():
    # Interleave two moves before one paint, like the native message pump.
    from PIL import Image, ImageChops
    buf = c.create_string_buffer(880 * 660 * 4)
    def paint():
        w.wkePaint2(view, buf, 880 * 4)
        return Image.frombytes("RGB",(880,660),buf.raw,"raw","BGRX")
    def move(x,y):
        w.wkeFireMouseEvent(view,0x200,int(x),int(y),0)
    rects = json.loads(js("""JSON.stringify([].map.call(document.querySelectorAll('#checks .zui-checkbox'),function(n){
        var r=n.getBoundingClientRect();return [r.left,r.top,r.width,r.height];}))"""))
    assert len(rects) == 15
    w.wkeSetFocus(view)
    move(4,12)
    pump(.03)
    before = paint()
    for idx in (0,3,6,7,11,14,13,1):
        for j in (idx,(idx+1)%len(rects)):
            x,y,width,height = rects[j]
            move(x+5,y+height/2)
        during = paint()
        # The glyph may change on hover. Text and background must not.
        for x,y,width,height in rects:
            box = (int(x+18),int(y),int(x+width),int(y+height))
            assert ImageChops.difference(before.crop(box),during.crop(box)).getbbox() is None, (idx,box)
    move(4,12)
    pump(.03)
    diff = ImageChops.difference(before,paint()).getbbox()
    assert diff is None, ("residue after pointer left",diff)


def check_slider():
    from PIL import Image
    output = shots
    coords = js("""(function(){
        window.range=document.getElementById('profile-transparency');
        range.value=4; range.oninput(); range.scrollIntoView(false);
        var b=range.getBoundingClientRect();return JSON.stringify([b.left,b.top,b.width,b.height]);
    })()""")
    x, y, width, height = map(int,json.loads(coords))
    assert height == 18 and width > 160 and 3 < y < 660-height, coords
    pixels = c.create_string_buffer(880*660*4)
    def center(value):
        return x + 5 + round(value*(width-10)/9)
    def verify(name,value,pressed=False):
        pump(.05)
        w.wkePaint2(view,pixels,880*4)
        im=Image.frombytes("RGB",(880,660),pixels.raw,"raw","BGRX")
        im.save(output/("slider-"+name+".png"))
        def gray(px,py):
            r,g,b=im.getpixel((px,py))
            assert r==g==b, (name,px,py,r,g,b)
            return r
        assert js("range.value") == js("document.getElementById('profile-transparency-val').textContent") == str(value), (name,js("range.value"),js("document.getElementById('profile-transparency-val').textContent"),js("document.activeElement.id"))
        assert [gray(x+42,y+i) for i in range(7,11)] == [128,0,223,255], name
        assert all(gray(px,py)==192 for px in range(x+2,x+width-2) for py in range(y-2,y)), name
        thumb=center(value)
        assert [gray(thumb,y+i) for i in (1,2,8,15,16)] == [255,223,169 if pressed else 192,128,0], name
    verify("idle",4)
    for name,msg,flags,value in [("hover",0x200,0,4),("down",0x201,1,4),("drag",0x200,1,7),("up",0x202,0,7)]:
        w.wkeFireMouseEvent(view,msg,center(value),y+9,flags)
        verify(name,value,flags==1)
    assert js("document.activeElement === range") == "true"
    w.wkeFireKeyDownEvent(view,0x25,0,False)
    w.wkeFireKeyUpEvent(view,0x25,0,False)
    verify("keyboard",6)
    js("range.blur()")


def shot(name):
    from PIL import Image
    buf = c.create_string_buffer(880 * 660 * 4)
    w.wkePaint2(view, buf, 880 * 4)
    assert js("document.getElementById('page').scrollWidth<=document.getElementById('page').clientWidth") == "true", name
    if name in ("options","english","modern"):
        assert js("Math.abs(document.getElementById('checks').lastElementChild.getBoundingClientRect().bottom-document.getElementById('runtime').getBoundingClientRect().bottom)<=1") == "true", name
        assert js("document.getElementById('help').offsetHeight > 90") == "true", name
        assert js("Math.abs(document.getElementById('about').getBoundingClientRect().bottom-document.getElementById('page').getBoundingClientRect().bottom)<=1") == "true", name
    if name == "profiles":
        assert js("document.getElementById('editor').scrollWidth <= document.getElementById('editor').clientWidth") == "true"
        assert js("document.getElementById('browse').getBoundingClientRect().right <= document.getElementById('editor').getBoundingClientRect().right") == "true"
        assert js("document.querySelector('label[for=profile-name]').control.id") == "profile-name"
        assert js("document.getElementById('footer').getBoundingClientRect().bottom<=document.getElementById('page').getBoundingClientRect().bottom") == "true"
    path = shots
    path.mkdir(exist_ok=True, parents=True)
    Image.frombytes("RGB", (880, 660), buf.raw, "raw", "BGRX").save(path / (name + ".png"))


def mouse(selector, right=False):
    target = "document.querySelector(" + json.dumps(selector) + ")"
    xy = json.loads(js("JSON.stringify((function(){var r=" + target +
                       ".getBoundingClientRect();return [r.left+7,r.top+7]})())"))
    x, y = map(int, xy)
    assert 0 < x < 880 and 0 < y < 660
    for msg, flags in [(0x200, 0), (0x204, 2), (0x205, 0)] if right else [(0x200, 0), (0x201, 1), (0x202, 0)]:
        w.wkeFireMouseEvent(view, msg, x, y, flags)
    if right:
        w.wkeFireContextMenuEvent(view, x, y, 0)
    pump(.03)


def check_dimensions():
    # Exercise the same declarations under both axes, then resize.
    result = js("""JSON.stringify((function(){
        var host=document.createElement("div"), child=document.createElement("div"), rows=[];
        host.setAttribute("layout-root","");
        host.style.cssText="position:absolute;left:-2000px;width:500px;height:200px;border:none;padding:0";
        child.setAttribute("width","32%");
        child.setAttribute("height","32");
        host.appendChild(child);
        document.body.insertBefore(host,document.body.firstChild);
        try {
            ["horizontal","vertical","horizontal"].forEach(function(axis,i){
                if(i===2) host.style.width="800px";
                host.setAttribute("axis",axis);
                ZUI.layout();
                rows.push([child.offsetWidth,child.offsetHeight,child.getAttribute("width"),child.getAttribute("height")]);
            });
        } finally { document.body.removeChild(host); }
        return rows;
    })())""")
    assert json.loads(result)==[[160,200,"32%","32"],[500,32,"32%","32"],[256,200,"32%","32"]],result


def check_row_cursor(selector):
    target = json.dumps(selector)
    x,y = json.loads(js("JSON.stringify((function(e){var b=e.getBoundingClientRect();return [b.left+5,b.top+b.height/2]})(document.querySelector("+target+")))"))
    user = c.windll.user32
    user.GetCursor.restype = user.LoadCursorW.restype = c.c_void_p
    arrow = user.LoadCursorW(None,32512)
    assert arrow
    w.wkeFireMouseEvent(view,0x200,int(x),int(y),0)
    pump(.04)
    actual = user.GetCursor()
    style = js("getComputedStyle(document.querySelector("+target+")).cursor")
    print("Cursor",selector,style,actual,arrow,flush=True)
    assert actual == arrow and style == "default", (selector,style,actual,arrow)


def check_drag():
    w.wkeResize(view,880,660)
    pump(.1)
    def widths(key):
        return json.loads(js("JSON.stringify([].map.call(document.querySelectorAll('#"+key+" th'),function(n){return n.offsetWidth}))"))
    def saves():
        return [c["args"] for c in calls if c["name"] == "setUiPrefs"]
    def drag(key,index,dx,mode="left"):
        q = "document.querySelectorAll('#%s th')[%d].getBoundingClientRect()" % (key,index)
        right,y = json.loads(js("JSON.stringify((function(b){return [b.right,b.top+8]})("+q+"))"))
        start = right-2
        left = mode != "right"
        for msg,flags,x in ((0x200,0,start),(0x201 if left else 0x204,1 if left else 2,start),
                             (0x200,1 if left else 2,start+dx)):
            w.wkeFireMouseEvent(view,msg,x,y,flags)
        pump(.04)
        if mode == "cancel":
            w.wkeFireKeyDownEvent(view,27,0,False)
            w.wkeFireKeyUpEvent(view,27,0,False)
        w.wkeFireMouseEvent(view,0x202 if left else 0x205,start+dx,y,0)
        pump(.04)

    expected={}
    for page,owner,pref in [("windows","managed","winColWidths"),("windows","icons","shellColWidths"),
                            ("activewin","active","awColWidths")]:
        js("document.getElementById('tab-%s').click()"%page)
        pump(.06)
        initial=widths(owner)
        if owner=="managed":
            # No stored preferences. One fixed column and one relative column.
            js("""var grid=document.getElementById('managed'), tracks=grid.querySelectorAll('col');
            tracks[0].setAttribute('column-width','32'); tracks[1].setAttribute('column-width','32%'); grid._zuiFit()""")
            for width in (880,980,880):
                w.wkeResize(view,width,660)
                pump(.08)
                measured=widths(owner)
                assert measured[0]==32 and abs(measured[1]-int(js('grid.clientWidth'))*.32)<=1,measured
                assert js("tracks[1].getAttribute('column-width')")=="32%"
            js("""tracks[0].setAttribute('column-width','32%'); tracks[1].setAttribute('column-width','16%'); grid._zuiFit()""")
            assert widths(owner)==initial
        count=len(saves())
        for mode in ("right","cancel"):
            drag(owner,0,28,mode)
            assert saves()[count:]==[] and widths(owner)==initial,mode
        drag(owner,0,16)
        changed=widths(owner)
        print("Resize",owner,initial,changed)
        assert len(saves())==count+1
        assert changed[0]==initial[0]+16 and changed[-1]==initial[-1]-16
        assert changed[1:-1]==initial[1:-1]
        expected[pref]=",".join(map(str,changed))
        assert all(saves()[-1][k]==v for k,v in expected.items()),saves()[-1]
        assert saves()[-1]["splitWidth"]==340
        js("document.getElementById('tab-options').click();document.getElementById('tab-%s').click()"%page)
        pump(.06)
        assert widths(owner)==changed,(changed,widths(owner))
        w.wkeResize(view,980,660)
        pump(.1)
        expanded=widths(owner)
        assert expanded[:-1]==changed[:-1] and expanded[-1]==changed[-1]+100,expanded
        w.wkeResize(view,880,660)
        pump(.1)
        assert widths(owner)==changed and len(saves())==count+1
    drag("active",0,80)
    assert widths("active")[-1]==60
    assert js("document.getElementById('active').scrollWidth>document.getElementById('active').clientWidth")=="true"
    assert len(saves())==count+2
    # Width changes are persisted through the bridge, not merely on the DOM.
    assert saves()[-1]["awColWidths"] == ",".join(map(str,widths("active")))
    assert js("JSON.stringify(__subErrors)")=="[]"


def check_last_edge(im, left, top, width, height, scrollbar=0):
    end=left+width
    for x in (end+scrollbar,end+scrollbar+1):
        assert all(im.getpixel((x,y))==(255,255,255) for y in range(top,top+height)), (x,top,height)
    # Last column bevel immediately precedes the scrollport edge or the arrow.
    assert im.getpixel((end-1,top+5))==(128,128,128)
    if scrollbar:
        assert im.getpixel((end,top+5))==(255,255,255)
        assert im.getpixel((end+1,top+5))==(223,223,223)


def check_headers(count):
    im=surface()
    headers=json.loads(js("""JSON.stringify([].map.call(document.querySelectorAll('#page > :not([hidden]) .zui-gridbox th'),function(t){
        var b=t.getBoundingClientRect();return [b.left,b.top,b.width,b.height]}))"""))
    assert len(headers)==count
    grids=json.loads(js("""JSON.stringify([].map.call(document.querySelectorAll('#page > :not([hidden]) .zui-gridbox'),function(g){
        var r=g.getBoundingClientRect();
        return [r.left+g.clientLeft,r.top+g.clientTop,g.clientWidth,g.clientHeight]}))"""))
    for rect in grids:
        check_last_edge(im,*rect)
    for left,top,width,h in headers:
        assert h==24,headers
        assert im.getpixel((left+2,top))==(255,255,255)
        assert im.getpixel((left+2,top+h-1))==(128,128,128)
        assert im.getpixel((left+2,top+h-2))==(192,192,192)


def check_scrollbars():
    def click(x,y):
        for msg,flags in [(0x200,0),(0x201,1),(0x202,0)]:
            w.wkeFireMouseEvent(view,msg,x,y,flags)
        pump(.08)

    def arrow(im,x,y,dx,dy):
        # A four-step triangle, sampled in the direction of its base.
        counts = []
        for i in range(-2,2):
            counts.append(sum(im.getpixel((x+i*dx+j*dy,y+i*dy+j*dx)) == (0,0,0) for j in range(-4,5)))
        return counts

    windows.extend(dict(windows[0],hwnd=100+i,title="Window "+str(i+1),managed=False) for i in range(50))
    try:
        js("document.getElementById('refresh-active').click();window.grid=document.getElementById('active')")
        pump(.08)
        x,y,width,height,line=json.loads(js("""JSON.stringify([grid.getBoundingClientRect().left+grid.clientLeft,
            grid.getBoundingClientRect().top+grid.clientTop,grid.clientWidth,grid.clientHeight,
            grid.querySelector('tbody tr').getBoundingClientRect().bottom-1])"""))
        im=surface()
        im.save(shots/"grid-scroll.png")
        check_last_edge(im,x,y,width,height,16)
        def check_edges(image, scrolled=False):
            for edge in (x-2,x-1):
                assert len({image.getpixel((edge,j)) for j in range(y,y+height)}) == 1,edge
            if scrolled: return
            assert image.getpixel((x,line))==(230,230,230)
            assert image.getpixel((x-1,line))!=(230,230,230)
        check_edges(im)
        for k in (1,6,9,15):
            w.wkeFireMouseEvent(view,0x200,x+22,line+21*k-9,0)
            pump(.025)
            check_edges(surface())
            check_last_edge(surface(),x,y,width,height,16)

        assert im.getpixel((x+18,line))==(230,230,230)
        assert im.getpixel((x+18,line+1))!=(230,230,230)
        cx=x+width+8
        assert arrow(im,cx,y+8,0,1)==[1,3,5,7]
        assert arrow(im,cx,y+height-8,0,1)==[7,5,3,1]
        for j in range(8):
            for i in range(8):
                expected=im.getpixel((cx,y+height-48))[0]
                assert expected in (192,255)
                if (i+j)%2: expected=447-expected
                assert im.getpixel((cx+i-4,y+height-48+j))==(expected,)*3
        click(cx,y+height-8)
        assert int(js("grid.scrollTop"))>0
        check_edges(surface(),True)
        scrolled = surface()
        assert all(scrolled.getpixel((edge,y+50))==(255,255,255) for edge in (x+width+16,x+width+17))
        click(cx,y+8)
        assert js("grid.scrollTop")=="0"
        js("grid.querySelector('table').style.width='1400px'")
        pump(.08)
        assert int(js("grid.scrollWidth")) > width
        cy=y+int(js("grid.clientHeight"))+8
        im=surface()
        assert arrow(im,x+8,cy,1,0)==[1,3,5,7]
        assert arrow(im,x+width-8,cy,1,0)==[7,5,3,1]
        click(x+width-8,cy)
        assert int(js("grid.scrollLeft"))>0
        check_edges(surface(),True)
        click(x+8,cy)
        assert js("grid.scrollLeft")=="0"
    finally:
        js("grid.querySelector('table').style.width=''")
        del windows[1:]
        js("document.getElementById('refresh-active').click()")


def check_menu_bindings():
    # The same menu template must be re-evaluated for every row and every opening.
    original = responses["getManagedWindows"]
    try:
        records = [dict(windows[0], hidden=False, showInTray=True),
                   dict(windows[0], hwnd=43, hidden=True, profileName="", showInTray=False)]
        responses["getManagedWindows"] = {"windows":records}
        js("zapp.refreshWindows()")
        for index in (1, 2, 1):
            mouse("#managed tbody tr:nth-child(%d) td" % index, True)
            actions = json.loads(js("""JSON.stringify($("#menu button").map(function(){
                return this.getAttribute("invoke");
            }).get())"""))
            assert ("openProfile" in actions) == (index == 1),actions
            assert ("hide" in actions) == (index == 1),actions
            assert ("toggleShowTray" in actions) == (index == 1),actions
            assert int(js("$('#menu [invoke=toggleShowTray] i:not([hidden])').length")) == int(index==1)
            js("$menubox('#menu').close()")
    finally:
        responses["getManagedWindows"] = original
        js("zapp.refreshWindows()")
    print("Menu conditions, check mark and A/B/A record switching passed")


def row_menu(selector, name, item_count):
    mouse(selector, True)
    assert js("document.getElementById('menu').offsetWidth > 0") == "true"
    count = int(js("document.querySelectorAll('#menu button').length"))
    assert count == item_count, (name,count,item_count)
    assert int(js("document.querySelectorAll('#menu hr').length")) == int(name in ("windows", "activewin"))
    shot(name + "-menu")
    mouse("#menu button")
    assert js("document.getElementById('menu').offsetWidth") == "0"


def compare_layouts():
    """Repeat the same five-page flow for each language, theme and viewport."""
    from PIL import Image, ImageChops
    results = []
    target = shots / "matrix"
    target.mkdir(exist_ok=True, parents=True)
    for lang in ("zh_CN","en_US"):
        js("__zionjsEvent('onLangChanged',JSON.stringify("+json.dumps({"language":lang,"strings":strings(lang)})+"))")
        for theme in ("classic","modern","winxp"):
            js("document.getElementById('tab-options').click()")
            choose_theme("win98" if theme=="classic" else theme)
            for page in ("options","windows","activewin","profiles","logs"):
                js("document.getElementById('tab-%s').click()"%page)
                if page=="profiles":
                    js("document.querySelector('#profile-list button').click()")
                if page=="activewin":
                    js("var f=document.getElementById('filter');f.value='';f.oninput()")
                w.wkeFireMouseEvent(view,0x2a3,0,0,0)
                pump(.09)
                js("window.trackedModel=document.querySelector('#page > :not([hidden]) [vfl]')._zuiConstraints.view")
                for width,height in ((880,660),(1160,800)):
                    w.wkeResize(view,width,height)
                    pump(.09)
                    assert js("trackedModel===document.querySelector('#page > :not([hidden]) [vfl]')._zuiConstraints.view")=="true"
                    assert js("zapp.activeTab()")==page
                    assert js("typeof __zionjsError")=="undefined"
                    assert js("JSON.stringify(__subErrors)")=="[]"
                    key="%s-%s-%s-%s.png"%(theme,lang,page,width)
                    gaps = json.loads(js("""JSON.stringify((function(){
                        var panel=document.getElementById('main-panel').getBoundingClientRect();
                        var content=document.getElementById('page').getBoundingClientRect();
                        return [content.top-panel.top,panel.right-content.right,
                                panel.bottom-content.bottom,content.left-panel.left];
                    })())"""))
                    # XP and modern themes have a CSS border. Win98 paints an inset bevel.
                    assert js("""(function(){
                        var shell=$(".zui-window"), frame=shell.children(".zui-vlayout");
                        var body=frame.children(".zui-window-content");
                        var title=frame.children(".zui-titlebar");
                        return shell.length===1 && !shell.is("[axis]") && frame.length===1 &&
                            frame.attr("axis")==="vertical" && body.length===1 && body.is(".zui-panel") &&
                            !body.is("[axis],.zui-frame") && body.children(".zui-vlayout").length===1 &&
                            title.length===1 && title[0].getBoundingClientRect().bottom===body[0].getBoundingClientRect().top &&
                            body[0].getBoundingClientRect().bottom===shell[0].getBoundingClientRect().bottom &&
                            $("#main-panel").is(".zui-panel.zui-frame");
                    })()""")=="true",key
                    border = int(js("parseInt(getComputedStyle(document.getElementById('main-panel'),null).borderLeftWidth,10)"))
                    assert border == (0 if theme=="classic" else 1), (key,border)
                    assert gaps == [8+border]*4, (key,gaps)
                    if page=="profiles":
                        assert js("document.getElementById('profile-list').getBoundingClientRect().top===document.getElementById('page').getBoundingClientRect().top")=="true"
                    if page in ("activewin","profiles"):
                        gaps = json.loads(js("""JSON.stringify((function(){
                            var panel=document.getElementById('main-panel').getBoundingClientRect();
                            var items=document.querySelectorAll('#active,#profile-list,#footer,#footer button');
                            return [].filter.call(items,function(item){ return item.offsetWidth; }).map(function(item){return panel.bottom-item.getBoundingClientRect().bottom;});
                        })())"""))
                        assert len(gaps)==(6 if page=="profiles" else 1) and set(gaps)=={8+border}, (key,gaps)
                    im=surface(width,height)
                    if page=="activewin":
                        assert js('$("#active [tone=success]").css("background-color")')=="rgb(238, 248, 238)", key
                    if theme=="modern":
                        left,right,top,bottom = json.loads(js("""JSON.stringify((function(){
                            var tab=$("#tabs .selected")[0].getBoundingClientRect();
                            var pane=$("#main-panel")[0].getBoundingClientRect();
                            return [tab.left,tab.right,pane.top,tab.bottom];
                        })())"""))
                        assert bottom==top+1, (key,top,bottom)
                        # The selected tab covers the panel rule, not the adjacent tabs.
                        assert all(im.getpixel((x,y))==(255,255,255)
                                   for x in range(left+2,right-2) for y in (top-1,top,top+1)),key
                        assert im.getpixel((width-25,top))==(187,203,214),key
                    if page=="profiles":
                        assert js("""(function(){
                            var row=$("#profile-list .zui-listitem").first();
                            var edit=row.find("[invoke=edit]")[0].getBoundingClientRect();
                            var del=row.find("[invoke=delete]")[0].getBoundingClientRect();
                            return edit.width>0 && edit.right<=del.left && del.width===29 &&
                                del.right<=row[0].getBoundingClientRect().right;
                        })()""")=="true",key
                        x,y = json.loads(js("""JSON.stringify((function(){
                            var r=$("#profile-list [invoke=delete]")[0].getBoundingClientRect();
                            return [Math.round((r.left+r.right)/2),Math.round((r.top+r.bottom)/2)];
                        })())"""))
                        w.wkeFireMouseEvent(view,0x200,x,y,0)
                        assert js("$('#profile-list [invoke=delete]').first().css('color')")=="rgb(160, 0, 0)",key
                        w.wkeFireMouseEvent(view,0x2a3,0,0,0)
                        # A white cross on a selected row's white button is invisible.
                        assert min(sum(im.getpixel((i,j))) for i in range(x-5,x+5)
                                   for j in range(y-5,y+5)) < 430,key
                    im.save(target/key)
                    entry={"image":key}
                    if baseline:
                        with Image.open(Path(baseline)/key) as old:
                            diff=ImageChops.difference(old,im)
                            entry["bbox"]=diff.getbbox()
                            if entry["bbox"]: print("Different",key,entry["bbox"])
                    results.append(entry)
    (target/"results.json").write_text(json.dumps(results,indent=2),encoding="utf8")
    if baseline:
        assert not any(entry["bbox"] for entry in results)
        print("Matched %d RGB pairs"%len(results))


def check_editor_menu():
    w.wkeSetFocus(view)
    def point(selector):
        return json.loads(js("JSON.stringify((function(b){return [Math.floor(b.left+6),Math.floor(b.top+6)]})(document.querySelector("+json.dumps(selector)+").getBoundingClientRect()))"))
    def right(selector):
        x,y=point(selector)
        for msg,flags in [(0x200,0),(0x204,2),(0x205,0)]:
            w.wkeFireMouseEvent(view,msg,x,y,flags)
        w.wkeFireContextMenuEvent(view,x,y,0)
        return json.loads(js("""JSON.stringify([].map.call(document.querySelectorAll('#menu button'),function(b){
            return [b.getAttribute('invoke'), b.disabled, $(b).find('[i18n]').text()];
        }))"""))
    def choose(command):
        x,y=point('#menu button[invoke="'+command+'"]')
        for msg,flags in [(0x200,0),(0x201,1),(0x202,0)]:
            w.wkeFireMouseEvent(view,msg,x,y,flags)
        assert js("document.getElementById('menu').hidden") == "true"
    def shortcut(key):
        state = (c.c_ubyte * 256)()
        assert user.GetKeyboardState(state)
        old = state[17]
        state[17] = 128
        try:
            assert user.SetKeyboardState(state)
            w.wkeFireKeyDownEvent(view,ord(key),0,False)
            w.wkeFireKeyUpEvent(view,ord(key),0,False)
        finally:
            state[17] = old
            user.SetKeyboardState(state)
    for selector in ("#interval","#test-area","#help"):
        if selector=="#test-area":
            js("""var area=document.createElement('textarea');area.id='test-area';area.value='One\\nTwo';
            area.style.cssText='position:fixed;left:40px;top:100px;width:120px;height:50px;z-index:1';document.body.appendChild(area)""")
        items=right(selector)
        print("Edit menu",selector,items,flush=True)
        commands=["copy","select-all"] if selector=="#help" else ["cut","copy","paste","select-all"]
        assert [i[0] for i in items]==commands
        assert json.loads(js("""JSON.stringify($("#menu .zui-shortcut").map(function(){return $(this).text();}).get())""")) == [
            {"cut":"Ctrl+X","copy":"Ctrl+C","paste":"Ctrl+V","select-all":"Ctrl+A"}[cmd] for cmd in commands]
        assert all(label==strings("zh_CN")["edit."+cmd] for cmd,_,label in items)
        choose("select-all")
        def selected():
            return js("""(function(n){return n.tagName==='PRE'?String(window.getSelection()).length>0 && n.contains(window.getSelection().anchorNode):
            n.selectionStart===0 && n.selectionEnd===n.value.length && n.value.length>0})(document.querySelector('%s'))"""%selector)
        assert selected()=="true",selector
        assert not dict((cmd,disabled) for cmd,disabled,_ in right(selector))["copy"],selector
        if private_clipboard:
            choose("copy")
            if selector!="#help":
                value="document.querySelector('%s').value"%selector
                original=js(value)
                right(selector)
                choose("cut")
                assert js(value)=="",selector
                right(selector)
                choose("paste")
                assert calls[-1]["name"]=="editorPaste"
                w.wkeEditorPaste(view)
                assert js(value)==original,(selector,js(value),original)
                shortcut("A")
                assert selected()=="true",selector
                shortcut("X")
                assert js(value)=="",selector
                shortcut("V")
                assert js(value)==original,selector
                shortcut("A")
                shortcut("C")
                shortcut("V")
                assert js(value)==original
            else:
                js("window.getSelection().removeAllRanges()")
                shortcut("A")
                assert selected()=="true",selector
                shortcut("C")
                js("var sink=document.createElement('textarea');document.body.appendChild(sink);sink.focus()")
                shortcut("V")
                assert js("sink.value.length>0 && sink.value.indexOf(document.getElementById('help').textContent.slice(0,6))===0")=="true"
                js("sink.parentNode.removeChild(sink)")
        js("$menubox('#menu').close();window.getSelection().removeAllRanges()")
        if selector=="#test-area": js("area.parentNode.removeChild(area)")
    js("document.activeElement.blur()")


def check_profile_switch():
    # Count synchronous passes only. A later window resize is a separate request.
    result = js("""(function () {
        var refresh=ZUI.layout, count=0;
        ZUI.layout=function () {count++; return refresh.apply(this,arguments);};
        try {document.getElementById("tab-profiles").click();}
        finally {ZUI.layout=refresh;}
        return count;
    })()""")
    assert result == "1", ("profile layout passes", result)
    # Refresh data on entry, but preserve the row when its presentation is unchanged.
    assert js("""(function(){
        var row=$("#profile-list .zui-listitem")[0];
        $("#tab-options")[0].click();
        $("#tab-profiles")[0].click();
        return !!row && row===$("#profile-list .zui-listitem")[0];
    })()""") == "true"
    profiles[0]["windowCount"] = 3
    js("zapp.refreshProfiles(false)")
    assert js("$('#profile-list [invoke=edit]').first().text()") == "Sample (3)"
    del profiles[0]["windowCount"]
    js("zapp.refreshProfiles(false)")


def check_lazy_tabs():
    # Independent host with the real panel definitions. No timer can run during this first JS turn.
    assert js("""(function () {
        var shell=document.createElement('div'), host=document.createElement('div');
        shell.hidden=true;
        shell.setAttribute('hidden','');
        shell.appendChild(host);
        document.body.appendChild(shell);
        var order=[], strip=document.getElementById('tabs').cloneNode(true);
        ZUI.mount(strip); var demo=$(strip).tabstrip.bind(host,ZT,function(name){demo.select(name);},
            {onPrepare:function(name){order.push(name);}});
        var first=demo.select('options');
        if (host.children.length!==1 || first.hasAttribute('hidden')) return false;
        strip.lastElementChild.click();
        var last=host.lastElementChild;
        if (last.id!=='logs' || host.children.length!==2 || !first.hasAttribute('hidden')) return false;
        window.finishTabs=function () {
            var ok=host.children.length===5 && host.querySelectorAll('[hidden]').length>=4 &&
                demo.select('options')===first && demo.select('logs')===last &&
                order.join(',')==='options,logs,windows,activewin,profiles';
            document.body.removeChild(shell);
            return ok;
        };
        return true;
    })()""") == "true"
    pump(.35)
    assert js("finishTabs()") == "true"
    print("Tab lazy mount, early selection, background completion and node reuse passed")


theme_files = {}


def theme_css(name):
    base = root/"bin/zionjs/themes"/(name+".css")
    return b"\n".join(p.read_bytes() for p in [base, *theme_files.get(name, [])])


def check():
    w.wkeResize(view, 880, 660)
    ui = root / 'bin/ui'
    window = ET.parse(ui / "app.xml").getroot()
    assert all(node.tag != "style" and not {"style", "class"}.intersection(node.attrib)
               for node in window.iter()), "Use component parameters for application presentation"
    assert not list(ui.glob("*.css"))
    assert window.tag == "window" and [n.get("src") for n in window.findall("script")] == ["app.js","view.js"]
    assert not list(ui.glob("app.*tl")) and not list(ui.glob("app.zut"))
    for node in window.iter():
        if node in list(window) and node.tag in ("style","script"):
            assert (ui/node.get("src")).is_file()
        elif node.tag == "script":
            assert node.get("language") == "vfl"
        else:
            assert re.fullmatch("[a-z][a-z0-9]*", node.tag), node.tag
            # Name resolution and parent-specific child validation run in the real compiler.
        assert all(re.fullmatch("[a-z][a-z0-9]*(-[a-z0-9]+)*", key) for key in node.attrib)
        assert node.get("width") != "fill" and node.get("height") != "fill"
        assert not any(key in ("opt", "classic") or key.startswith("classic-") for key in node.attrib)
        if node.tag == "autolayout":
            assert "fallback" not in node.attrib and "spacing" not in node.attrib
            names = [child.get("name") for child in node if child.tag != "script"]
            assert all(names) and len(names)==len(set(names))
        else:
            assert "layout" not in node.attrib
    for host in window.findall(".//gridbox") + window.findall(".//listbox"):
        assert host.find("menubox") is not None
    assert window.find(".//listbox/item") is not None
    assert window.find(".//titlebar") is None
    for panel in window.iter("panel"):
        assert not {"axis","spacing","flow","distribute","justify"}.intersection(panel.attrib)
    panels = window.findall(".//tablayout/panel")
    assert len(panels) == 5 and not any("bind" in panel.attrib for panel in panels)
    assert {x.get("target") for x in window.iter("tab")} == {x.get("id") for x in panels}
    assert not any("size" in n.attrib for n in window.iter() if n is not window)
    sdk = c.CDLL(str(root/"bin/zionjs.dll"))
    sdk.zionjsParseTemplate.restype = sdk.zionjsGetLastError.restype = S
    xml = root/"examples/autolayout/layout.xml" if example else ui/"app.xml"
    generated = sdk.zionjsParseTemplate(xml.read_bytes())
    assert generated, sdk.zionjsGetLastError()
    if not example:
        assert generated.replace(b"\r\n", b"\n") == subprocess.check_output([str(root/"tests/zui-template-test.cmd")], cwd=root).replace(b"\r\n", b"\n")
    body = generated.decode("utf8")
    source = (ui / "view.js").read_text(encoding="utf8")
    assert not re.search(r"createElement|createTextNode|appendChild|innerHTML|insertBefore|insertAdjacentHTML", source)
    assert not re.search(r'\sdata-[\w-]+=|\sif="\?\{|="[?#]\{|@\{|{{',body)
    assert body.count('id="titlebar"') == 1
    if not example: assert body.count(' page="') == 5 and 'id="profile-form"' in body
    assert body.count("vfl=") == (1 if example else 5)
    def asset(name):
        return (root/"bin" if name.startswith("zionjs/") else ui)/name
    theme_files.clear()
    def register(match):
        theme_files.setdefault(match[2], []).append(asset(match[1]))
        return ""
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)" theme="([^"]+)">',register,body)
    def css(match):
        path=asset(match[1])
        if match[1].startswith("zionjs/themes/"):
            return '<style id="zionjs-theme">'+theme_css(path.stem).decode("utf8")+'</style>'
        opening = '<style class="component">' if match[1].startswith(("zionjs/components/","components/")) else '<style>'
        return opening+path.read_text(encoding="utf8")+'</style>'
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">',css,html)
    html = html.replace('</style><style class="component">', "\n")
    html = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>' + asset(m[1]).read_text(encoding='utf-8-sig') + '</script>', html)
    w.wkeLoadHTML(view, html.encode())
    pump(.35)
    if example:
        assert "app.js" not in body and "view.js" not in body
        assert js("document.getElementById('caption').textContent")=="AutoLayout"
        for key,cmd in [("minimize","minimize"),("maximize","toggleMaximize"),("close","close")]:
            js("document.getElementById('%s').click()"%key)
            assert calls[-1]["name"]=="window."+cmd
        js("ZUI.layout()")
        print(js("JSON.stringify([document.querySelector('[vfl]').clientWidth, document.getElementById('left').offsetWidth,document.getElementById('right').offsetLeft])"))
        assert js("document.getElementById('left').offsetWidth*2+10===document.querySelector('[vfl]').clientWidth") == "true"
        js("window.model=document.querySelector('[vfl]')._zuiConstraints.view")
        w.wkeResize(view,1160,800)
        pump(.12)
        js("ZUI.layout()")
        print(js("JSON.stringify([document.querySelector('[vfl]').clientWidth, document.getElementById('left').offsetWidth,document.getElementById('right').offsetLeft])"))
        assert js("document.getElementById('left').offsetWidth*2+10===document.querySelector('[vfl]').clientWidth") == "true"
        assert js("model===document.querySelector('[vfl]')._zuiConstraints.view") == "true"
        print("Standalone WKE AutoLayout passed")
        return
    assert js("typeof window.__zionjsError") == "undefined", js("window.__zionjsError")
    assert js("window.__wkeReady") == "true", js("document.body && document.body.innerText")
    assert js("document.getElementById('caption').textContent")=="ZTrayIt WKE preview"
    assert js("typeof window.riot") == "undefined"
    assert js("document.getElementById('zui-templates') === null") == "true"
    assert not any(q["name"] in ("getProfiles","getActiveWindows","getManagedWindows","getLogs","getShellIcons") for q in calls)
    check_lazy_tabs()
    assert js("document.querySelectorAll('#profile-list').length") == "1"
    assert js("document.querySelectorAll('#page > [hidden]').length") == "4"
    assert js("document.querySelectorAll('#runtime').length") == "1"
    assert json.loads(js("__probe()"))["options"] == 15
    assert js("typeof ZUI.autolayout.solve") == "function"
    assert js("ZUI.autolayout.builds") == "1"
    js("window.initialModel=document.querySelector('#page > :not([hidden]) [vfl]')._zuiConstraints.view")
    before = int(js("document.getElementById('checks').offsetWidth"))
    w.wkeResize(view, 1160, 800)
    pump(.12)
    assert int(js("document.getElementById('checks').offsetWidth")) > before
    w.wkeResize(view, 880, 660)
    pump(.12)
    assert abs(float(js("document.getElementById('runtime').getBoundingClientRect().right-document.getElementById('about').getBoundingClientRect().right"))) <= 1
    assert js("initialModel===document.querySelector('#page > :not([hidden]) [vfl]')._zuiConstraints.view") == "true"
    if private_clipboard:
        check_editor_menu()
        print("Private WKE clipboard passed")
        return
    check_hover()
    check_editor_menu()
    check_alignment("options")
    assert len(tile_metrics("#checks"))==2
    shot("options")
    check_tip("#checks .zui-checkbox span",strings("zh_CN")["tip.single-click-activate"],"check")
    check_tip("#language",strings("zh_CN")["label.language"],"language")
    check_tip("#export-settings",strings("zh_CN")["button.export-settings"],"export")
    check_tip("#close","\u5173\u95ed","close")
    white_desktop()
    check_title_buttons(True)
    js("document.querySelector('input[name=singleClickActivate]').click()")
    assert [q["args"] for q in calls if q["name"] == "setOptions"] == [
        {"options": {"singleClickActivate": True}, "scanIntervalMs": 3000}]
    for name in ["windows", "activewin", "profiles", "logs"]:
        if name == "profiles":
            check_profile_switch()
        else:
            js("document.getElementById('tab-%s').click()" % name)
        if name == "windows":
            check_row_cursor("#managed td span")
            check_row_cursor("#icons td")
            check_row_cursor("#tab-windows")
            check_row_cursor("#refresh-managed")
            mouse("#icons td")
            assert js("document.querySelectorAll('#icons tbody tr.selected').length")=="1"
            assert not any(q["name"]=="setShellIconHidden" for q in calls)
            check_headers(7)
            check_menu_bindings()
            row_menu("#managed td", name, 5)
            assert calls[-3] == {"name": "windowAction", "args": {"hwnd":42,"action":"restore"}}
            row_menu("#icons td", "shell", 1)
            assert calls[-2]["args"] == {"iconKey":"demo","hidden":True}
        if name in ("activewin","logs"):
            check_alignment(name)
        if name == "activewin":
            assert js("document.getElementById('filter').placeholder")==strings("zh_CN")["label.search"]
            check_row_cursor("#active td span")
            check_headers(5)
            check_scrollbars()
            row_menu("#active td", name, 4)
            assert calls[-1]["args"] == {"hwnd":42,"action":"restore"}
        if name == "profiles":
            check_row_cursor("#profile-list button")
            row_menu("#profile-list button", name, 2)
            js("document.querySelector('#profile-list button').click()")
            assert js("document.getElementById('profile-app-name').value") == "EDITOR.EXE"
            assert js("document.querySelectorAll('#editor input[type=checkbox]').length") == "25"
            check_alignment("profiles")
            check_reflow()
            check_tip("#profile-app-name",strings("zh_CN")["tip.profile.app-name"],"profile")
            check_slider()
            w.wkeResize(view,980,660)
            pump(.12)
            assert all(n==4 for _,n in tile_metrics("#profile-form"))
            x, y = map(int, json.loads(js("JSON.stringify((function(){var r=document.getElementById('split-divider').getBoundingClientRect();return [r.left+3,r.top+10]})())")))
            passes = int(js("ZUI.autolayout.passes"))
            moves = [(0x200,1,offset) for offset in range(1,41)]
            for msg, flags, shift in [(0x200,0,0),(0x201,1,0)] + moves + [(0x202,0,40)]:
                w.wkeFireMouseEvent(view,msg,x+shift,y,flags)
            pump(.05)
            assert 0 < int(js("ZUI.autolayout.passes")) - passes < len(moves)
            assert js("document.getElementById('profile-list').offsetWidth") == "340"
            assert all(n==3 for _,n in tile_metrics("#profile-form"))
            w.wkeResize(view,880,660)
            pump(.12)
            assert [q["args"]["splitWidth"] for q in calls if q["name"]=="setUiPrefs"] == [340]
        pump(.05)
        assert js("zapp.activeTab()") == name
        assert js("document.querySelector('#page > :not([hidden])').id") == name
        assert js("typeof window.__zionjsError") == "undefined", js("window.__zionjsError")
        assert js("!!document.querySelector('#page > :not([hidden]) [vfl]')._zuiConstraints") == "true"
        shot(name)
    print("Five pages",js("JSON.stringify(ZUI.autolayout)"))
    assert js("ZUI.autolayout.builds") == "5"
    assert json.loads(js("JSON.stringify([document.getElementById('log-text').textContent])")) == [
        "[INFO] WKE ready\n[DEBUG] One embedded view\nfirst\nsecond\n\nlast "
    ]
    js("__zionjsEvent('onLangChanged',JSON.stringify(" + json.dumps({"language": "en_US", "strings": strings("en_US")}) + "))")
    js("__zionjsEvent('onSwitchPage',JSON.stringify({page:'options'}))")
    pump(.1)
    assert js("document.getElementById('tab-options').textContent") == "Global"
    assert js("JSON.stringify(__subErrors)") == "[]"
    assert js("typeof window.__zionjsError") == "undefined", js("window.__zionjsError")
    shot("english")
    check_tip("#tab-logs",strings("en_US")["tab.logs"],"tab-en")
    choose_theme("sample-dark")
    choose_theme("winxp")
    choose_theme("modern")
    assert js("document.body.className") == "modern"
    shot("modern")
    check_tip("#checks input",strings("en_US")["tip.single-click-activate"],"check-en")
    check_title_buttons(False)
    js("__zionjsEvent('onOpenProfile',JSON.stringify({name:'Sample'}))")
    pump(.1)
    assert js("zapp.selProfile()") == "Sample"
    js("var field=document.getElementById('profile-app-name'); field.value='DRAFT.EXE'; field.oninput();window.savedHandler=field.oninput;field.value='DOM-ONLY.EXE'")
    js("document.getElementById('tab-logs').click()")
    check_profile_switch()
    assert js("field===document.getElementById('profile-app-name') && document.body.contains(field)") == "true"
    assert js("field.value") == "DOM-ONLY.EXE"
    assert js("field.oninput===savedHandler") == "true"
    js("field.value='DRAFT.EXE';field.oninput()")
    js("document.getElementById('save').click()")
    assert profiles[0]["appName"] == "DRAFT.EXE"
    assert js("document.getElementById('save').disabled") == "true"
    js("document.getElementById('delete').click();document.getElementById('cancel').click()")
    assert not any(q["name"] == "deleteProfile" for q in calls)
    js("document.getElementById('delete').click();document.getElementById('tab-options').click()")
    js("document.getElementById('uninstall').click();document.getElementById('cancel').click()")
    assert not any(q["name"] in ("deleteProfile","uninstall") for q in calls)
    js("document.getElementById('tab-activewin').click()")
    assert js("document.querySelector('#active td').textContent") == "<Panel>"
    assert js("document.getElementById('filter').placeholder")==strings("en_US")["label.search"]
    js("var filter=document.querySelector('#filter');filter.value='absent';filter.oninput()")
    assert js("document.querySelector('#active td').textContent") == strings("en_US")["message.no-active-windows"]
    js("document.getElementById('tab-options').click()")
    assert js("JSON.stringify(__subErrors)") == "[]"
    assert js("typeof window.__zionjsError") == "undefined", js("window.__zionjsError")
    if "--matrix" in sys.argv:
        compare_layouts()
    js("document.getElementById('tab-options').click()")
    if js("document.body.className") != "win98":
        choose_theme("win98")
    check_drag()
    check_dimensions()
    check_window_focus()
    check_message_overflow()
    # A missing dependency must not silently select another layout.
    adapter = (root / "bin/zionjs/components/layout/autolayout.js").read_text(encoding="utf8")
    # Keep the missing-solver probe separate from the live layout engine.
    missing = js("""(function(){
        var ZionJS={}, ZUI={};
    """ + adapter + """
        try { ZUI.autolayout.solve($("#page > :not([hidden]) [vfl]")[0]); }
        catch(e) { return String(e); }
        return "no error";
    })()""")
    assert missing == "Error: Missing AutoLayout solver",missing
    # No VFL error may switch this host to the linear layout algorithm.
    for bad in ("", "H:|[", "H:|[unknown]|"):
        error = js("""(function(vfl){
            var h=document.createElement('div'), item=document.createElement('div');
            item.setAttribute('name','real');h.appendChild(item);h.setAttribute('vfl',vfl);
            try { ZUI.autolayout.solve(h); } catch(e) { return String(e); }
            return 'no error';
        })(%s)"""%json.dumps(bad))
        assert error and error!="no error",(bad,error)
    print("WKE smoke passed:", js("__probe()"))


if __name__ == "__main__":
    c.windll.ole32.CoInitialize(None)
    w.wkeInitialize()
    w.wkeJSBindFunction(b"wkeCallNative", bridge, 2)
    view = w.wkeCreateWebView()
    try:
        check()
    finally:
        w.wkeDestroyWebView(view)
        w.wkeFinalize()
        c.windll.ole32.CoUninitialize()
