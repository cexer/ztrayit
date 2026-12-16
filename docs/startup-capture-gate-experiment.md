# 首次显示 CapturePreview 门的独立实验设计

状态：仅源码阅读和实验设计，未实施开关、未构建、未启动实例。P0 去重保持独立；本设计不改变其产品代码、截图门或当前证据。后续代码和真实运行须分别审核。

## 当前依赖与边界

以下位置以当前工作区为准，行号用于导航；注释中历史 `ui.js` 名称不能替代当前实际的 `app-main.riot` 编排。

| 阶段 | 当前实现 | 能确认的事情 | 不能确认的事情 |
| --- | --- | --- | --- |
| 入口与模块 | `bin/ui/index.html`；`bin/ui/app-boot.js:153` 的 `startWhenReady`；`zlibs/zui-loader.js:717` | native/DOM 握手、运行时源码校验、增量编译或缓存读取、模块导入和注册完成才挂载 | 业务首屏完成、屏幕合成完成 |
| 业务数据 | `bin/ui/app.js:435` `initialize` → `getBootstrap` → `applyBootstrap` (`:357`) | 字典和选项等 bootstrap 已返回；当前还同步枚举托管窗口、活动窗口、profiles，并发布 about/logs 等事件 | 所有这些工作都是首屏必需；枚举或页面 API 的软失败必然阻止 ready |
| 首屏状态输入 | `bin/ui/components/app-main.riot:311-389` `onMounted` | 注册领域订阅后初始化；初始化时订阅因 `__ready=false` 不重复刷新；一次聚合初始 form、偏好、选项、logs/windows/shell/active/profiles/about 视图状态，设 `contentLoaded=true`，随后恢复列宽等偏好 | 隐藏页后续准备方案已经实施；不同入口导航首屏与默认 options 首屏相同 |
| 组件业务 ready | `bin/ui/zlibs/zui-components/zui-window.riot:113-179` | `showat=fullloaded`、`loaded` 输入放行；等当前实例 `document.fonts.ready` 与根内 img.decode；解除 `visibility:hidden`，读布局，然后带当前 policyId 发送 `contentReady` | 字体/图片一定成功（catch 允许继续）；CSS 背景图等一切资源均覆盖；WebView 像素已绘制或已呈现 |
| native 接受 ready | `src/ui/web_ui.cpp:1773-1833` | 检查 fullloaded 与有效 policyId；首次接受置 `m_contentReady` 并调度 redeem；重复 ready 幂等。P0 候选确认依附此处 | 普通语言 push 被确认；桌面已显示正确像素 |
| 显示前准备 | `src/ui/web_ui.cpp:509-605` `_redeemShow` | 样式、任务栏图标、P0 消费或原 pushStrings、`__reflow` 先执行；逐点 `basicValid` 复查窗口/意图/策略/退出 | `__reflow` 是视觉提交信号：当前 `app-boot.js:74` 定义为空兼容入口 |
| 当前额外门 | `src/ui/web_ui.cpp:605-680`；`src/ui/web_window.cpp:2669-2722` | fullloaded 调 CapturePreview(PNG)，消息泵等待最多 5 秒，读流；返回后重查状态，成功且非空才继续；失败走 native error shell | PNG 内容正确（当前门不解码检查白屏）；独立桌面屏幕已经 present；跨度等于纯 PNG 编码成本 |
| 真正显示 | `src/ui/web_ui.cpp:685-705`；`src/ui/web_window.cpp:2285-2298` | 最后 `basicValid` 后 `guard->show(true)` 调 ShowWindow/控制器 IsVisible，再记 redeem | redeem 时间就是首个完整可见像素时间 |

隐藏准备采用 `WebUi::_beginHiddenRender`（`web_ui.cpp:404-410`）和 `ZWebWindow2::setHiddenRender`（`web_window.cpp:2622-2641`）：宿主 HWND 隐藏而 controller 可见，允许脚本/布局推进。它与“桌面可见”不同。`WebUi::capturePreview` (`web_ui.cpp:939` 附近) 的调试抓图屏外窗口逻辑也不是上述生产 `capturePreviewBytes` 路径，不应混为生产门成本。

`app-boot.js:141-150` 的双 rAF 设置 `api.ready`、`page_stable` 和 `firstScreenMs` 只是页面诊断时标；它不驱动上述业务 `contentReady`，也不能证明隐藏 HWND 或桌面已 present。load、DOM-ready、布局读取、双 rAF、固定 sleep 均不能替代独立屏幕验收。

## 最小可逆开关（拟议，尚未实现）

