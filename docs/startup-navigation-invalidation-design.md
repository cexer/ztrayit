# 导航使旧ready/旧兑现失效：最小修复设计（未改产品）

状态：61e93e4/e27f8c47…当前产品只读设计与离线缺陷复现，不是修复验收。n=5测量全部结束后才进行本工作。生产CapturePreview门保留，P0默认仍off；不实现去门开关，不新增文档seq/代际计数器。

## 已复现的当前问题

新tests/p0-navigation-repro-offline.py验证已审离线fixture的source/fixture/generated哈希，在独立输出目录插入3个缺陷复现案例，再编译无Win32/COM的CLI fixture：

1. ready后触发当前NavigationStarting，再同值setShowPolicy与旧policyId的contentReady：仍accepted/duplicate，旧ready和id保留。
2. _redeemShow的capture依赖回调内触发导航：P0候选清空但id不变，现有basicValid仍通过，旧兑现继续show。
3. 已显示后触发导航：m_showRedeemed/contentReady/id仍保留，缺少重新隐藏和新文档声明等待。

日志明确输出UNFIXED_NAVIGATION_GAPS_REPRODUCED=3 (not acceptance)。其PASS指“成功复现当前错误”，绝不作为修复通过。原24项控制流仍作为基线回归运行。证据tmp/p0-navigation-repro-20261215；不启动产品/浏览器。

## 单一权威：继续使用policyId

现有m_showPolicyId继续是ready票据与in-flight兑现快照的唯一失效权威。每次顶层NavigationStarting使其前进一次；不增加contentGen/bootGen、新全局JS gate或第二个seq。重定向若多次触发Starting可保守多次失效，token只需当前有效，不要求代表文档序号。

WebView2官方文档说明重定向可连续发多个NavigationStarting；同文档片段变化不会发该事件，frame导航有独立事件，因此不能把所有URL变化都算此处新文档。依据：[Microsoft WebView2导航事件](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/navigation-events)。本方案只接现有顶层Starting回调，不新增URL猜测器或SDK NavigationId状态机。

## 拟议最小状态转换（供审，未落产品）

NavigationStarting入口按下列顺序进行：

1. shutdown/窗口已无效时不重开显示链。正常情况先递增现有policyId，清m_contentReady、P0候选/确认，m_showPolicy=PENDING，m_showRedeemed=false，清本次showLoadError并把captureGate标为navigation-pending。m_bootConsumed保持原值，不能借reload重置成可第二次skip。
2. 取消旧show超时，清posted语义。**不把m_visible设false**：它是用户希望显示的意图。也**不清m_showRedeemInFlight**：旧栈返回后应自己通过旧id失配退出，不能允许重入第二个capture。
3. 对已存在HWND直接SW_HIDE，使旧业务画面/错误壳不跨文档露出；不调用WebUi::show(false)，避免把导航误当用户取消。重置m_hiddenRenderStarted=false。导航事件回调内只做失效、原生hide和投递，避免在此新建同步COM等待/消息泵。
4. 若desired仍true，复用现有WM_APP+35调度隐藏准备。processPendingShow在PENDING时仅恢复hidden controller准备与超时，不兑现显示。若该消息在旧inFlight泵内被消费，旧abortRedeem必须在退出时为“PENDING且尚未重新hidden准备”补投一次；仍用现有posted/hiddenRender标志，不加seq。
5. 新文档现有setShowPolicy是下一步声明：PENDING→startup/fullloaded按原逻辑获得当前id；同值重复调用继续幂等。新bootstrap存该id，新contentReady必须匹配；旧ready在PENDING或旧id下均拒绝。startup仍在新声明后兑现，fullloaded仍等待新ready＋原capture门。
6. 新导航开始时清旧native error shell状态；可将现有setErrorShell(empty)明确为清除（非空行为不变），不新增业务测试钩子。宿主hide后新文档错误仍重新走原showLoadError/超时错误壳。该行为及背景恢复须实测，不能凭文档判视觉通过。

拟改文件仅web_ui.cpp/.h与web_window.cpp（空错误壳清除语义），现有NavigationStarting注册/注销和关闭前清callback协议保留。日志仅记旧/新policyId、原因、desired、旧ready/redeemed/inFlight，复用getWindowState字段观察，不增全局JS gate。

## 具体场景

|场景|预期行为|
|---|---|
|初始NavigationStarting|即使尚未声明策略也失效一次，PENDING保持；desired=false时不显示/不自激活，后续show(true)才启动隐藏等待。最终ID不保证仍等于1，所有页面继续使用返回token|
|同策略reload|Starting先PENDING和新id，旧ready失效；新页面同样full声明也不是跨导航的“同值幂等”，因为native已PENDING；新ready前不兑现|
|已显示窗口导航|保留desired=true，立即隐藏旧宿主，重新hidden准备和等待；不会因m_showRedeemed旧值跳过首次显示门；P0已消费资格不重置|
|旧兑现在style/push/reflow/capture中导航|捕获的idAtStart失配，旧栈在现有basicValid检查处abort；不得显示旧壳/旧UI，不提前清inFlight；为新PENDING准备按上述条件补投|
|导航中用户show(false)|以用户新意图为准，取消timer/posted、关闭hidden render；后来的policy/ready即使有效也不能显示。再次show(true)才按当前策略处理|
|先取消再导航|desired=false仍失效旧票据，但不恢复显示或超时错误壳|
|新文档编译/挂载错误|沿现有showLoadError/error policy/token递增/原生壳；错误壳不算完整业务UI|
|网络/导航失败或导航被Stop后没产生新声明|不恢复旧ready/旧ID来猜测旧画面安全；desired=true走既有一次性超时错误壳，desired=false保持隐藏。以后明确重试新导航重新开始；这是保守失败退路，UX需审|
|错误壳后重试导航|清旧壳并保持隐藏，等新声明/ready；失败可再进入新的错误壳，不将旧错误状态误当新页ready|
|shutdown/unload|先清导航callback再close；已shutdown不安排新准备/兑现，所有晚到旧ready/任务不得ShowWindow|
|重定向/重复Starting|每次只推进同一policyId并清ready；无新确认不显示。纯同文档hash/当前页内切tab不由此回调人为重置|

## 修复代码落地前要验证的最小边界

离线后续应将上述3个“缺陷复现”改成修复后的断言：旧ready拒绝、旧栈不show、已显示导航变PENDING并hide；并增加初始Starting、redirect重复、desired取消、错误壳重试、Pending准备消息在旧泵中被消费后补投、shutdown不补投、重复ready/同值policy仍幂等。只用现有policyId作权威。

现有回调不携带文档来源，setShowPolicy/showLoadError也未携带旧文档票据；本方案首先修复已复现的旧ready票据及旧inFlight。对于Starting后旧上下文仍主动重新声明policy/报错的跨COM消息排序，不能从上述3例推断已安全。代码阶段须核对原生DOMContentLoaded/onNativeReady与桥接顺序，必要时复用已有m_documentReady作为“新文档native握手已就绪”布尔前置条件，而非再建seq；这项具体差异必须另审，不在本轮暗加。

不盲清所有pendingJsCalls：旧数据推送与新的native导航意图不是同一语义。此最小修复不通过清空队列来丢弃页面意图；编译期间导航意图的保留/复放仍要独立核对（方案2原约束保留）。不宣称导航全生命周期已因此完整验收。

本次只是设计＋当前缺陷离线复现，真实NavigationStarting、COM消息时序、隐藏controller重入、错误壳恢复与首屏像素均未验收。审核产品diff前不改产品，审核单例前不启动实例；CapturePreview去门实验必须等这条显示语义先独立审清。