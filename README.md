# ZTrayIt

A standalone reimplementation of [TrayIt! 4.6.5.5](http://www.trayit.com): park any application window into the system tray and restore it on demand, with per-app tray icons, window profiles, and tray icon management. C++ / Win32 + WebView2 UI.

**中文说明：[readme_zh-CN.md](readme_zh-CN.md)**（功能分组、窗口完整截图示例、构建与配置说明）

Quick facts:

- Tray parking with per-app grouped tray icons; multi-window groups pop a menu on click.
- Window profiles (process + class/title wildcard matching), icons, transparency, attributes.
- Column-width memory for managed/active/shell lists; manual-drag-only resizing.
- Build: `build.bat d` (debug) with VS2022 + WebView2 runtime; config under `bin/settings/`.
- Docs: [docs/zh_CN](docs/zh_CN) (progress log, drag autotest guide, reverse-engineering traceability).