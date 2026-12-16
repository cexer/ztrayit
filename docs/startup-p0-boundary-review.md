# P0最小边界验证：触发、状态、证据与离线代码（待审）

基于61e93e4。仅新增测试和设计，不改src/bin产品、已审harness或截图门，不构建标准exe，不启动ztrayit/浏览器，不追加轮数。去CapturePreview生产门设计另见startup-capture-gate-experiment.md；方案2/3保留，不在本轮实现。

## 判定原则

候选状态记C(candidate)/R(confirmed)/U(consumed)，加现有policyId与完整语言map。普通push即使同步成功、失败、排队或flush都不能使R从false变true；只有有效首次contentReady能确认当前候选。skip最多一次；取消/错误/退出保护优先于显示。已跳过后发生取消可以保守维持U=true，重显走原push，不为恢复优化回填候选。

每项均列离线可控触发与将来真实入口。后者仅是设计，必须再获真实样本授权；提前首显前的精确竞态目前只在离线控制流插入依赖回调，不新增产品gate、seq或测试API。

## 逐项设计

|边界|如何触发|预期状态/行为|观察证据与本轮覆盖|
|---|---|---|---|
|正常真切语言|离线执行原_cmdSetLanguage；未来使用现有设置下拉/领域setLanguage，或本PID消息窗WM_APP+14(en)/+15(zh-CN)。当前实际文件为en.xml、zh-CN.xml，不使用en-US假设|原setLanguage加载文件并通知监听器；普通push清C/R，保留原推送；首次兑现不得用旧字典skip|离线实际命令控制流＋模拟服务；后续实测需Language switched、getBootstrap语言/字典、页面文案与i18n响应、skip总数。离线不声称实际XML/监听链已验收|
|同语言字典改变|离线将已确认候选对应map的U+4E00改U+4F00（低8位相同）、删除key；亦覆盖漏掉监听的语言变化。未来先备份原语言XML字节，改一项，再调用现有setLanguage(current)重新读取，最后恢复hash|dumpStrings全map精确比较，内容或语言不同不得skip；通知路径同样清C/R；普通push不确认|离线实际_consume和push路径；真实XML写入/重读/恢复属于后续另审操作，不在本轮做。需要前后完整map差异/目标文本和原文件恢复证据|
|force|离线对隐藏窗口调原pushStrings(true)；未来复用本PIDWM_APP+13→debugProbe，仅隐藏分支会force。其既有离屏显示/sleep是调试行为，单列功能样本，不作启动性能|隐藏时仍原force链；C/R清空，force不能skip，也不回填确认|离线force_even_hidden；真实需debug Probe结果、推送后字典/文本及总skip。无需新force桥接接口|
|普通push成功/失败/排队|离线使用原pushStrings、_pushToJs、_flushPendingJsCalls，依赖替身返回成功/失败或m_inNativeCommand=true后flush|C/R始终失效；不能因callJs名称、非排队或flush成功确认bootstrap|离线分别断言；JSON/COM传输本轮为替身，真实成功应用需页面读回，不能以返回名代替|
|重复ready/重复同policy|离线执行原windowCommand前3分支；未来经已有callNative(windowCommand)使用getWindowState返回policyId重复发contentReady，并重复setShowPolicy同值|policyId不增、schedule不增加、R不重复确认；消费后重复ready不能重新建立C/R或二次skip|返回duplicate/accepted、policyId、日志确认/skip计数；24例中的幂等断言|
|policy改变/旧token|离线full→startup→full，发送旧ready再发当前ready；另在capture回调模拟策略改变。未来复用既有windowCommand，不增新入口|真正变化清C/R、ready=false；旧ready拒绝；没有新bootstrap不能skip；旧兑现必须abort，不能露出旧策略窗口|原分支返回ok/error/expected、policy mark、aborted及show计数；普通同值policy保留幂等|
|reload/navigation|离线调用从initialize原样取出的NavigationStarting回调，分别置于ready前/后；导航注册失败亦测。未来使用已有WebView调试端口，仅绑定自有page做Page.reload，先记录当前策略/ready，再读回|P0旧C/R失效，不跨文档skip，不二次消费；注册失败不建立候选|离线只证明P0保守失效，未证明真实NavigationStarting/COM/资源生命周期。特别是当前回调不重置m_contentReady/policyId，详见下节|
|取消|离线在原_redeemShow样式/reflow/capture依赖回调触发原show(false)，并取消后重显。未来已有windowCommand close或自有HWND消息，在单独控制样本检查取消意图|取消前未消费则无skip；取消后不能ShowWindow；skip已发生后取消也不回滚U，重显普通push；退出inFlight且不循环|原basicValid/abortRedeem、window show计数、skip总数。真实泵消息时序另审；不靠外部强杀模拟取消|
|错误/退出|离线在capture期间发showLoadError/置app.exiting，亦覆盖显式loadError及现有TEST_CAPTURE_FAIL；未来windowCommand showLoadError或现有失败env（启动前）|错误原native error shell、普通窗口不显示；进行中旧策略abort；退出不重投兑现。截图失败不能因P0 skip绕过错误壳|原错误分支、captureGate、errorShell/show计数；error shell不作为完整业务UI帧|
|卸载/关闭|离线原WebUi.shutdown在兑现前/进行中reflow触发，检查导航callback先清再close；Node VM执行实际组件onUnmounted，并释放尚未完成fonts/images|native不再兑现，不留捕获this的callback；组件卸载撤回pending任务，清定时器和host API，不晚发ready|离线native closeProbe断言及组件Promise/ready事件计数；未来真实卸载与COM句柄生命周期另审|

