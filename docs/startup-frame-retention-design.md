# 去截图门实验的原始帧留证：预算与关联设计（未实施）

此文只细化测试侧留帧方向，未修改已审sampler或生产门；先完成导航失效语义审查，再审留帧具体diff和单例。当前P0统计没有留帧改动、没有额外测量负载。后续新仪器不能与旧n=5数据混成同一基线。

## 同次像素与标识

每个已绑定自有PID的采样尝试有row/frame_id（仅采样记录编号，不是产品文档seq）。在同一次前台/尺寸核验的原始客户区读回上生成统计和缩略签名，并保存该次原始BGRA缓冲引用；禁止停止后重新CopyFromScreen冒充早期帧。记录captureBegin/End、同PID/HWND、矩形/DPI、fg前后检查、width/height/stride、valid、rawRetained和dropReason。

原始CSV行→frame_id→缓冲→停止后PNG文件/像素hash一一关联。停止后Join成功、采样线程不再写缓冲，再编码；截图命名用frame_id，不用另一次当前屏幕。final签名和经审核PNG也须来自同一留存有效帧。invalid/遮挡时不把其它应用画面保存为本例证据。

## 首版建议预算（待审/实测校准）

- 原始帧池硬上限128MiB，其中保留一个最多16MiB的最终有效帧槽，其余存首次可见后的前缀帧；不在热循环无限new Bitmap。
- 单帧上限16MiB；DIB＋读回scratch合计最多32MiB；行/签名/索引元数据合计最多16MiB、行数上限4096。可控分配总额最多176MiB，sampler增量working-set建议警戒192MiB，实际CLR/GDI开销须用单例证据校准，不把预算当已验证内存值。
- 891×661×4=2,355,804字节，约2.25MiB/帧。扣除最终槽后112MiB前缀约49帧；它不是“保证N秒”的承诺。更大窗口、持续灰屏或高采样率可能更早耗尽。
- 资源和缓冲池准备在samplerReady前完成，准备失败不启动产品。首次按配置尺寸分配；实际尺寸变化超出能力时标尺寸/预算失败，不缩放后声称原始像素齐全。

先采用前缀留存＋最终槽，避免环形覆盖抹去第一次可见的关键旧帧；是否改有界环形必须明确哪些frame_id已被覆盖。预算耗尽仍写时间/元数据，并更新drop计数；不静默降低分辨率或填造帧。

## 丢帧与验收

dropReason至少区分：unbound、no-owned-window、hidden、not-foreground、readback-failed、geometry-changed、frame-too-large、raw-budget-exhausted、row-budget-exhausted、sampler-exception。CSV记录实际相邻时距，丢帧/未知从不等于0ms灰屏。

首次可见到首个经审核完整候选及最小后续确认窗口（建议先3个连续有效采样，具体须审）内发生预算/原始帧缺失，首版视觉必要门失败并停组；不能依靠保留的final图补洞。窗口之外的丢帧仍独立报告未知，不能据有限窗口宣称后续从无退化。不存在完整原始像素的signature-only行，不作为独立内容裁判。

停止后只编码已核验留存帧，并输出frame manifest、CSV关联、像素/PNG hash、drop按原因计数、预算峰值、采样耗时和实际时距。编码失败保留已有raw/manifest并判失败，不重跑、不强杀。若线程Join失败，不并发读取正在写的池；沿原严格正常退出与证据落盘规则停组。

## 离线代码验收计划

在纯内存fixture验证固定预算不增长、保留前缀/最终槽策略、frame_id与CSV/PNG像素一致、尺寸/预算drop、无绑定不读回、失败/Join路径；mock不能代替实际GDI。随后单例检查真实首帧/内存/时距扰动，再单独授权去门on/off。两臂使用相同留帧配置，P0固定值相同，不以不同仪器负载制造差额。

此设计没有实现CapturePreview开关，没有开始新的A/B；用load、双rAF或固定sleep宣称present的做法不在方案内。