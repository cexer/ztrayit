# 正式入口：运行时按需编译 + 持久缓存（2026-12-15）

## 1. 目录与分层（当前正式布局）

```
bin/ui/
  index.html                    正式入口（唯一）
  app.js                        业务领域层（ZAPP）
  app-boot.js                   业务启动：等待 onAllReady + UI loader ready 后 mount；错误显示/延迟原生调用 flush
  components/app-main.riot      业务组件（仅此 1 个，与 ZUI 库分离）
  zlibs/
    zi18n.js                    多语言
    znative.js                  独立原生能力层：纯通信/握手/延迟调用队列 + 平台 provider（无窗口 DOM/字形/Riot 依赖）
    zui-loader.js               ZUI 运行时编译/缓存加载器封装（通过注入 provider 使用平台能力，不引用 Riot 源码路径之外的业务）
    zui-components/*.riot       通用 ZUI 组件（39 个 zui-*.riot；r273 新增 zui-formgrid）
    zui.css / zuidefault.css / zui98.css / zui-LICENSE.txt
    riot/
      riot.runtime.js           官方 Riot v10.1.7 runtime-only（主页面唯一加载的 runtime）
      riot.compiler.js          官方完整 runtime+compiler（仅缺失/失效组件时由 native 读取并交 Blob Worker）
      LICENSE                   Riot MIT License
tools/build-ui.cjs              可选离线预编译工具（仅用于 tests/ui-next demo/批次测试，不是正式入口兜底）
tests/ui-next/                  demo html/boot/css/demo-components/预编译 dist 与 batch1/2/3-check 测试
```
旧位置 `bin/ui/next/`、`bin/ui/vendor/`、`next/bridge.js`、`next/ui-loader.js`、`next/app-boot.js`、`next/riot.runtime.js`、`next/components` 已移除（历史 Git 保留）。

正式入口脚本顺序（`index.html`）：
`zlibs/zi18n.js` → `zlibs/znative.js` → `app.js` → `zlibs/riot/riot.runtime.js` → `zlibs/zui-loader.js` → `app-boot.js`。
不加载 dist、不加载 `riot.compiler.js`（编译器永不作为主页面 script 加载）。

## 2. 运行时编译/缓存实现

- **编译器**：官方 `riot.compileFromString(source, {})`（`zlibs/riot/riot.compiler.js`）。仅在存在缓存缺失/失效组件时：native `uiReadCompiler` 读取固定文件 → 主页面构造 Blob → Blob Worker 中拼接官方源码并编译 → 只返回 `{tagName, code, error}`。主页面 `window.riot` 始终是 `riot.runtime.js`，注册表不被 full bundle 覆盖。
- **注册**：官方输出为标准 ESM `export default {...}`，主页面用 Blob URL `import()` 得到组件对象后 `riot.register(tagName, component)`；缓存命中模块与本次新编译模块在同一阶段统一注册。
- **源码读取**：native `uiReadSources` 固定读取 `ui/zlibs/zui-components/*.riot`（仅 `zui-*.riot`）和 `ui/components/*.riot`（业务）；严格文件名白名单、固定目录、UTF-8 严格解码（拒 NUL/非法 UTF-8）、每文件内容 MD5；返回 `id` 路径身份（如 `zlibs/zui-components/zui-button.riot`、`components/app-main.riot`）。
- **缓存键**：`CACHE_NAMESPACE | CACHE_FORMAT | riot.version | runtimeFingerprint | compilerFingerprint | sourceId | sourceHash`。
  - 当前 `CACHE_NAMESPACE = "ztrayit-ui-zui-v4"`、`CACHE_FORMAT = 4`、缓存文件 `components-cache-v4.json`。
  - `runtimeFingerprint` = `zlibs/riot/riot.runtime.js` 字节 MD5；`compilerFingerprint` = `zlibs/riot/riot.compiler.js` 字节 MD5（native 读取计算，不在渲染进程加载/执行编译器）。
  - 每个组件条目保存 `id/name/tagName/key/sourceHash/code/codeHash`；`code` 为官方编译 ESM 代码，`codeHash` 为对 `code` **完整 UTF-8 字节**计算的 CRC32（修复早期仅取 charCode 低 8 位导致中文高字节变化碰撞的问题）。
  - 同一 `sourceId` 的旧源码版本条目保留在缓存中：单源修改仅重编译该 1 项；改回原源码可直接命中旧条目（compile=0）。
