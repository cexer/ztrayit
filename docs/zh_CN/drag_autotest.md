# 列宽拖拽自动测试方法（ZTrayIt）

本文记录 ZTrayIt 列表列宽拖拽的自动化验证方法，供后续修改拖拽逻辑时回归自测，避免依赖人工反复试。

## 1. 测试入口

- 主窗口消息类 `ZTrayItAppMessageWindow`；向它发 `WM_USER+13`（0x800D）触发页面 `__probe()`，结果以 `Probe ok=1 result={...}` 多行 JSON 写入 `bin\log\ztrayit-YYYY-MM-DD.log`。
- 外部用 PowerShell + user32 `FindWindow`/`SendMessageTimeout` 发送并读取日志（见 `temp` 下探针脚本惯例）。
- 探针内部用合成 `MouseEvent`（构造器方式，`bubbles:true, button:0`）直接对 DOM 派发 mousedown/mousemove/mouseup，模拟拖拽手势；不依赖真实鼠标 hit-test。

## 2. 矩阵测试（matrixTest）

对三个列表各做一遍"每列 × 右拖 +40 / 左拖 -40"：

- 活动窗口列表 `#awTable`（页签 activewin）
- 托管列表 `#winTable`、图标列表 `#shellTable`（页签 windows）

每根分隔线的拖拽步骤：取该列 th 右缘手柄 `.th-resize` 的中心坐标，对其派发 mousedown，再对 document 派发 mousemove（x+dx）、mouseup，测量拖动前后该列与末列的渲染宽度差，输出形如：

```
matrixTest: "aw: c0 40/-40,-40/40 c1 40/-40,-40/40 ... c4 40/40,-40/-40 win: ... shell: ..."
```

每个 `cN a/b,c/d` 表示：对第 N 列先右拖 40（本列增量/末列增量），再左拖 40（本列/末列）。

## 3. 判定标准

- 首/中列：右拖 = 本列 +40、末列 -40；左拖反之（末列补偿，总宽不变）。
- 末列自身手柄：本列 ±40 自调；拖超宽后释放保持超宽（`data-overflow-ok` 标志）；末列因拖动留出空白时由 `fillLastColumn` 自动补满容器（"至少填满、不留白"）。
- 末列 60px 下限：首/中列右拖把末列压到 60 后，表格超宽横向滚动（允许）。
- 纯点击（mousedown+mouseup 无移动）零副作用：`click:0`。
- 1px 微拖跟手：`drag1:1`。
- 留白检查：`gap` 与 `tw/pw`（表宽/容器宽）应满足表宽等于容器宽（无留白）或超宽（用户拖出）。
- 稳定性：同一进程连跑 2-3 次探针，matrixTest 输出应一致（防止记忆列宽被污染跨运行继承）。

## 4. 不变量（实现约束）

- 表宽恒等于各列存储宽（spec）之和：`table.style.width == Σ col.style.width`。恢复、fill、拖拽写宽度时都必须维持该不变量。
- 拖拽计算以 spec（存储宽）为基准，首次 mousemove 才快照（纯点击零副作用）。
- 启动恢复与页签切换时，若记忆列宽总和超出容器宽，做两遍比例压缩归一化（非末列兜底 40、末列 60），防止污染跨运行继承导致"所有列跳变非常宽"。
- 拖拽期间 `data-dragging=1`，fillLastColumn 跳过；mouseup 后若总和超容器则置 `data-overflow-ok=1` 保持超宽。

## 5. 相关调试入口

- WM_APP+21 模拟第一个托管托盘单击；WM_APP+23 模拟自身托盘单击；WM_APP+24 切活动窗口页；WM_APP+25 清空页面事件日志。
- 探针字段：`dragTest`（手柄尺寸/光标/命中测试/点击/微拖/留白）、`matrixTest`、`handleAudit`（手柄数量与初始化标记）、`moveDbg`（最近一次 onMove 的计算量）、`dragErr`。