## reload边界不混淆

源码NavigationStarting目前仅_invalidateBootstrapStrings，既不清m_contentReady也不改policyId。basicValid检查窗口/desired可见性/策略id/退出；同窗口同policy重载不一定改变这些值。故本轮“导航后不错误skip”通过，不等于“重载中旧业务ready/进行中兑现一定撤销”已通过。去截图门A/B前需独立审明这条语义；本轮不新增代际/seq系统，也不为了测试改产品协议。

## 代码复用和限制

新增tests/p0-boundary-offline.py＋p0-boundary-fixture.cpp：直接从当前src/ui/web_ui.cpp摘取10个完整方法（候选消费/失效、push/flush、setLanguage命令、show/redeem/shutdown/策略名），windowCommand原样取已有policy/ready/error前3分支，另取bootstrap候选块和导航绑定语句。算法、guard和分支不在fixture中重写。生成源码与原文件/fixture哈希、抽取方法清单落manifest；source结构变化时抽取/编译应失败并回到审查。

fixture只提供语言服务、JSON容器、窗口/COM、配置与Win32依赖替身，所有调用停在内存；用回调模拟消息泵重入。独立CLI测试程序不是另名ztrayit，不创建真实窗口/COM、不访问用户配置/字典、不调用屏幕API。它不是完整链接产品，不能代替实际语言文件、JSON传输或真实消息循环验收。bootstrap只摘取候选块，不声称整份业务bootstrap已集成测试。

新增tests/p0-ready-offline.cjs：用现有Riot编译器编译实际zui-window，再在Node VM对exports生命周期方法执行；复用tests/ui-window-showat.cjs的场景思路，避免本轮启动浏览器。字体/图片、DOM和native适配器为替身，不证明实际布局或present。另覆盖loaded撤回、pending图片、font/img拒绝；当前catch会把资源失败当settled继续ready，这一事实已列入独立截图门设计，不在本轮悄改。

现有tests/startup-cdp-probe.cjs有超时强杀/子进程强杀及旧采样机制，不直接运行或当安全入口复用。未来真实边界如需CDP，只复用目标发现/发送命令能力，启动、PID登记、normal exit、UDF/配置保护、时钟和像素失败门必须由已审harness掌握；具体最小脚本差异另审。尚未增加实际boundary动作到当前性能wrapper。

## 已完成的离线验证

- python tests/p0-boundary-offline.py --out tmp/p0-boundary-review-20261215：24例通过；build.log/run.log/manifest.json及生成源码在该目录。
- node tests/p0-ready-offline.cjs：11项通过（资源拒绝允许ready是已知业务就绪边界，不是present证明）。
- 既有stage0-offline继续单列记录，不能与上述控制流/VM覆盖混成真实设备验收。

本轮交审仅这3个新测试文件和两份设计文档，不提交实验产物/用户缓存。没有P50/P95或新增性能结论，没有授权真实边界样本；后续由蓝药丸审代码后指定实际触发范围和样本数。方案1的截图门研究仍保留，方案2/3待推进。