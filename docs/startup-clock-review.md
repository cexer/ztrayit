# 阶段0时钟与采样器准备修正（待审，不授权新运行）

基于源码检查点0a3d1cc，只修改测试入口、离线回归和本文；不改native/UI，不构建，不启动第二例，不跑Matrix。

## 旧单例的只读核对与更正

src/main.cpp的WinMain第一步resetStart，随后mark(process_start)。perf_trace.h的tMs来自QPC相对resetStart；epochMs来自GetSystemTimePreciseAsFileTime换算UTC。logger尚未就绪时mark先保存在pending，flush可晚于记录时间，日志行前缀时间不替代payload epoch。

旧helper launchEpochMs=1797319005964在Get-Process检查和Start-Process调用之前写入，只是请求侧早期锚点。旧FrameSampler.Start在取得PID后写samplerEpochMs=1797319007381，其后启动采样线程并在Loop内准备GDI资源；该epoch不代表线程已经具备采样能力。

本PID原始process_start.epochMs=1797319007381.326，tMs=0.036，与旧samplerEpoch相差0.326ms。原报告把1417ms直接称作“应用已运行但漏采”不成立；2325ms只是相对调用前锚点的候选帧跨度，不是应用启动时间。因旧例没有Process.StartTime，不能确定1417ms如何分配给PowerShell调度、进程创建、加载或其它环节，不能断言它全部是Start-Process创建前开销。

旧final-like相对native process_start标记约907.674ms（以908ms汇总数计算，存在汇总取整误差），仅为该例像素候选时序，不是操作验收或优化收益。旧采样起点也不等于资源ready，不能仅凭两个epoch相近断言从进程创建起无未知间隙。保留原始REPORT.md、after-probe.json、raw和hash清单不覆盖；本文更正其计时解释。

## 四点时钟与附加覆盖边界

|字段|定义与来源|使用范围|
|---|---|---|
|launchRequestEpochMs|Prepare已ready、占用检查通过后，紧邻Start-Process调用前UTC|脚本请求锚点，不叫process_start|
|processCreatedEpochMs|返回的自有Process.StartTime，转换为UTC Unix毫秒|OS进程创建锚点，保留来源与毫秒精度|
|nativeWinMainEpochMs|仅本PID日志中唯一native process_start的payload epoch|WinMain开头mark锚点；另存nativeWinMainMarkTMs，不假装与入口零时刻完全相同|
|samplerReadyEpochMs|采样工作线程分配GDI资源/缓冲并启动Stopwatch后发ready信号的UTC锚点|必须先于launchRequest；frame tMs以此为零点，不能直接叫应用启动耗时|

另记samplerBoundEpochMs和firstPollEpochMs，量化创建→绑定及native→第一次轮询的边界。samplerEpochMs保留为ready原点的兼容别名，同时显式sampleClockOrigin。requestToCreatedMs、createdToBindMs、nativeToFirstPollMs独立报告，微小负值保留，不钳成0。缺失/NaN/Infinity指标记null，未知不是0。

finalLikeFromNativeMs=readyEpoch+frame tFinalLike-native mark epoch；finalLikeFromCreatedMs独立计算。不得将request到candidate的跨度重新命名为应用耗时。四点缺失、重复process_start、倒序或非有限值导致clockOk=false，先落raw/runs再停组；wrapper也必须检查clockOk。不同UTC精度只容许2ms量化容差，不自动补齐缺失时钟。

## 采样器生命周期

1. Prepare在启动前JIT准备采样方法、建输出路径、启动工作线程并分配GDI句柄/位图/缓冲；等待工作线程ready，最多3s。这里只分配资源，绝不枚举/捕获其它应用。准备失败不发起Start-Process。
2. 工作线程ready后阻塞在绑定事件，绑定前不EnumWindows、不StretchBlt/GetDIBits、不保存屏幕图像。
3. 取得Start-Process返回PID即登记自有进程，并立即Bind该正PID；读取StartTime/JSON落盘安排在Bind之后。禁止未ready、PID<=0、重复绑定。枚举仍严格过滤本PID；有效帧要求fg=1及成功读回。
4. Stop释放绑定等待并结束线程；Join超时须报失败，不并发遍历仍写入的rows。Stop异常也不绕过自有进程正常退出；owner/raw持久化失败状态。既有shutdown+真退出、suffix/UDF核对、配置保护、像素必要门均保留。
5. Prepare的资源/JIT就绪不承诺第一次实际readback或PNG编码无成本；创建到Bind、Bind到第一次poll、有效帧间隙仍未知，不能当作无白屏。后续真实探针需另获授权。

## 离线验证与交审范围

powershell -NoProfile -File tests/stage0-offline.ps1仅做脚本解析、内嵌C#编译、原4退出回归/suffix边界/6像素分支/wrapper逐项缺门拒绝；增加时钟样本计算、缺失/重复/倒序/NaN拒绝、缺指标保持null，以及正PID一次绑定纯验证和Prepare→launch→Bind、worker ready→wait→枚举/读回顺序约束。离线测试不调用FrameSampler.Prepare/Bind，不触发屏幕采集，也不启动ztrayit。

实际GDI ready握手、创建时钟、首次poll边界仍待审后单例确认；离线编译与纯验证不冒充这些现场验收。

文件：tests/startup-whitescreen-real.ps1、tests/p0-harness.ps1、tests/stage0-offline.ps1、docs/startup-clock-review.md。保持原脚本LF。先交差异与离线证据，等待蓝药丸审后另行授权单例/小样本；本轮无新实例。