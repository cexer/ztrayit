# ZTrayIt

**[中文说明（README.zh-CN.md）](README.zh-CN.md)** | Chinese version: [README.zh-CN.md](README.zh-CN.md)

ZTrayIt is a standalone reimplementation of [TrayIt! 4.6.5.5](http://www.trayit.com): park any application window into the system tray and restore it on demand, with per-app tray icons, window profiles, and tray icon management. Tech stack: C++ / Win32 + WebView2 (local HTML UI).

## Feature overview

- **Tray parking**: manage application windows into the system tray per window profile (profile semantics: hide/minimize), restore with a left click on the tray icon, right-click menu (Hide / Close / Place-in-tray toggle / Managed config / Options / Exit). One grouped icon per application process; when a group has multiple windows, clicking pops a window-selection menu (original TrayIt behavior).
- **Temporary tray parking**: Ctrl (or Shift, configurable) + click on the minimize button = temporary tray parking; tray icon left click / right-click menu hides / closes / toggles place-in-tray / edits the window config.
- **Active windows page**: enumerate current top-level windows with icons; Finder mode picks a window and creates a window profile directly.
- **Window profiles**: process name + class/title wildcard matching (substring semantics), per-profile icon file, transparency, topmost/layered/64-bit compatibility attributes; renaming a profile overwrites the original entry in place; only profile-matched windows are managed.
- **Global options (grouped)**: core features (single-click activate, minimize-when-foreground, show icon only when minimized, Shift quick-minimize, disable quick minimize, own tray icon, run at startup, merge same-app icons); window & others (show handle, window-attributes menu, status monitor fallback, unhookable extra processing, profile-name tooltip, shell icon removal, park in tray on close instead of exiting).
- **Column-width memory**: managed-windows / active-windows / shell-icon lists persist column widths (settings.xml); shrinking the container never shrinks columns; widths change only on manual drag or last-column whitespace fill.
- **Win98 compact style**: the "Win98 compact interface style" global option switches the UI to a dialog-like compact theme (gray face, etched group boxes, 3D buttons/tabs, two-column compact layout); visual language referenced from [wieslawsoltes/Win98](https://github.com/wieslawsoltes/Win98) (MIT); see [screenshot](docs/images/zh/shot_classic.png).
- **Logs page**: log level, recent logs, one-click clear, open log folder.
- **Shell icon cleanup**: hide surplus shell tray icons with NIS_HIDDEN (configurable).

## Full-window screenshot examples

### Global page (option groups + runtime + about)

![Global page](docs/images/en/shot_options.png)

### Managed windows page (draggable, remembered column widths)

![Managed windows page](docs/images/en/shot_managed.png)

### Active windows page (active window list with attributes)

![Active windows page](docs/images/en/shot_activewin.png)

### Profiles page (profile editor and shell icon list)

![Profiles page](docs/images/en/shot_profiles.png)

### Logs page (log level, recent logs, clear and open folder)

![Logs page](docs/images/en/shot_logs.png)

### Grouped tray icon right-click menu (multi-window group pops menu)

![Tray menu example](docs/images/tray_menu_example.jpg)

## Install & build

- Requirements: Windows 10+, WebView2 Runtime, VS2022 (MSVC).
- Build: `build.bat d` (debug) or `build.bat` (release) at the repo root; output under `bin/`.
- Config: `bin/settings/settings.xml` (global options / UI state), `bin/settings/profiles.xml` (window profiles).
- Logs: `bin/log/ztrayit-<date>.log`.

## Documentation index (docs/zh_CN, Chinese)

- [development_progress.md](docs/zh_CN/development_progress.md): per-round development progress log.
- [drag_autotest.md](docs/zh_CN/drag_autotest.md): column-drag autotest method (probe 0x800D regression).
- [feature_traceability.md](docs/zh_CN/feature_traceability.md): TrayIt! 4.6.5.5 decompilation features vs ZTrayIt implementation traceability.