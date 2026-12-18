"""Run the Release compiler probe with exactly the current component set."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

build = Path("tmp/ZuiTemplate")
with tempfile.TemporaryDirectory(dir=build, prefix="run-") as temp:
    home = Path(temp).resolve().relative_to(Path.cwd())
    exe = home / "zui-template-test.exe"
    shutil.copyfile(build / exe.name, exe)
    for dll in ("zionjs.dll", "lua51.dll"):
        shutil.copyfile(Path("bin") / dll, home / dll)
    shutil.copytree("bin/zionjs", home / "zionjs")
    status = subprocess.run([str(exe), *sys.argv[1:]]).returncode
sys.exit(status)
