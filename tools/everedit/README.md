# EverEdit 的 ZUT 语法

适用于 EverEdit 5.0.0.4778。把 `syntax/zut.mac`、`theme/ZUT.ini` 和 `package/ZUT.pkg` 按相同目录结构复制到 EverEdit 安装目录。若已有其他包接管 `.zut`，先备份对应的 `.pkg`，只从其 `Ext=` 列表移除 `zut`。保存编辑内容后重启 EverEdit，打开 `demo.zut` 验证自动识别。示例仅用于观察颜色，未注册为应用组件。

## 检查要点

- zui 和 template 标签使用框架颜色。模板正文直接按 HTML 着色，顶层和模板内的脚本都按 JavaScript 着色，无需 CDATA。
- 在模板 HTML 中识别 #{expr}、?{expr}、@{name} 和两种等价的 Lua 代码块 {{ code }}、{% code %}。问号用于完整属性值；if="?{expr}" 控制整个元素。
- CSS、JS、事件处理器和内联样式保留各自语法。高亮仅辅助编辑，包含嵌套花括号或字符串时以 Lua 编译器结果为准。
- 用 attributes.zut 检查跨行循环，用 window.zut 检查条件资源标签。

## ZUT 专用浅色主题

`zut.SetTheme "ZUT.ini"` 只为 ZUT 指定主题。各层语法与正文使用同一背景。框架与 HTML 的起止标签和自闭合标签加粗，属性和内嵌代码使用常规字重。Lua 模板整段使用同一灰色，插值 `#{...}` 使用常规字重，两种语句块的起止符均加粗。颜色在 `theme/ZUT.ini` 中按背景色、前景色排列。此版本固定为浅色，不跟随全局主题切换。

| 角色 | 标识 | 主要配色项 |
| --- | --- | --- |
| 外层 XML 中的组件和 template | 亮蓝色粗体（#003CFF） | Highlight8 |
| 普通 HTML 标签 | 蓝紫色粗体（#7020CC） | Tag |
| style 标签 | 绿色粗体（#008032） | Highlight6 |
| script 标签 | 红色粗体（#C4202B） | Macro |
| HTML 属性与字面值 | 灰蓝属性，青绿色字符串，蓝灰数字 | Word2、String1/2、Number、Word4 |
| Lua 表达式与语句，包括模板指令 | 从开始到结束均为 #707070 | Highlight1、SubLan |
| CSS 和 JS | 青色 CSS 属性，紫色 JS 关键字 | Word3、Word1、Highlight5、Highlight7 |
| 注释和文档标记 | 灰蓝色 | Comment1/2 |

例如 `title="?{hint}"` 中，双引号属于 HTML，`?{hint}` 是可选属性表达式。编辑器按定界符着色，编译器另行处理 Lua 字符串、注释和嵌套括号。

CSS 根据冒号前的属性名着色，支持自定义属性和浏览器前缀。伪类选择器冒号前的名称有可能同样着色。

## 维护

参考 [EverEdit Syntax](https://everedit.gitbook.io/doc/syntax) 和随软件提供的 xml.mac、html_base.mac、asp.mac、php.mac、lua.mac。依赖同目录的 const.mac 和 js_base.mac。

EverEdit 的区域带返回上下文。每个嵌入点独立复制空区域，共享词法项。复制带完整子树的区域会触发 5.0 的数量警告，直接共用区域则可能在插值后跳回错误的字符串。语法文件只着色，不执行模板。内联事件使用简化的 JS 规则。