只在 `_redeemShow` 已完成相同 style/push/reflow、同样通过 `basicValid`，且 `policyAtStart==FULLLOADED` 时分叉。保留现有 `startup`、pending、error、policyId、show(false)、取消、超时、shutdown 语义。两臂固定同一 P0 设置，实验期间不修改 JS ready 定义或初始输入工作量。

建议进程级测试环境变量 `ZTRAYIT_TEST_SHOW_CAPTURE_GATE=on|off`：缺省、空值、非法值全部按 on；仅明确 off 可绕过这一次生产 CapturePreview 调用。启动时记录请求值、实际模式与默认原因，不持久化到用户配置。进入 redeem 后固定本次模式，避免消息泵过程中读到不同环境状态。现有 `ZTRAYIT_TEST_CAPTURE_FAIL` 仍只用于 on 臂失败路径，不应让 off 冒充通过该失败注入。

on 保持现有 capture begin/end、非空校验和 native error shell。off 只略去 capture 与 PNG 流，不移除其前后的有效性检查；增加明确 `captureGate=bypassed-experiment` 事件，不写 capture ok，也不伪造 capture 耗时为 0。最终仍经过 `before-show` 检查。新增日志应只覆盖实验选择与必要显示边界，不加通用 seq/代际系统，不引入 JS gate。

拟修改范围：`src/ui/web_ui.cpp` 的本地开关解析、分支和时标；必要的极小纯函数离线测试；独立实验 wrapper 对该变量的显式设置、恢复及 manifest 记录。初轮不改 `web_window.cpp`、业务 JS、组件 loader、缓存协议或 P0 状态。最终具体 diff 再审。

此 off 变体只是验证“去掉额外隐藏截图等待后，现有业务 ready 是否已足够”，不是预先证明可以生产删门。当前源码未发现一个可直接替代 CapturePreview 的可靠桌面 present 确认。若实验出现灰底/不完整帧，不以 sleep/rAF/加载事件补洞并宣称解决；恢复 on，另行研究可验证的呈现方案。

## 失败退路与保护

1. 产品默认始终为 on；实验 wrapper 只给自有进程设变量，finally 恢复环境并遵守现有自有 PID、共享配置恢复及 UDF 退出规则。任何失败保留 raw/frames/manifest，不重试、不强杀、不继续组。
2. 编译/挂载失败与 `showLoadError` 保持原 error shell；pending/未业务 ready 的既有超时保护保留（当前默认 5000ms，`web_ui.cpp:414-433,483-507`）。off 不提前接受 ready，也不绕过错误策略。
3. on 的 capture 失败仍保持现有 native error shell。off 不存在可用截图失败信号，不能声称保留了同等渲染确认；这项能力的减少是待验风险。若独立屏幕验收发现灰底/空白/不完整，记实验失败并停止；外部观察器不自动操纵窗口掩盖该缺陷。
4. 保留现有对 show(false)、policy 改变、窗口销毁、卸载/退出的有效性复查，不因为 off 路径少一个消息泵而删除这些检查。错误壳不能计作“完整业务 UI”。当前保护**尚不能据此声称完整覆盖同窗口、同策略的 navigation/reload**：`web_ui.cpp:355` 的 NavigationStarting callback 只调用 `_invalidateBootstrapStrings`，不重置 `m_contentReady` 或递增 `m_showPolicyId`；`basicValid` (`:524-546`) 只检查窗口身份、visible、redeemed、策略/id 与退出条件。因此同窗口同 policy reload 可能不被该检查识别，P0 候选失效不等于旧 ready/redeem 自动取消。

同策略 reload 的 ready 失效与进行中 redeem 取消语义列为去门 A/B 的**另审前提/边界**：先给出最小复用现有入口的设计和离线证据，再决定是否可纳入真实实验。当前不修改产品，不新增 seq/代际系统，不将该项写为已经由现有保护覆盖；正式实验不能用排除一次偶发 reload 的顺利结果证明通用安全。

## 独立 A/B 与首次可见像素验收

审批顺序：本设计 → 最小产品 diff 与离线回归 → 单次安全探针授权 → 独立 on/off 范围授权。此文档不授权任何运行。P0 现有一对数据只作背景，不合并到本实验统计；CapturePreview 跨度包含排队/绘制/合成/读回/PNG，不能把它全部列为可省时间。

两臂使用固定标准 `bin/ztrayit-d.exe`，同源/产物 hash、P0 设置、尺寸/DPI/主题/语言/数据与采样条件；缓存与 UDF 冷热作为不同组明确列出。同组复用预热后的同 suffix/UDF/cache，保留 hit 证据；每组 prime 单列。顺序、样本量及冷暖组合由后续审核指定，本设计不追加矩阵。低 CPU 节流只叫模拟。