- **缓存目录**：默认随发布目录 `<exe目录>\ui\cache`（如 `bin/ui/cache/components-cache-v4.json`），复制 `ui` 目录即可分发复用；测试用进程环境变量 `ZTRAYIT_UI_CACHE_DIR` 仍可覆盖隔离；与 `bin/settings/settings.xml`、`profiles.xml` 分开。默认目录写失败时明确报告 `cachePersisted=false/cacheWriteError`，不静默换目录。
- **原子落盘**：native `uiCacheWrite` 写同目录临时文件 → `FlushFileBuffers` → `MoveFileExW(REPLACE_EXISTING|WRITE_THROUGH)`；失败返回 `{ok:false,error}`，loader 记录 `cachePersisted=false/cacheWriteError`、warning 与 `[ZTui] cache_write_failed` 日志，UI 继续运行。
- **缓存恢复/失效**：缺失/JSON 损坏/UTF-8 非法/namespace 不符/format 不符/runtime 或 compiler 指纹不符 → 视为失效重编译并修复缓存；单条代码 CRC 不符、合法 ESM 但导出 tag 与源文件身份不符、模块导入失败 → 仅该项重编译。源码本身错 tag（编译 tagName != 文件名 tag）或语法错直接报对应文件/错误，不挂载、不回退 dist、不写缓存、不循环重试。
- **Provider 注入**：loader 通过 `window.__ztUiProvider`（浏览器测试 mock）或 `ZNative.createUiProvider()`（`zlibs/znative.js` 包装 `uiReadSources/uiReadCompiler/uiCacheRead/uiCacheWrite/pageLog`）使用平台能力；loader 不直接调用 `callNative`。
- **就绪/挂载门槛与意图队列**：`znative` 的 `onAllReady`（DOMContentLoaded + `onNativeReady`）到来后启动 loader；`app-boot.js` 只有在 `onAllReady` 且 loader `ready`（40 组件已注册）后才 `riot.mount`。app-boot 将 `defineJsCall` 原生调用设为 app-ready 前延迟队列（`__ztSetAppReady(false)`）；编译等待期间到达的 `onSwitchPage`/`onOpenProfile` 等按序入队，mount 完成后统一重放；`__setPage`/`__pickFirstProfile` 同样延迟到 app-ready。失败时 `#app` 显示 `ZTrayIt UI failed to load:` + 文件/错误，`window.__ztrayit.errors`/`loadError`/`__ztUiLoader.error` 可观察。
- **窗口最小尺寸声明**：`zui-window` 以公共属性 `minsize="WxH"`（产品 `app-main` 声明 `minsize="880x660"`）解析并同步 native `windowCommand setMinMaxSize`，动态 props 更新生效；非法/清除值忽略不发送（正 safe integer 且 ≤ 原生 int 上限）。原生 `web_ui.cpp` 初始化仅保留启动安全默认 `setMinMaxSize(880, 660, 0, 0)`，后续由组件声明同步。`app_config` 主窗口最小约束同步为 880x660。
- **受控测试实例后缀**：环境变量 `ZTRAYIT_TEST_INSTANCE_SUFFIX`（仅 `[A-Za-z0-9_-]{1,32}` 生效）在测试时隔离单实例 mutex、消息窗口类名与 WebView2 用户数据目录；未设置时正常单实例激活协议完全不变。
- **正常启动自动显示主窗口**：`src/app/trayit_app.cpp` `initialize()` 每次正常启动都 `showMainWindow(true)`（不再仅首启/托盘激活），避免隐藏窗口影响 rAF/编译完成。

## 3. 自动化验收

