# 最小真实功能验证入口（设计，尚未获运行授权）

n=5统计证据见tmp/p0-n5-20261215/REPORT.md。本设计不默认开启P0、不延伸Matrix；真实XML/COM/force等仍未验收。先交入口设计，具体case、进程数和运行范围由蓝药丸审后指定，不把设计当授权。

## 入口复用与最小测试侧改动

继续由已审startup-whitescreen-real.ps1拥有固定exe启动、Prepare/Bind、owner/prelaunch、PID日志、正常退出和配置恢复；不调用旧startup-cdp-probe.cjs的启动/teardown，因为该脚本有超时/后代强杀。仅提取其CDP连接/命令发送思路，单独实现无启动/kill/全局发现副作用的测试客户端。

拟议测试侧只增加一个None缺省的固定功能case参数，动作放在首次showRedeemed且有效fg帧后、既有finally正常退出前。case为固定枚举，不接受任意脚本/任意PID；上下文只传本例已登记PID、隔离suffix/实际UDF、专用debug端口、时间窗与证据路径。原性能入口缺省None，原安全/时钟/像素/restore门不变，功能样本不参加启动性能统计。

若case需CDP，只使用现有ZTRAYIT_WEBVIEW_DEBUG_PORT为本例进程配置专用空闲端口，启动命令不带URL；启动并核验native隔离/owner后再连该端口，核对唯一预期file index target及本例来源。不得枚举并操作用户的其它浏览器/应用；帧采样仍只绑定本PID。所有消息窗发送前再次GetWindowThreadProcessId核对。

每个动作有有界等待和动作前后证据；失败抛回helper，先落raw/runs再正常退出并停组，不强杀、不自动重试。语言XML若改写，加入独立字节备份/前后hash、允许的临时变化记录；有用户实例或自己的进程/UDF未退出时不盲写共享文件恢复，写restore-deferred并保留备份。此处具体脚本差异尚未实施，须先审代码。

## 建议首先审的一组已显示后功能case

可在一个获准的自有实例内按固定步骤执行，是否合并或拆样本由审核决定；建议仅本例显式P0=1，产品默认不变。首先确认初启snapshot→confirmed→skip恰1，后续每步总skip不得增加。这只能覆盖消费后集成路径，不能代替首显前竞态的离线断言/专门样本。

|case|现成触发|必要读回与判据|
|---|---|---|
|真切语言|现有设置下拉/领域setLanguage，或本PIDWM_APP+14(en)/+15(zh-CN)|实际Language switched日志、getBootstrap语言和完整strings与目标XML一致；页面选择值/对应可见文案正确；COM结果和DOM分开记录，skip不增加|
|同语言字典变化|备份当前语言XML，仅改一个可见key（如label.runtime-section）为唯一标记，再现有setLanguage(current)重读；不重建UI/cache|语言名不变，native map/DOM标记确实变化；普通push不创建bootstrap确认。随后恢复XML和原语言，并验hash；该共享文件变更需单独在case范围授权|
|重复ready/同值policy|通过现有callNative getWindowState取当前policyId，再windowCommand contentReady两次及同值setShowPolicy|duplicate/accepted、policyId不变、无新bootstrap确认/skip；不能只看请求已发出|
|force|先现有windowCommand close隐藏（非退出），核对desired hidden后，本PIDWM_APP+13→debugProbe；再用已有显示入口恢复|隐藏分支确实执行force，Probe日志/DOM字典和隐藏恢复状态正确；skip仍不增加。该调试路径已有离屏显示和sleep，单列功能结果，不用其时长宣称启动/present|
|普通消息泵/COM|上述语言步骤自然经真实监听/同步bridge/延迟flush；结合响应与页面读回|不能因callJs函数名、返回/flush记录就宣称成功应用。必要时只加测试侧读回，当前不增产品确认系统|

getBootstrap本身会清候选再尝试留档，因此这组只在初显消费完成后读回，不插到首显前改变待测bootstrap。真实语言前后文件哈希、UI源/产物、默认cache和settings/profiles的恢复全部独立列明。

## 导航、policy、取消/错误/卸载另列

policy切换可复用现有windowCommand；showLoadError和ZTRAYIT_TEST_CAPTURE_FAIL复用既有入口。自有实例正常退出只用WM_APP+32；组件卸载可在自有CDP target调用现有Riot组件生命周期，不能把直接删DOM当已触发卸载。具体实际组件获取方式和范围须先审最小脚本，不临时建立全局gate。

Page.reload/导航只能在导航失效最小产品修复经审后安排：当前已离线复现旧ready/inFlight漏洞，不将一个skip=0或旧页面最终图当修复通过。正常reload、已显示导航、取消期间晚到ready、错误壳重试必须分别验证policyId、desired、posted/inFlight退出和原始像素。是否需要CDP断点控制首显前竞态另审，不先注入新入口脚本改变业务启动。

## 分层交付和停止条件

动作参数/实际执行时间、返回JSON、本PID日志、native状态、DOM与截图分别保留。启动像素必要门继续保留，但功能动作后画面有意变化，不再拿它和初始图混为同一首屏候选。正常退出+shutdown+UDF退出+所有配置/语言XML恢复是该功能样本成功的必要条件。

先审测试侧最小diff，再单独给case/样本授权；当前没有启动、没有写语言XML、没有连接真实CDP。方案2/3的草稿/偏好/语言主题及编译期间native导航意图仍是后续约束，不因P0统计通过而略去。