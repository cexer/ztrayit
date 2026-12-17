"""Release test: real theme enumeration, picker, settings migration and restart."""
import importlib.util
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import xml.etree.ElementTree as ET

spec = importlib.util.spec_from_file_location("native", Path(__file__).with_name("wke-native.py"))
n = importlib.util.module_from_spec(spec)
spec.loader.exec_module(n)


def run(expected, choose=None):
    suffix = "theme" + os.urandom(6).hex()
    env = dict(os.environ, ZTRAYIT_TEST_INSTANCE_SUFFIX=suffix, ZTRAYIT_PERF_TRACE="1")
    n.report = {"steps":[]}
    n.offsets = {p:p.stat().st_size for p in (n.data/"log").glob("*.log")}
    n.proc = subprocess.Popen([str(n.data/"ztrayit.exe")],cwd=n.data,env=env)
    msg = None
    try:
        msg = n.msg = n.wait(lambda: n.u.FindWindowW("ZTrayItAppMessageWindow_"+suffix, None))
        assert n.owned(msg)
        n.wait(lambda: "ZionJS application ready" in n.log())
        n.host = n.wait(n.main_hwnd)
        n.wait(lambda: n.u.IsWindowVisible(n.host))
        controls = n.probe("options")
        assert controls["theme"] == expected
        assert controls["themes"] == sorted(p.stem for p in themes.glob("*.css") if p.is_file())
        if choose:
            n.pointer(controls, controls["themePoint"])
            for key in [0x24]+[0x28]*controls["themes"].index(choose)+[0x0D]:
                n.send(n.host,0x100,key)
                n.send(n.host,0x101,key)
                time.sleep(.08)
            time.sleep(.25)
            assert n.probe("options")["theme"] == choose
            assert ET.parse(config).find("Options").get("uiTheme")==choose
            n.capture("selected-"+choose)
        print("PASS",expected,"->",choose or expected,flush=True)
    finally:
        if n.owned(msg):
            n.send(msg,n.APP+32)
        assert n.proc.wait(12)==0
        assert "Tray icon manager shutdown" in n.log()


if __name__=="__main__":
    if not __debug__:
        raise RuntimeError("Assertions required")
    n.out=n.root/"tmp/theme-picker"
    n.out.mkdir(parents=True,exist_ok=True)
    source=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else n.root/"bin"
    with tempfile.TemporaryDirectory(dir=n.out) as tmp:
        n.data=Path(tmp)/"bin"
        n.data.mkdir()
        for file in [source/"ztrayit.exe",*source.glob("*.dll")]:
            shutil.copyfile(file,n.data/file.name)
        for folder in ("ui","lang","zionjs"):
            shutil.copytree(source/folder,n.data/folder,ignore=shutil.ignore_patterns("*.html"))
        themes=n.data/"zionjs/themes"
        extra=themes/"sample-dark.css"
        shutil.copyfile(themes/"default.css",extra)
        (themes/"skip.css").mkdir()
        config=n.data/"settings/settings.xml"
        config.parent.mkdir()
        config.write_text('<TrayItConfig><Options uiClassic="0"/></TrayItConfig>')
        run("default","winxp")
        run("winxp","sample-dark")
        run("sample-dark")
        extra.unlink()
        run("win98")