- `node tests/app-entry.cjs`：31/31 通过（两主题×五页真实交互、偏好/布局/状态保留、正式入口边界=6 个脚本、无 old next/vendor、mock provider 首轮编译 40 + 次轮命中）。
- `node tests/ui-runtime-cache.cjs`：19/19 通过（Cold 40 compile / Warm 40 hit+compile0+不读编译器 / dist 移除冷编译 / 单源 edit compile1+revert hit40 / 编译器指纹变化全失效 / format & namespace mismatch / corrupt JSON / 缓存代码校验和、合法 ESM 错 tag、错误校验和、非法 ESM → 只重编译该项 / 中文高字节 Unicode 缓存损坏 / 源码错 tag 与语法错显示文件错误且不挂载 / 写失败可运行且缓存未落盘 / 编译期间原生导航意图延迟重放 / znative 无 DOM+Riot 独立加载 / 通用组件无业务/native/路径引用）。
- `node tests/ui-layout-tips.cjs`：38/38 通过（两主题×中英文×880x660：选项左组 auto/distribute=between、runtime fill 底边对齐、About fill 伸展帮助框、组间距、shell 列表高度与窗口表视口、zui-formgrid 共享 max-content 标签列/label.control/唯一 id/动态 rowgap-colgap、rangecell flex 与真实命中、15 options/25 flags(含 setAttrsOnStart 别名)/profile/runtime/tabs/grid/menu tips 与语言切换、zui-window minsize 动态/非法/清除/双窗口独立、1000x720 布局对齐）。
- `node tests/ui-grid-contract.cjs`：18/18 通过（两主题：默认百分比列填满；持久化像素列基础值保留+末列补齐+变宽变窄回基线+overflow 横滚+reset；默认声明 px/百分比总和<100/混合前列保持基值；真实鼠标拖拽单次回调、实际 clamped 位移回算末列、末列到 min 后再溢出；隐藏转显示/竖滚动条可用宽；两实例隔离与卸载清理）。
- `node tests/ui-align-theme.cjs`：20/20 通过（两主题×中英文：activewin/logs toolbar 交叉轴中心与 auto 高度容纳；check label/input/文字墨迹中心对齐；全五页图标/纯文字/确认/表格行/列表删除按钮墨迹中心 ±0.5px 与一致高度；按下前中后几何/墨迹/倒角/active 背景及单次点击；disabled 语义；默认主题 tabs 可读对比度与 hover/active、classic 保留；default listbox ul 无缩进/UA margin 且 classic 保持 1px/11px；880x660 英文多行 checkbox 换行不裁切；组内 legend 留白新基准（标题文字下沿→首行/内容 union、无负 margin 压标题、spacing 0/6/12/18 独立 inset 恒 8px、无 legend padding8/8）；配置编辑器 footer 沉底/上部独立滚动/短内容空白伸展/空态草稿/左右 listbox 与 footer 底对齐；菜单 label+check bool 与固定 gutter checked/unchecked 文字 x 不变）。
- `powershell -NoProfile -ExecutionPolicy Bypass -File tests/ui-cache-copy-real.ps1 -ExePath <exe>`：3/3 通过（见 4.3）。
- `node tests/ui-next/batch1-check.cjs` 15/15、`batch2-check.cjs` 15/15、`batch3-check.cjs` 14/14；`domain-api.cjs`、`domain-vm.cjs` 通过（`npm test` 全通过）。

## 4. 真实 WebView2 验收与冷/热计时

> 4.1/4.2 为 round272（39 组件）真实基线；round273 新增 `zui-formgrid` 后当前组件数为 40，默认缓存迁至 `<exe目录>\ui\cache` 的隔离复制目录发布缓存验收见 4.3。

采集：`powershell -NoProfile -ExecutionPolicy Bypass -File tests/ui-cache-real.ps1 -ColdSamples 5 -WarmSamples 5 -OutDir tests/reports/ui-cache-real-2026-12-15`
统计：`node tests/ui-cache-real-report.cjs tests/reports/ui-cache-real-2026-12-15`（`--json` 可输出 JSON）
卸载隔离测试：`powershell -NoProfile -ExecutionPolicy Bypass -File tests/ui-uninstall-real.ps1`（结果在同目录 `uninstall-real.txt`）

定义：每次均为新应用进程；样本间等待本应用 `msedgewebview2.exe` 子进程退出；**冷样本**每次删除隔离缓存文件 `components-cache-v4.json`（重编译 39），**热样本**复用同一缓存文件（39 命中）；不清 WebView2 用户数据/OS 缓存，不是系统冷启动。所有样本未发送任何窗口激活消息（自动显示），`VISIBLE_AFTER_SHOW` / `VISIBLE_FINAL` 均通过 `IsWindowVisible`/`IsIconic` 实测，5 冷 + 5 热全部 `visible=True iconic=False`。

