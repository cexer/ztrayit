# ZTrayIt

[简体中文](README.zh-CN.md) · [Download latest x64 release](https://github.com/cexer/ztrayit/releases/latest)

ZTrayIt is a standalone Windows desktop tool that parks any application window into the system tray and restores it on demand, with per-application tray icons, window profiles and shell tray management. It is a reimplementation of [TrayIt! 4.6.5.5](http://www.trayit.com), built with C++/Win32 and a local HTML UI powered by [ZionJS](https://github.com/cexer/zionjs).

![Global page](docs/images/en/shot_options.png)

## Quick start

**From a release (recommended for users):** download the [latest x64 release](https://github.com/cexer/ztrayit/releases/latest), extract the whole archive, and run `ztrayit.exe`. Keep all files together; settings are created under `settings/`, logs under `log/`.

**From a source checkout (developers):** build with VS 2022 using `build.bat` (Release x64) and run `bin/ztrayit.exe`. In a source run, configuration lives in `bin/settings/settings.xml` and `bin/settings/profiles.xml`, logs under `bin/log/`. The build copies runtime DLLs from `3rdparty/zionjs/bin`; deploy `bin/zionjs/` beside `bin/ui/`, the DLLs and language resources.

Requirements: Windows 10 or newer, x64. Optional build tools: VS 2022 (MSVC), 64-bit Python 3 with Pillow and Node.js for WKE/template tests; `zmake` on `PATH` for regenerating projects.

## Features

### Tray parking and restoration

- **Managed windows by profile:** park matched application windows into the system tray (hide/minimize semantics per profile); restore with a left click on the tray icon, the grouped-icon menu, or the right-click menu (Hide / Close / Place-in-tray toggle / Managed config / Options / Exit).
- **Grouped tray icons:** one tray icon per application process by default. When a group has multiple windows, clicking it pops a window-selection menu (original TrayIt behavior); merge same-app icons is configurable.
- **Temporary tray parking:** Ctrl (or Shift, configurable) + click the minimize button of a window to park it temporarily; the tray icon's menu can hide, close, toggle place-in-tray or edit the window config.
- **Close to tray:** optionally hide the main window on close instead of exiting; run at startup and self tray icon are options.

### Window profiles and matching

- Match by process name plus class/title wildcard (substring semantics); only matched windows are managed.
- Per-profile options: icon file and index, transparency, topmost, layered, 64-bit compatibility, start minimized/maximized/hidden, start attributes, only-children, polling/fallback and more.
- Renaming a profile overwrites the original entry in place. The **Active windows** page enumerates top-level windows with icons, and **Finder** mode picks a window to create a profile directly.

### Lists, layout and persistence

- Managed windows, active windows and shell-icon lists persist column widths in `settings.xml`. Shrinking a container never shrinks columns; widths change only on manual drag or last-column whitespace fill. Table rows support context menus, row actions and empty-state hints.
- Forms and option groups use explicit layouts (`hlayout`/`vlayout`, groups, tabbed pages); shared label widths (`share="label"`) keep translated captions aligned. See [UI template and integration guide](docs/zui-template.md) for how `app.xml`, ZUT templates and business scripts fit together.

### Appearance and language

- **Themes:** choose Win98 (default), Windows XP (Luna Blue), Modern or a custom theme under **Global → Runtime → Theme**. At startup ZTrayIt lists CSS files in `zionjs/themes/` beside the executable; theme names use letters, digits, hyphens and underscores. Restart after adding a theme file. Component styles live beside their ZUT templates and stay out of the theme picker; see the [ZionJS theme guide](https://cexer.github.io/zionjs/themes.html).
- **Languages:** Simplified Chinese on Chinese systems, English otherwise; a saved preference wins. UI strings live in language tables; language changes update rendered labels without losing edit state.
- **Win98 visual reference:** [wieslawsoltes/Win98](https://github.com/wieslawsoltes/Win98) (MIT); see [screenshot](docs/images/en/shot_options.png).

### Diagnostics and shell integration

- **Logs page:** choose the minimum log level (`trace/debug/info/warn/error/fatal`), view recent logs, clear them in one click, open the log folder. Log files append under `bin/log/ztrayit-<date>.log` (source) or `log/` (release).
- **Shell icon cleanup:** hide surplus shell tray icons with `NIS_HIDDEN` (configurable).
- **Windows and profiles pages:** context menus update per row; edits use Save/Revert/Delete with dirty-state tracking and validation.

## Screenshots

Win98 theme with sample data. The tray menu shows two hidden windows grouped under one icon.

| Managed windows | Active windows |
| --- | --- |
| ![Managed windows page](docs/images/en/shot_managed.png) | ![Active windows page](docs/images/en/shot_activewin.png) |

| Profiles and matching rules | Logs |
| --- | --- |
| ![Profiles page](docs/images/en/shot_profiles.png) | ![Logs page](docs/images/en/shot_logs.png) |

### Grouped tray icon right-click menu (multi-window group pops menu)

![Tray menu example](docs/images/en/tray_menu.png)

## Build, test and package

From the repository root:

```bat
build.bat
npm test
python -B tools/package.py
```

- `build.bat` builds Release x64 into `bin/`.
- `npm test` runs domain tests (`npm run test:domain`) and the real WKE smoke suite (`tests/wke-smoke.py`) using simulated domain responses; screenshots go to `tmp/wke-smoke`.
- `npm run test:all` extends this with layout matrix and example suites; see [docs/zui-template.md](docs/zui-template.md) and the internal [verification notes](docs/zh_CN/development_progress.md).
- `python -B tools/package.py` builds and verifies a portable Release ZIP under `dist/`. Extract all files together and run `ztrayit.exe`.

**Desktop test isolation:** smoke tests, packaging and native interaction tests launch desktop windows; some commands (`tests/wke-native.py`, `--no-cursor` and `--icons-only`) activate or inspect real windows. For unattended runs use a dedicated test session away from the active desktop, do not move the pointer or take focus without explicit permission for that run, and report unverified interaction separately. See [docs/zh_CN/feature_traceability.md](docs/zh_CN/feature_traceability.md) and [docs/zh_CN/drag_autotest.md](docs/zh_CN/drag_autotest.md) for probe methods.

## Debug & Inspect

Exit ZTrayIt from the tray first. Run `ztrayit.exe --enable-devtools` from the extracted folder to inspect the live ZionJS window. The inspector opens automatically. Press **F12** to reopen it. This session-only option is off by default. Console commands can invoke real application actions. See [Debug & Inspect](https://cexer.github.io/zionjs/zdevtools.html#f12).

In **Elements**, choose **Pick** and click the square beside **Single-click tray icon to activate**. The XML tree selects line 25 of `app.xml`. Run `$0.name` in **Console** to see `singleClickActivate`. In this capture the square is 13 pixels wide, while the full control including its label is 185 pixels wide.

![ZTrayIt Elements view showing the checkbox on line 25, its box model, properties and console results](docs/images/en/shot_inspect.png)

In **Sources**, find `view.js`, click line 24 and press **Ctrl+R**. ZTrayIt pauses while binding checkbox tooltips. Compare `key` and `token` in **Locals**. The option `singleClickActivate` becomes `single-click-activate`, which the highlighted line uses to look up `tip.single-click-activate`. This loop runs for each option. Remove the breakpoint and press **F5** to continue.

![ZTrayIt paused at view.js line 24 with the call stack, option key and translation token](docs/images/en/shot_sources.png)

## Documentation

- [UI template and integration guide](docs/zui-template.md) — how ZTrayIt uses ZionJS: template authoring, component style/theme adaptation, business consumption (`app.js`/`view.js`/`zapp`), bridge and verification boundaries (Chinese; framework reference is bilingual on the ZionJS site).
- **Framework reference:** [ZionJS manual](https://cexer.github.io/zionjs/) · [Template authoring](https://cexer.github.io/zionjs/templates.html) · [Components & business integration](https://cexer.github.io/zionjs/components.html) · [Themes](https://cexer.github.io/zionjs/themes.html) · [JavaScript API](https://cexer.github.io/zionjs/javascript.html) · [C API](https://cexer.github.io/zionjs/api.html).
- **Developer notes (Chinese):** [component_contract.md](docs/zh_CN/component_contract.md) · [zui_components.md](docs/zh_CN/zui_components.md) · [ui_runtime_cache.md](docs/zh_CN/ui_runtime_cache.md) · [startup_optimization.md](docs/zh_CN/startup_optimization.md) · [zui_batches_readme.md](docs/zh_CN/zui_batches_readme.md).
- **Repository history and traceability (Chinese, internal):** [development_progress.md](docs/zh_CN/development_progress.md) · [feature_traceability.md](docs/zh_CN/feature_traceability.md) · [drag_autotest.md](docs/zh_CN/drag_autotest.md). Syntax-highlighting files are in [tools/everedit](tools/everedit/README.md).

Original ZTrayIt code is licensed under [0BSD](LICENSE). Third-party terms are in [licenses](licenses/) and the [ZionJS distribution](3rdparty/zionjs/).
