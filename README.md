# ZTrayIt

**[中文说明（README.zh-CN.md）](README.zh-CN.md)** | Chinese version: [README.zh-CN.md](README.zh-CN.md)

ZTrayIt is a standalone reimplementation of [TrayIt! 4.6.5.5](http://www.trayit.com): park any application window into the system tray and restore it on demand, with per-app tray icons, window profiles, and tray icon management. Tech stack: C++ / Win32 + [WKE](https://github.com/cexer/wke) (local HTML UI).

## ZionJS desktop UI

Run bin/ztrayit.exe. [ZionJS](https://github.com/cexer/zionjs) 1.0.0.18 owns the Win32 window, WKE runtime, LuaJIT template compilation and event queue. ZTrayIt owns the tray, settings, business commands and message loop. Use [ZUI and jQuery](https://cexer.github.io/zionjs/javascript.html) for controls and `zapp` for application data and actions. See [UI integration](docs/zui-template.md).

Build with VS2022 using build.bat (Release x64). The build copies runtime DLLs from 3rdparty/zionjs/bin. Deploy bin/zionjs alongside bin/ui, the DLLs and language resources. Run npm run test:wke with 64-bit Python and Pillow for template tests and real WKE with simulated domain responses. Screenshots go to tmp/wke-smoke. Run `python -B tools/package.py` to build and verify a portable Release ZIP under `dist/`. Extract all files together and run `ztrayit.exe`. Settings, logs and the HTML cache are created locally on first use.

## XML and ZUT

[Download ZTrayIt 1.0.0.4 x64](https://github.com/cexer/ztrayit/releases/tag/v1.0.0.4). Extract the archive and run `ztrayit.exe`. Settings are stored in `settings/`.

In [app.xml](bin/ui/app.xml), `window` hosts the UI. Each `tab` in a `tabstrip` targets a `panel` in the `tablayout`. A `gridbox` binds fields through `column`. Its `menubox` uses `item` and `separator` for context actions. Components can contain native HTML. In ZUT, `{{ code }}` and `{% code %}` execute Lua and `#{expr}` emits escaped output. See the [template guide](https://cexer.github.io/zionjs/templates.html) and [EverEdit syntax files](tools/everedit/README.md).

## Feature overview

- **Tray parking**: manage application windows into the system tray per window profile (profile semantics: hide/minimize), restore with a left click on the tray icon, right-click menu (Hide / Close / Place-in-tray toggle / Managed config / Options / Exit). One grouped icon per application process; when a group has multiple windows, clicking pops a window-selection menu (original TrayIt behavior).
- **Temporary tray parking**: Ctrl (or Shift, configurable) + click on the minimize button = temporary tray parking; tray icon left click / right-click menu hides / closes / toggles place-in-tray / edits the window config.
- **Active windows page**: enumerate current top-level windows with icons; Finder mode picks a window and creates a window profile directly.
- **Window profiles**: process name + class/title wildcard matching (substring semantics), per-profile icon file, transparency, topmost/layered/64-bit compatibility attributes; renaming a profile overwrites the original entry in place; only profile-matched windows are managed.
- **Global options (grouped)**: core features (single-click activate, minimize-when-foreground, show icon only when minimized, Shift quick-minimize, disable quick minimize, own tray icon, run at startup, merge same-app icons); window & others (show handle, window-attributes menu, status monitor fallback, unhookable extra processing, profile-name tooltip, shell icon removal, park in tray on close instead of exiting).
- **Column-width memory**: managed-windows / active-windows / shell-icon lists persist column widths (settings.xml); shrinking the container never shrinks columns; widths change only on manual drag or last-column whitespace fill.
- **Themes**: choose Windows 98, Windows XP, Modern or a custom theme in Global → Runtime → Theme. At startup ZTrayIt lists CSS files in `zionjs/themes/` beside the executable. Use letters A–Z, digits, hyphens and underscores for theme names. Restart after adding files.
  The [theme guide](https://cexer.github.io/zionjs/themes.html) covers `win98`, `winxp` and `modern`. Component styles live beside their ZUT files and stay out of the theme picker.
- **Win98 design reference**: [wieslawsoltes/Win98](https://github.com/wieslawsoltes/Win98) (MIT); see [screenshot](docs/images/en/shot_options.png).
- **Logs page**: log level, recent logs, one-click clear, open log folder.
- **Shell icon cleanup**: hide surplus shell tray icons with NIS_HIDDEN (configurable).

## Screenshots

The Win98 theme is shown with sample windows, profiles and logs. The tray menu shows two hidden windows grouped under one icon.

### Global page (option groups + runtime + about)

![Global page](docs/images/en/shot_options.png)

### Managed windows and notification icons

![Managed windows page](docs/images/en/shot_managed.png)

### Active windows page (active window list with attributes)

![Active windows page](docs/images/en/shot_activewin.png)

### Profiles and window matching rules

![Profiles page](docs/images/en/shot_profiles.png)

### Logs page (log level, recent logs, clear and open folder)

![Logs page](docs/images/en/shot_logs.png)

### Grouped tray icon right-click menu (multi-window group pops menu)

![Tray menu example](docs/images/en/tray_menu.png)

## Install & build

- Requirements: Windows 10+, VS2022 (MSVC).
- Build: `build.bat` (Release x64) at the repo root; output under `bin/`.
- Config: `bin/settings/settings.xml` (global options / UI state), `bin/settings/profiles.xml` (window profiles).
- Logs: `bin/log/ztrayit-<date>.log`.

## Documentation index (docs/zh_CN, Chinese)

- [development_progress.md](docs/zh_CN/development_progress.md): per-round development progress log.
- [drag_autotest.md](docs/zh_CN/drag_autotest.md): column-drag autotest method (probe 0x800D regression).
- [feature_traceability.md](docs/zh_CN/feature_traceability.md): TrayIt! 4.6.5.5 decompilation features vs ZTrayIt implementation traceability.
Original ZTrayIt code is licensed under [0BSD](LICENSE). Third-party terms are in [licenses](licenses/) and [the ZionJS distribution](3rdparty/zionjs/).
