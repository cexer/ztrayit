# ZTrayIt verification

Keep tests in the background. Preserve the user's foreground window, focus, pointer, keyboard input, clipboard and desktop. Never manipulate an existing instance. Use Release x64 and start with `npm run test:domain` or the offscreen WKE checks in [the verification guide](bin/docs/wke-compatibility.md).

Launching `bin/ztrayit.exe` or `tests/wke-native.py` can activate windows. This includes `--no-cursor` and `--icons-only`. Use a dedicated test session isolated from the user's input and display. Do not switch the user's desktop. If isolation is unavailable, continue background checks and report missing coverage. Ask before any foreground test on the user's desktop. A build, packaging or release request alone does not authorize it. Stop if the user takes focus.

For front-end changes also read [bin/AGENTS.md](bin/AGENTS.md).
