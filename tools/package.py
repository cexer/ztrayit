"""Build a portable ZTrayIt Release with the pinned ZionJS runtime."""
import hashlib
import os
from pathlib import Path
import subprocess
import tempfile
import zipfile

root = Path(__file__).resolve().parents[1]
home = root / "bin"
sdk = root / "3rdparty/zionjs"
dist = root / "dist"


def version(file):
    command = "(Get-Item -LiteralPath $env:PE_FILE).VersionInfo.FileVersionRaw.ToString()"
    return subprocess.check_output(["powershell.exe", "-NoProfile", "-Command", command],
                                   env=dict(os.environ, PE_FILE=str(file)), text=True).strip()


def package():
    env = os.environ.copy()
    env.pop("ZTRAYIT_TARGET_NAME", None)
    subprocess.run([str(root/"build.bat"), "r"], cwd=root, env=env, check=True)
    files = {name: home/name for name in ("ztrayit.exe", "ui/app.xml", "ui/app.js",
                                          "ui/view.js")}
    for dll in ("zionjs.dll", "lua51.dll", "wke.dll", "msvcp140.dll",
                "vcruntime140.dll", "vcruntime140_1.dll"):
        if (home/dll).read_bytes() != (sdk/"bin"/dll).read_bytes():
            raise ValueError("Unexpected runtime: " + dll)
        files[dll] = home/dll
    for path in (root/"src/lang").glob("*.xml"):
        files["lang/"+path.name] = path
    # Include the entire versioned framework, irrespective of resource type.
    paths = subprocess.check_output(["git","ls-files","-z","--","bin/zionjs","3rdparty/zionjs/licenses"],
                                    cwd=root).decode().split("\0")
    for name in filter(None, paths):
        path = root/name
        files[path.relative_to(home if name.startswith("bin/") else sdk).as_posix()] = path
    files["zionjs/jquery.js"] = home/"zionjs/jquery.js"
    files["licenses/jquery.LICENSE.txt"] = sdk/"licenses/jquery.LICENSE.txt"
    files["LICENSE"] = root/"LICENSE"
    for path in (root/"licenses").rglob("*.txt"):
        files[path.relative_to(root).as_posix()] = path
    files["licenses/zionjs.LICENSE.txt"] = sdk/"LICENSE"
    for name in ("licenses/wke/wke.LICENSE.txt","licenses/md5.LICENSE.txt","licenses/cjson.LICENSE.txt","licenses/pugixml.LICENSE.txt",
                 "licenses/luajit.LICENSE.txt","licenses/autolayout.LICENSE.txt","licenses/kiwi.LICENSE.txt",
                 "zionjs/devtools.js","zionjs/devtools/inspector.xml","zionjs/devtools/inspector.js","zionjs/devtools/sources.js",
                 "zionjs/compiler.lua","zionjs/components/window/window.zut","zionjs/components/layout/solver.js",
                 "zionjs/themes/modern.css","zionjs/themes/win98.css","zionjs/themes/winxp.css","lang/zh_CN.xml","lang/en_US.xml"):
        if name not in files:
            raise FileNotFoundError(name)
    from xml.etree import ElementTree
    for script in ElementTree.parse(files["zionjs/devtools/inspector.xml"]).iter("script"):
        if script.get("src") and "zionjs/devtools/"+script.get("src") not in files:
            raise FileNotFoundError(script.get("src"))
    dist.mkdir(exist_ok=True)
    stem = "ZTrayIt-"+version(home/"ztrayit.exe")+"-x64"
    with tempfile.TemporaryDirectory(dir=dist) as tmp:
        candidate = Path(tmp)/"release.zip"
        with zipfile.ZipFile(candidate,"w",zipfile.ZIP_DEFLATED) as archive:
            for name,path in sorted(files.items()):
                archive.write(path,name)
        with zipfile.ZipFile(candidate) as archive:
            if set(archive.namelist()) != set(files) or any(
                    archive.read(name)!=path.read_bytes() for name,path in files.items()):
                raise ValueError("Archive verification failed")
        output = dist/(stem+".zip")
        i = 1
        while output.exists():
            i += 1
            output = dist/(stem+f"-{i}.zip")
        candidate.rename(output)
    print(output, len(files), output.stat().st_size, hashlib.sha256(output.read_bytes()).hexdigest())


if __name__ == "__main__":
    package()