### 4.1 场景验收（tests/reports/ui-cache-real-2026-12-15，全部 true）

| 场景 | 结果 |
|---|---|
| cold-1..5 | 每次 compiled=39, hits=0, compilerRequested=true, cacheStatus=missing, cachePersisted=true, ready=true, errors=[], visible=True iconic=False |
| warm-1..5 | 每次 mode=cache-hit, hits=39, compiled=0, compilerRequested=false, compilerLoaded=false, 原生无 `ui_compiler_read_native` 标记（未请求编译器）, ready=true, visible=True iconic=False |
| edit-one / revert-one | 改 `zui-button.riot` 1 个源：partial-compile hits=38 compiled=1（仅 zui-button）；改回：cache-hit hits=39 compiled=0 未请求编译器 |
| compiler-changed | 临时追加 `riot.compiler.js` 指纹变化：fingerprint-mismatch，全量 compiled=39，重写缓存 |
| format-old / namespace-old | 缓存元数据 format/namespace 不符：重编译 39 并修复为新格式/命名空间 |
| broken-json | 缓存 JSON 损坏：corrupt-json，重编译 39 并重写有效缓存 |
| wrong-tag（缓存代码被改坏，校验和不符） | 仅 zui-button 重编译（hits=38, compiled=1） |
| unicode-corrupt（zui-listbox 编译代码“删除”→“匠除”，旧低 8 位 CRC 碰撞场景） | 完整 UTF-8 CRC 检测出差异，仅 zui-listbox 重编译（hits=38, compiled=1） |
| write-fail（缓存目录父路径为普通文件） | UI 正常 mount（ready=true, compiled=39），`cachePersisted=false`，`cacheWriteError="cannot create cache directory: ..."`, 无缓存文件 |
| source-wrong-tag（源码 tag 改为 wrong-tag） | 不挂载；错误含 `zlibs/zui-components/zui-button.riot` 与 `compiled tag name 'wrong-tag' does not match source file identity 'zui-button'` |
| source-syntax-error（源码表达式语法错） | 不挂载；错误含 `zlibs/zui-components/zui-button.riot` 与 `Component compile failed ... Unexpected character }` |
| unicode-cold / unicode-warm（缓存目录含中文 `界面缓存测试`） | 冷编译 39 落盘成功；热命中 39/compiled=0；缓存路径为真实中文路径 |
| dist-removed（移动 `tests/ui-next/dist`） | 冷启动仍编译 39 并 mount（不依赖预编译产物） |
| multi-instance | 第二个进程退出（`Another instance already running` 并 post WM_APP+12），第一实例存活、窗口 visible=True iconic=False、缓存 SHA256 不变 |
| uninstall（隔离副本，真实 UIA 点击卸载→确定） | 日志 `Uninstall: removed 2 settings files`，隔离副本 settings.xml/profiles.xml 立即删除，真实用户配置哈希不变；独立 ui-cache 目录不被删除（运行中的副本随后按内存配置重新保存 settings.xml，属既有行为，未改动） |

### 4.2 冷/热分段耗时（真实 WebView2，5 样本中位数 [min,max]，ms）

| 阶段 | 冷（无缓存，编译 39） | 热（39 命中） |
|---|---:|---:|
| 源码校验：provider readSources（源读取+MD5+compiler/runtime MD5） | 9.8 [9.5,10.6] | 9.9 [9.7,10.3] |
| 源码键校验（JS） | 0.2 [0.2,0.3] | 0.2 [0.1,0.3] |
| 源码校验合计 ui_start→ui_sources_verified_done | 10.1 [9.7,10.9] | 10.0 [9.9,10.6] |
| 缓存读取（native JSON read） | 0.4 [0.4,0.5] | 13.1 [12.6,13.9] |
| 缓存校验（parse/meta/entry 校验） | 0.0 | 4.4 [4.2,4.7] |
| 缓存命中模块导入（Blob ESM import） | 0.0 | 16.1 [15.1,17.1] |
| 缓存写入（原子写） | 16.1 [15.9,16.2] | 0.0（写跳过） |
| 编译器读取（native text read） | 29.8 [28.7,31.1] | 0.0（未请求） |
| 编译器 Worker 加载（worker ready） | 22.9 [21.8,24.0] | 0.0 |
| 编译器加载合计（read+worker） | 52.7 [51.8,53.1] | 0.0 |
| 编译（39 组件 compileFromString） | 277.5 [274.2,285.3] | 0.0 |
| 编译产物模块导入 | 17.9 [17.5,18.9] | 0.0 |
| 注册（39 项 riot.register） | 2.3 [2.0,2.5] | 2.1 [2.1,2.2] |
| 挂载（riot_mount_start→riot_mount_end / perf.mountMs） | 143.4 [140.7,161.7] | 156.4 [154.3,552]（1 个离群值，中位 156.4） |
| loader 总计（ui_start→ui_ready） | 377.2 [373.9,387.0] | 46.2 [45.3,48.8] |
| UI ready→page_stable（双 rAF） | 149.2 [147.1,169.7] | 179.6 [172.5,564.2] |
| page_stable（距文档 timeOrigin） | 588.8 [587.8,609.7] | 293.4 [280.9,680.4] |
| 原生 process_start→page_stable_received | 858.26 [854.16,883.01] | 564.47 [549.23,938.28] |