复用已审 sampler 的 prepare-ready → launchRequest → OS Process.StartTime → native WinMain → Bind/firstPoll 握手。仅绑定自己的 PID/窗口，不捕其它应用。保留原值、时钟校验与创建到首次轮询未知跨度；tFinalLike 用 CSV 原值精算，分别报 OS 创建→候选、native WinMain→候选，不能用请求或 samplerReady 代替起点。

现有 helper `Test-PixelGate` (`tests/startup-whitescreen-real.ps1:612-623`) 的必要门继续保留：valid=1、fg=1、visible/found、有效时间/尺寸、非白、纹理与最终相似阈值。它只能给出“最终相似候选”：sampler 取末个有效前台签名作为 final，最终图本身可能错误，所以此门单独不足以证明完整业务首屏。

现有 sampler 的每轮内存记录包含采样签名，CSV 持久化时间/有效性/颜色/纹理/最终差异等指标；**没有逐帧持久化全部原始像素或签名**。`startup-whitescreen-real.ps1:295-317` 只在白屏、白后非白、有限间隔及 shell 特征等条件触发保存少量 PNG，`:370-375` 另抓 final。因此当前 CSV 与特征图不足以人工核验每个过渡帧；下列逐帧独立视觉验收是后续要求，尚不能用现有留证能力宣称已满足。

真实去门实验前须另审最小 sampler 留帧方案：仅从已绑定自有 PID 的 valid/fg 窗口采样，在启动过渡的有界时间与内存预算内保留与指标**同次取样**的原始像素，停止后再编码落盘，建立 frame ID/时间/尺寸/hash 到 CSV 的对应；不在热采样循环逐帧同步 PNG 编码。预算耗尽、丢帧、尺寸变化和采样空档显式留证并标未知。需要离线验证边界与失败落盘，并评估采样扰动后再授权；本轮不修改 sampler 或宣称该方案已实现。仅稀疏特征图仍可辅助检查，不能替代未保存的过渡帧。

独立验收要求：

- 先人工审核基线与变体最终原始 PNG 的内容、布局尺寸、语言/主题、控件和初始选择；同场景解码后比较 RGB，并报告差异区域/动态内容，不能仅比较文件 hash 或 raw-band 阈值。
- 从首次真实可见的有效 fg 帧开始审核原始屏幕帧，标注灰/白/背景、缺文字/控件、错尺寸、错误壳和完整 UI。第一张与**经审核正确**最终图相似的有效帧才是候选，并检查随后连续有效帧未退化；不得用本进程 CapturePreview 输出作独立视觉裁判。
- 记录最后一个有效不完整帧与首个有效完整候选帧形成的区间；若缺前一帧则只报上界/未知。valid=0、fg=0、遮挡、未采到和采样空档均为未知，不能记 0ms 灰屏，也不能声称区间内从未露灰。
- 完整像素与可操作分开：后续获准的独立交互用已有组件/页面入口确认首屏控件响应、首次切页和 native 导航意图；这会影响时序，应在专门交互样本做，不能让启动计时混入点击后重绘。
- 任一最终图错误、无有效前台候选、时钟/隔离/退出/恢复失败都使该组失败。必须先保留证据，再停止；不得以较短日志跨度覆盖视觉失败。

报告至少分列：模式、P0固定值、source/exe/UI/cache hash、cache hit、UDF冷暖、ready/创建/native/Bind/firstPoll原值、capture跨度（off为未执行）、首次可见有效帧、审核后完整候选时标及两个跨度、未知区间、交互结果、CPU/内存（若授权采集）、退出与恢复。只有达到后续授权样本量才讨论 P50/P95；单对只描述观察。

## 离线验证与未证实项

后续最小 diff 的离线回归须覆盖：默认/非法值为 on、仅明确 off 分叉；on 的 capture失败保持 error shell；off 无 capture ok/假耗时；两臂同样保留 before-show 与取消/策略/错误/退出检查；startup 不受开关影响。复用阶段0 parser/C#、时钟绑定、suffix、退出、像素与 wrapper 门回归；这些只能证明入口和分支约束，不能验收真实呈现。

当前未证实：移除 capture 后 controller 已有可显示 surface 的概率和冷暖差异；ShowWindow 与 controller IsVisible 的顺序是否暴露背景；首次窗口尺寸/DPI与已排版内容的一致性；字体/图片失败是否产生错误但“ready”的首屏；同窗口同策略 navigation/reload 是否可能沿用旧 ready 或继续进行中的 redeem（见另审前提）；编译期间 native 导航意图与异步错误是否改变最终首屏；不同 WebView2/驱动/机器下的行为；CapturePreview 的各成本组成。任何结论需真实独立屏幕证据，不能从源码或单对 P0 数据外推。
