# 启动优化阶段0：安全入口与最小P0（待蓝药丸审核）

2026-12-15。仅交设计、实际文件和离线证据；尚未启动ztrayit、未跑性能矩阵，未链接或替换标准exe。阶段2/3未实施。本阶段工作区保持未提交，审核意见合入后独立提交。

## 现场与关键路径

分支declarative-ce，HEAD=87a8a3dabaadb28e91e7bab7b736bbbaa2a326ab。接手现场原件与tracked.diff保存在tmp/stage0-backup-20261215-150339。已恢复app.js/index.html仅空白差异，其他工作未丢弃。

当前标准bin/ztrayit-d.exe仍为未审实验产物，SHA256=342e2e9c72dc2a6af783ba08b6d2a0e78f0cc0c83922a3374e7bb164a6fd92b2，不作已审基线。已审showat产物SHA256=fff1e925259da593c313b9230d7ec9c84b964f48cecfafc02386bee4858d3a57，来源见tests/reports/startup-r276-showat/SHOWAT.md。未复原/覆盖当前exe。

保留顺序：策略声明→bootstrap提供数据→页面应用并有效contentReady→兑现前样式/图标→语言准备→reflow→CapturePreview→复核取消/策略/退出→显示。仅语言准备处可消费一次已确认候选；隐藏截图门完整保留。DOM-ready、双rAF不作真实呈现证据。158ms CapturePreview跨度包括排队/绘制合成/读回/PNG，不解释为纯编码或承诺全部可省。

## P0最小状态表

|事件|候选|确认|消费/行为|
|---|---|---|---|
|初始化|无|否|未消费，默认开关关闭|
|getBootstrap|先清旧候选；未显示/未ready/未消费且已注册原生导航监听时，存语言、完整map、现有policyId|否|不确认普通push成功|
|有效首次contentReady|同policy候选保留|是|不递增任何文档代际|
|重复有效ready|不变|不变|幂等|
|错误policy/无效ready|不变|不变|沿用既有拒绝路径|
|首次兑现|需候选、确认、当前policy、当前语言与完整map精确相等|不新增确认|ZTRAYIT_P0_DEDUP=1时先消费，再跳过这一次push|
|语言/字典不同|清候选|否|原push链路|
|普通push/force push|清候选|否|始终原链路，无排队/同步成功推断|
|真实NavigationStarting/策略变化/错误策略|清候选|否|不跨文档或策略复用|
|首次实际显示/错误壳|清候选|否|封闭后续重新候选资格|

无JS gate、入口改造、通用seq或截断哈希；保留std::map精确比较。新增原生导航监听只提供失效点；注册失败不建立候选。候选遗漏仅损失优化，回原链路。首次bootstrap若早于策略声明也保守失效，不补造确认。

## 文件与安全入口

- src/ui/web_ui.cpp/.h：上述候选、确认、消费与首次兑现调用。
- src/ui/web_window.cpp/.h：NavigationStarting回调注册/注销；可观测注册状态；记录native实际suffix/UDF。
- tests/startup-whitescreen-real.ps1：复用原采样器/隔离缓存/字节备份，修StrictExit和落盘顺序；保持原LF。
- tests/p0-harness.ps1：薄wrapper；默认Probe仅一次正常启动退出。Matrix显式参数，预热一次、测量两臂均ReuseWarm并交错。
- tests/stage0-offline.ps1：解析脚本、编译内嵌C#但不启动采样器，真实退出函数的故障回归和suffix边界断言。

固定exe路径，禁止另名启动。开始与每例启动前检查标准进程；遇占用中止，不终止用户进程。只从本例owner/raw/manifest读取PID/时序、按本PID匹配日志。消息退出仅WM_APP+32，发送前再核对消息窗当前PID；必须本PID shutdown日志、ExitCode=0和进程真退出。超时不强杀、不打印force-killed；UDF残留不自动Force。先落raw与runs后抛错停组；活进程/UDF存在则restore.txt写RESTORE_DEFERRED，保留备份且不覆写共享配置。禁止扫托盘/重启Explorer。配置恢复后逐项校验hash。

