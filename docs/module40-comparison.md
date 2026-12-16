# 40 项全命中跨进程传输实验（已完成）

已按 10dabf3 构建并完成四个进程的真实对照。[结果、默认状态和原始样本索引](startup-results-20261215.md)列明逐次观察。加载段有所改善，未证明端到端收益，生产保留 Blob。以下保留实验设计。

## 同一份输入的两种传输

固定新版 WarmId 1f7d55d352d8444e9a7b8cca。tests/module40-pack.py 只读该隔离缓存，校验 SHA256 771869bb… 后将原有条目中的 code 提取为 40 个不同的 UTF-8 正文，其余元数据和指纹保留。临时样本位于 tmp/module-probe/hits40.bin。原缓存、发布包和生产写入格式不变。

|项目|Blob|受控响应|
|---|---|---|
|调试变量 ZTRAYIT_TEST_TRANSPORT|blob 或缺省|仅精确 resource|
|输入文件|原隔离 v4 JSON，572262 字节|只读样本 564830 字节，含清单 25218、正文 536888 和帧头|
|验证|现有源码与运行时指纹、逐项 JS CRC、导出|原生对完整固定样本校验 SHA256，JS 校验清单来源键、tag 和摘要格式，导出仍逐项检查|
|COM|含全部代码的 JSON|仅清单及响应元数据|
|ESM|现有 Blob URL|40 个固定 SHA256 URL，WebResourceRequested 以已校验内存流应答，no-store|

测试包的整包哈希写死为 9135cb01…，锁定清单与正文的映射。超出此固定样本不适用。受控臂不写 v4 缓存，缺项、错误摘要、响应失败或导出不一致均判组失败。当前实现把校验工作从 JS 部分移至原生，文件格式也不同，所以两臂总差值不能全部归于 COM。默认启动没有安装资源拦截器，不将样本接入生产缓存。

## 运行与停止

先运行 node tests/module-resource-offline.cjs 生成固定样本并验证，再用 node tests/module40-mock.cjs 复测两种导入和拒绝一路响应。python -B tests/module40-analysis-offline.py 用历史帧和合成计数测试统计口径，不产生真实对照数值。

tests/module40-pair.py 无参数只显示帮助。本轮 --run 新目录 --exe-sha256 新哈希 采用 Blob、resource、resource、Blob 顺序，共四个独立进程，沿用同一预热 UDF 和缓存，P0=1、CapturePreview=on，禁用 CDP 和旧单模块开关。次序抵消部分线性漂移，每臂仅两次，逐次报告，不推断稳态尾延迟。执行前后校验固定输入，每次须正常退出、shutdown 和 UDF 退出、配置恢复，任一失败停组并保留证据，不自动补测。

每次独立检查本 PID 的 40 项命中、注册 40、编译零和缓存无写入。受控臂需注册和整包验证、40 个应答正文合计 536888 字节且无拒绝、重复超额或单组件探针混入。Blob 臂须无受控应答。WebResourceRequested 只在第 40 次记合计，减少日志负载。无调试器、无强制引擎标志。只看同一文档的模块引用无法知道另一个进程是否复用编译结果。

## 分段和判定

- nativeRead 记录源文件字节、文件读取、UTF-8 解码与设置文本。受控臂另报 verifySplitMs，含校验和拆包。
- bridge 记录 COM 调用内的回调、序列化和 UTF-8 结果字节。bstrPayloadBytes 记录实际 BSTR 长度。它与 UTF-8 计数描述同一结果的不同表示，不相加。bodyAndBstrBytes 仅加 BSTR 载荷及受控应答正文，不代表底层 IPC、头部、进程内复制或网络总字节。原有 uiReadSources 两臂保留，单独看 sourceReadMs 和 sourceVerifyMs。
- cacheReadMs 包含外层 bridgeParseMs。cacheParseMs 单列内层 JSON 解析和清单头检查，cacheValidateMs 为条目校验，cacheImportMs 包括调度、加载、解析、执行及导出检查，不等同 V8 编译时间。registerMs、Riot mountMs、显示准备和截图各自报告，不能将嵌套计时简单相加。
- 沿用原始帧与两张锁定参考全图，保留严格 0273 差异及图标变体分类，首个完整帧按 WinMain 到同次读回起止报告。未知时段、灰帧和内容缺失独立列出。第三种画面停止。
- 若传输下降却被拆包或 40 次请求抵消，先定位新增开销。只有跨进程观察显示总路径有价值，才评审通用清单和增量发布。尚无真实 V8 编译缓存命中证据。活动窗口查询 10.5 ms 作为单独待优化项。
