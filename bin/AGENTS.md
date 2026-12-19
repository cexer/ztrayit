# ZTrayIt 前端维护

改动本目录的 WKE 界面前先阅读 [WKE 前端兼容性与回归](docs/wke-compatibility.md)，尤其是圆角分组局部重绘、复选框对齐、滑块、窗口边缘和动态列数。

- 业务界面在 `ui/app.xml` 声明。通用控件放 `zionjs/components/*.zut`，通用排版和皮肤留在 `zionjs`。业务脚本只绑定数据和动作，`ui/style.css` 只放业务状态色。
- `ui/app.html` 是生成缓存。修改源文件后先离屏验证，不要重启用户实例。按旧 WKE 支持的 ES5 和 CSS 写法开发，涉及绘制时检查真实 WKE 像素及交互。
- 统一用 `build.bat`（Release x64）构建，从仓库根目录运行 `npm run test:all`。布局由标签直接指定，省略默认填充的宽高。AutoLayout 只在 VFL 中写间距，不设置备用布局。默认只做后台测试，不抢焦点、不移动鼠标、不切换桌面。遵循[后台测试规则](../AGENTS.md)。仅在隔离的测试会话或用户明确同意本次前台测试时，才用标准 `bin/ztrayit.exe` 和现有配置，遵循上面文档中的测试及退出流程。不要在 bin 下创建测试实例目录，不要干预其他运行中的实例。
