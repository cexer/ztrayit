# 启动白屏、完整画面与托盘清理（2026-12-15）

本轮同时测原生启动、WebView2、页面和实际屏幕帧。页面 `ready` / 两次 rAF 只表示页面阶段完成，不当作用户已经看到完整界面的时间。测试始终使用 `bin/ztrayit-d.exe`，原始基线与后续实验分别留档。

后续显示策略更新：根据用户反馈，主窗口现在声明 `showat="fullloaded"`，先在隐藏的原生窗口完成内容和绘制，再首次显示。本文 r276 的“立即显示”数字保留为该轮性能基线，不代表现行默认显示策略；`showat="startup"` 可选择声明解析即显示。公开契约见 [zui_components.md](zui_components.md#窗口首次显示策略showat)。延迟显示消除等待画面的暴露，不当作计算工作减少。

## 原始基线

热 UI 缓存、热 WebView2 用户目录，新应用进程，6 次样本中位数：

| 阶段/事件 | ms |
|---|---:|
| 进程入口 → WebUI 初始化开始 | 119.9 |
| WebView2 controller 创建 → ready | 194.8 |
| 页面 loader（含缓存校验、导入、注册） | 82.0 |
| Riot 挂载 | 153.4 |
| 进程入口 → 页面稳定通知 | 645.3 |
| 进程入口 → 屏幕完整 UI 相似帧 | 798.6 |
| 可见白帧持续 | 485.3 |

这些跨度存在包含关系，不相加。首个非白帧实际是纯青色背景，不能当作完整 UI。冷 UI 缓存、冷 WebView2 用户目录分别测量；不声称清除了系统文件缓存。原始记录见 [REPORT.md](../../tests/reports/startup-r276/REPORT.md)。

## 已实现

1. **原生与页面背景一致。** HWND 绘制背景、WebView2 默认背景和 HTML 最早背景匹配当前主题。主题由 native 在文档创建前注入，入口不额外同步调用原生桥；bootstrap 应用正式主题后释放临时提示。移除经典主题首次绘制的青色底闪烁。窗口仍按正常流程立即显示，不用隐藏窗口掩盖等待。
2. **原生启动重叠。** 数据加载后提前发起 WebView2 env/controller，再初始化托盘、钩子和扫描器；利用 controller 异步创建与主线程初始化重叠。未新增工作线程；保留回调销毁检查及失败后托盘可用路径。
3. **首挂合并刷新。** 业务组件先收集各视图状态，再一次更新；后续领域事件仍走各视图原有同步入口。初始分栏宽度一并进入首批状态，三表列宽仍在真实 grid 挂载后恢复。没有改变领域层或原生业务协议。
4. **缓存历史有界。** 每个当前 sourceId 保留当前源码版本及最近生成的一个其他版本，移除更老版本和已删除源码。保留一次修改后回退直接命中；不是持久 LRU。首次遇到膨胀缓存迁移写一次，正常热启动不写缓存。原有 namespace/format/指纹、UTF-8 CRC、导出身份、损坏重编译与写失败语义不变。
5. **测试正常退出。** 采样脚本只向自己启动的实例发 `WM_APP+32`，等待托盘 shutdown；仅超时才强杀并明确记录。正常退出调用 `NIM_DELETE`，避免反复强杀产生新的 Explorer 残留。

默认开启原生背景与启动重叠（flags=5）。`ZTRAYIT_STARTUP_OPT=0` 可回退原生旧路径；`shell` 仅显式启用原生“正在加载界面”壳，不作为默认画面，也不算提速。性能/CDP 记录开关平时关闭。

## 有界缓存与同版原生 A/B

冻结 UI 源 SHA256 `7dcd5b2d41d0652bf43e0f76dab032f81f7d0b49f2373ecc4a0e6553af61559a`，loader SHA256 `495c11ffde4aa2f9003dc6e521c169767b62f6ef0df68f2c9496834ceed85d3e`。

独立拷贝现有缓存 1,912,192 bytes，当前 app-main 失效单项编译、裁剪 4 项后为 937,911 bytes。首次迁移写入 25.6ms 单列，未混入热样本。裁剪前实验文件随修改增至约 2.25MB，页面 cacheRead 跨度约 49ms；裁剪后约 21–22ms。分界实测文件读取约 0.3–0.8ms，主要成本在序列化、UTF-16/BSTR、跨进程传输和页面解析，不能归因于磁盘慢。

同一 exe、同版最终 UI、同一 warm UDF 与缓存，原生开关关闭/全开各 5 次：

| 指标（中位） | 原生开关关闭 | bg+shell+overlap |
|---|---:|---:|
| 进程入口 → WebUI 初始化 | 97.1ms | 13.2ms |
| 进程入口 → 页面稳定通知 | 576.5ms | 502.0ms |
| 进程入口 → 屏幕完整 UI 相似帧 | 727.9ms | 655.1ms |
| 窗口首次可见 → 完整 UI 相似帧 | 604.2ms | 562.6ms |
| 白帧持续 | 563.4ms | 0ms |
| 页面 loader | 60.4ms | 58.7ms |
| Riot 挂载 | 127.7ms | 128.6ms |

此 A/B 用于分离原生策略；两组均已包含页面批量更新与缓存裁剪。全开实验包含可选 shell，最终产品默认只启用 bg+overlap；未设置开关的正式默认路径确认另见 [NATIVE_AB.md](../../tests/reports/startup-r276/NATIVE_AB.md)。原生提前发起带来实际等待缩短，背景与 shell 消除白闪/提供反馈，二者不能混称提速。两组均有外部负载波动，完整范围、逐次值和帧采样在原始报告中，不以最小值替代中位数。

标准 exe 更新默认策略后，在无并行测试负载下重新采集未设置开关的 5 次 warm：进程→页面稳定 **496.8ms [488.9–651.2]**，进程→屏幕完整 UI **657.9ms [641.5–804.1]**，窗口可见→完整 UI **565.0ms**，5 次白帧均为0；loader59.8/cacheRead23.0/mount128.9ms。标准产物 SHA256 `81d18d24590d0299717a4919b66aef7b8269030a499fdea65b3ab10bc09f8cfd`。同路径显式 `0` 回退时旧原生顺序和白底恢复；非 Win98 主题初始底色、完整画面和退出冒烟通过。期间撞上全量回归的前一组默认样本仅作功能证据，不作性能证据。

原始基线到最终实验的约 799→655ms 是整轮观测变化，包含页面、缓存、原生改动及机器波动，不能把该差值全部归给某一项。

## 托盘结果与边界

连续最终组合 10 次及额外 3 次均优雅退出、收到 tray shutdown、没有强杀。主托盘按钮计数 42→42，溢出区 0；前后截图未见原先的重复图标堆积。未重启 Explorer，也未删除其它存活进程的图标。

此前按历史 HWND/uID 清理孤儿图标的返回值为 10 次成功、116 次 E_FAIL，该尝试本身不能证明全部清理成功；当前结论来自随后实际托盘截图、计数与正常退出循环。异常崩溃/外部强杀仍可能留下 Explorer 缓存图标，不把正常退出修复描述为能防止任何崩溃残留。

## 验证与复现

- `npm run test:all`：正式入口31项、缓存23项、layout38项、grid18项、theme20项、domain API/VM、batch1/2/3（15/15/14）和初始主题两主题通过。`test:all` 已接入完整 `npm test`，不再绕开缓存和样式门槛；离线 `build:ui` 修正为现存 `tools/build-ui.cjs`。
- `node tests/startup-initial-theme.cjs`：不加载应用外部 JS，验证首屏底色及正式主题反向交接，避免只测应用加载之后的颜色。
- `node tests/startup-web-profile.cjs <输出目录> 5`：Chrome+native mock，记录 Riot 公共插件更新计数、数据规模及首次切页。`ZTRAYIT_PROFILE_SOURCE_COMMIT=4273fb7` 可注入冻结组件源码对照，`ZTRAYIT_PROFILE_VARIANTS=baseline` 只测原样源码；输出含 source hashes。临时 batch/lazy 注入仅作实验，未把 lazy 作为产品实现。
- `node tests/startup-cdp-profile.cjs 9333 <输出目录>`：连接已启动的调试实例，记录 reload 的 CPU profile/桥调用；不启动 GUI，不代表进程/controller 的启动成本。调试端口默认关闭。
- 真实 exe 标准构建、启动帧、默认路径、双主题与退出证据由原生报告单列。测试前后 settings/profiles 和用户缓存按字节校验一致。

## 后续有价值的方向

目前仍有约200ms controller 创建和页面挂载/合成成本。可继续验证未访问页延迟挂载（须处理偏好恢复、草稿保留及首次切页延迟），或用稳定的本地模块 URL/虚拟主机映射减少大字符串跨桥和 Blob 导入；均未在本轮宣称实现。原生加载壳只改善等待感，不能替代这些总耗时优化。

方法参考：[Microsoft WebView2 性能建议](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/performance)、[默认背景设置](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2controller2)、[本地资源加载方式](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/working-with-local-content)、[Riot 公共 API](https://riot.js.org/api/)。