隔离ID默认24字符，参数上限28；warm后缀4字符，cold最多c120（样本数限制100）。离线断言所有最终suffix符合native的[A-Za-z0-9_-]{1,32}。本PID日志必须恰好匹配实际“[ZTtest] isolation suffix=… udf=…”与预期；缺失/错配则probe失败，不凭环境变量声称隔离成功。旧实验exe缺少该新增日志时会失败，必须先审核、确认无实例占用并按审核方案构建标准路径产物，不能直接启动现有实验exe。

记录启动前后源文件/产物hash、helper manifest、配置/UI源hash、每例隔离cache前后hash、真实cacheHits/cacheStatus、UDF路径/文件数/字节数。两臂同一路径和连续预热状态，不声称UDF每字节不变。valid=1且fg=1的成功读回帧才能用；未采到/遮挡/读回失败均未知，指标用-1或unknown，不能把采样间隙当无白屏。final-like仅像素相似，不冒充正确可操作首屏。

## 放行顺序与实验矩阵（尚未执行）

1. 蓝药丸先审本设计、脚本入口及P0实际diff。
2. 只放行一例Probe：按已审来源构建/更换固定路径标准产物前核对占用；验证实际suffix/UDF、原始帧、正常退出、配置恢复。任何失败先保存证据，停在此处。
3. 再审探针证据，另外放行P0 off/on独立对照。相同来源和相同产物，以env开关区分；预热一次后两臂ReuseWarm，先小样本功能验证，再议定足够样本统计P50/P95。
4. 后续完整矩阵分列基线/变体 × UI冷/热 × UDF冷/热。首个正确可操作画面、首次切页、CPU、内存、P50/P95分别报告。提前切页、语言/同语言字典变化、force、重复ready、策略改变、重载/取消/错误回退另列功能对照。当前wrapper只实现热/热P0和单次Probe，其余需另审扩展，不能把已实现热/热当完整矩阵。
5. 目标2：首屏只做必要工作，完整显示后主动低优先级分批准备其余页的数据/组件/正确尺寸布局与渲染；早点击提优先级复用同任务，保留状态/草稿/偏好/语言/主题/卸载/编译期间导航。目标3：稳定模块＋轻manifest，保留自动增量编译、严格校验、随UI发布缓存；V8缓存须另证。均分阶段设计、独立提交、审后实测，本轮不混改。

低CPU节流只能标模拟，不能称低端真机。隐藏截图门研究与P0分开，不以一次正常退出或编译通过证明启动优化收益。

## 已验证及边界

- powershell -NoProfile -File tests/stage0-offline.ps1：通过脚本解析、内嵌C#编译、4例退出回归（已退出缺shutdown、晚到shutdown、仍活着超时不强杀、外PID日志排除）及最终suffix长度/字符边界。
- MSBuild /t:ClCompile，IntDir/OutDir均tmp/stage0-obj：离线编译通过，未链接。日志tmp/stage0-compile.log；存在web_window.cpp既有编码C4819警告，未做无关BOM转换。
- 标准exe hash未改变；尚无本改动的正常退出、真实WebView首屏或性能验收。
## 复审补充：像素必要门与回调生命周期

Probe/Matrix每例现要求pixelGate=true：至少一个valid=1、fg=1、visible/found=1、尺寸有效、像素非单色且非纯白、与最终签名相近的候选帧；其tMs/epochMs须有限且与采样起点相容，tFinalLike必须有限、非负并位于采样范围内。空采样、遮挡、读回失败、缺时序不能成功；仍先落raw/runs再停组。这是完整UI候选帧门，真正语义正确/可操作仍须看原始截图与交互验收，不由相似度单独证明。

wrapper对单例Probe/预热例及每个测量例均显式读取runs，要求failed=false、verifyOk、exitGraceful、exitTrayShutdown、isolationOk、pixelGate、udfGone全部通过后才允许completed，字段缺失亦拒绝。

NavigationStarting只在registered时注销并置false，销毁时清callback；WebUi shutdown在close之前先清捕获this的导航callback。

离线回归追加6例像素门（有效候选、无帧、遮挡、无效读回、NaN帧时间、NaN汇总时间），以及wrapper有效记录/逐项缺门拒绝。均已通过；没有启动ztrayit。脚本LF及native原BOM/行尾保持，格式核对记录tmp/stage0-format.json。