- 热命中路径无编译器读取/Worker/编译/缓存写入成本；`loader 总计` 46.2ms（冷 377.2ms），原生进程到页面稳定中位 564.5ms（冷 858.3ms）。
- 挂载阶段包含 Riot mount、app-main onMounted、bootstrap 原生数据调用与组件渲染；`ui_ready→page_stable` 包含挂载 + 双 rAF。
- 编译期单列：构建期组件预编译仍可用 `node tools/build-ui.cjs`（可选离线工具，中位参考见改造前 872ms Node 进程测量）；运行时冷编译在 WebView2 Blob Worker 中完成（上表 277.5ms 中位），两者不混入热启动成本。改造前预编译入口基线报告保留在 `docs/zh_CN/real_perf_report.md`。
- 真实 DPI/缩放模拟报告仍见 `docs/zh_CN/dpi_perf_summary.md`（蓝药丸维护）与 `docs/zh_CN/real_perf_report.md`（改造前基线）。

### 4.3 发布目录默认缓存验收（round273，无环境覆盖，复制目录 A→B）

脚本：`powershell -NoProfile -ExecutionPolicy Bypass -File tests/ui-cache-copy-real.ps1`（默认使用标准 `bin/ztrayit-d.exe`；本轮用户运行实例持续运行不打断，标准 exe 已通过同目录可逆重命名备份 `bin/ztrayit-d.exe.r272-backup` 后替换为经同源校验的 r273 产物，运行中实例在下次完全退出重启后使用新 exe；报告 `tests/reports/ui-cache-copy-r273/copy-real.txt`）。隔离复制运行时子集（exe + WebView2Loader64.dll + lang + ui + trayit.std）到临时 A/B/C，全程不使用 `ZTRAYIT_UI_CACHE_DIR`，仅用受控 `ZTRAYIT_TEST_INSTANCE_SUFFIX` 隔离测试实例：

| 场景 | 结果 |
|---|---|
| A 冷启动（新目录、无缓存、无缓存环境覆盖） | `mode=compiled, compiledCount=40, cacheHits=0, compilerRequested=true, cachePersisted=true`，默认缓存路径 `A/ui/cache/components-cache-v4.json`，文件存在 |
| A 复制到 B（保留 `B/ui/cache`，新进程，无缓存环境覆盖） | `mode=cache-hit, cacheHits=40, compiledCount=0, compilerRequested=false`，默认路径 `B/ui/cache/components-cache-v4.json`，无 `ui_compiler_read_native` 标记，缓存文件 SHA256 未变且与 A 一致 |
| C 默认 `ui/cache` 被普通文件阻挡（写失败） | UI 仍 ready（`compiledCount=40`），`cachePersisted=false`，`cacheWriteError="cannot create cache directory: ...\C\ui\cache"`，路径仍指向 `C/ui/cache`，不静默换目录 |

最小尺寸声明真机（`tests/ui-minsize-real.ps1`，默认使用标准 `bin/ztrayit-d.exe`，隔离副本 D + 受控 suffix，报告 `tests/reports/ui-minsize-r273/minsize-real.txt`）：副本保持原生 exe 不变，`app-main` 声明 `minsize="880x660"` 时 `SetWindowPos(600x500)` 实测被钳制到 `880x660`；仅修改副本 `ui/components/app-main.riot` 为 `minsize="920x700"`（不改 C++、同一 exe SHA256）后独立进程重启，同样请求 `600x500` 实测钳制到 `920x700`，证明约束来自组件声明同步而非仅原生常量。

### 4.4 布局/提示实测摘要（round273）

- 两主题中英文 880x660/1000x720：`option-top size="auto"`；左侧 `option-checks` 两组保持 `size="auto"` 内容高度并 `distribute="between"`（右侧更高时多余只进间隙、组不撑大）；runtime group `spacing="6" size="fill"` 填满同排并底边对齐左侧第二组（实测 bottom 245/289/280/301 精确相等）；`about-section size="fill"` 占满页面剩余高度（About bottom == option-layout bottom 626/638）且帮助框随剩余高度伸展；工具条按钮全部在组内、About 不覆盖选项、`option-layout` 可纵向滚动。
- `zui-grid`（r274）：默认百分比列/持久化像素列/默认声明 px 或百分比总和<100 在总和不足宿主内容视口时仅最后一列补满（rightGap=0，前列保持基值），`getColWidths` 保留基础宽度，容器变宽/变窄/隐藏转显示自动重算且不触发 resize 回调；溢出自定义宽度（如 1500/1300）保留横向滚动（classic `table max-width:none` 不压缩）；真实鼠标拖拽一次回调一次，目标列 clamped 实际位移回算末列避免假溢出；两实例隔离与卸载清理通过。
- 控件对齐/默认主题（r275）：`zui-button` 统一 inline-flex/字体/行高，默认主题按钮高度 27px、图标/纯文字/确认/表格行/列表删除按钮墨迹中心 ±0.5px（classic 仍 23px 且按下倒角/禁用语义保留）；`zui-toolbar` 交叉轴 center，windows/activewin 固定 23 轨道改内容高度 auto（default 27/classic 23）；`zui-checkrow-label` center + checkbox 垂直 margin 0 + span/opttext line-height normal，activewin/logs check 与其 input/按钮中心一致；默认主题非活动 tabs 可读（#525b69，hover/active 明确）、profiles listbox 实际 ul reset（无40px缩进/UA margin，classic padding1/margin11 不变）；英文多行 checkbox 保持换行不裁切。
- `zui-formgrid`：共享 `max-content` 标签列（基础组中文标签 44px，英文 70.2px；输入列随可用宽度填满）、`label.control` 均指向真实 input（图标复合行指向内部 `profile-icon-path`）、字段 id 唯一；动态 `rowgap/colgap`（父 props 修改 12/14 → 清除内联恢复默认 → 恢复 3/6）生效。
- `zui-rangecell`：slider flex 铺满可用宽，数值槽固定 24px，间距 12px，右端贴近容器内缘；滚动到可视区后真实鼠标点击命中 `#profile-transparency` 并聚焦。
- hover tip：15 options、25 flags（`setAttrsOnStart` → `tip.set-attributes-on-start`）、profile 基础/数值输入、runtime 控件、tabs、grid 表头/截断单元格/按钮/checkbox、右键菜单均有 translated title，非原始 `tip.*` 键；切换中英文后实时更新。
- `zui-window minsize`：产品声明 `minsize="880x660"`（移除旧 `min-width/min-height`），挂载与动态 props 更新同步 native `setMinMaxSize`；非法/清除值（Infinity/超长数字/越 int32/0/非数字/空）不发送调用，无 NaN/错误尺寸；两窗口实例状态互不影响。

## 5. 实际边界/未覆盖

- 缓存键/校验和为损坏与版本错配检测，不是安全签名；本地可写用户目录中的恶意代码篡改不在威胁模型内。
- 仅验证当前 Windows/WebView2 158 与 Chrome；未覆盖旧浏览器（无 Blob ESM import/Worker 时 loader 会显式报错，不静默回退 dist）。
- 冷样本仅清隔离 UI 缓存文件，不清 WebView2 用户数据/OS 文件缓存，非系统冷启动。
- 真实启动为正常自动显示主窗口；未在真实托盘隐藏恢复路径下重复整套验收。
- 真实卸载回归在隔离副本验证了按钮→确认→删除隔离 settings/profiles；未对真实用户配置执行破坏性卸载。
