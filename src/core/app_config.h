#pragma once

// trayit 应用配置：exe 同目录 trayit.xml（XML，命名属性，不兼容旧 TrayIt 注册表格式）。
// 分层说明：本模块只做"配置读写+脏跟踪"，不关心配置项的业务含义；
// 业务语义（何时生效、如何应用）由各核心/UI 模块读取 options() 自行解释。

#include "base_utils.h"
#include "xml_utils.h"

// 全局应用选项（对应原版 Options 对话框的复选框集合）
struct TrayOptions
{
    bool singleClickActivate;        // 托盘图标单击激活（关=需要双击）
    bool minimizeWhenForeground;     // 前台时点图标最小化、后台时点图标恢复
    bool showIconOnlyWhenMinimized;  // 仅最小化状态显示托盘图标
    bool useProfileNameAsTooltip;    // 用 Profile 名作托盘图标 tooltip
    bool showWindowHandler;          // tooltip/列表显示窗口句柄
    bool shiftInsteadOfCtrl;         // 用 Shift 代替 Ctrl 触发临时进托盘
    bool selfTrayIcon;               // 为 trayit 自身创建托盘图标
    bool runAtStartup;               // 开机自启（写 HKCU Run 键）
    bool groupIcons;                 // 同应用多窗口分组合并为一个托盘图标
    bool disableQuickMinimize;       // 禁用快速最小化
    bool windowAttributesMenu;       // 菜单中显示"窗口属性"项
    bool statusMonitorFallback;      // 消息钩子不可用时启用状态监控兜底
    bool unhookableExtraProcessing;  // 对无法挂钩的窗口做额外处理

    TrayOptions()
    {
        singleClickActivate = true;
        minimizeWhenForeground = true;
        showIconOnlyWhenMinimized = false;
        useProfileNameAsTooltip = false;
        showWindowHandler = false;
        shiftInsteadOfCtrl = false;
        selfTrayIcon = true;
        runAtStartup = false;
        groupIcons = true;
        disableQuickMinimize = false;
        windowAttributesMenu = true;
        statusMonitorFallback = true;
        unhookableExtraProcessing = true;
    }
};

class TrayConfig
{
public:
    static TrayConfig* instance();
    static void finalizeInstance();

    // 从 path 加载；文件不存在时保持默认值并返回 true（首次运行）
    bool load(const ZString& path);
    // 立即保存；无脏标记时直接返回 true
    bool save();
    bool saveIfDirty();

    ZString configPath() const { return m_configPath; }

    TrayOptions& options() { m_dirty = true; return m_options; }
    const TrayOptions& options() const { return m_options; }

    ZString language() const { return m_language; }
    void setLanguage(const ZString& language);

    // 默认日志级别名（trace/debug/info/warn/error/fatal），无命令行参数时生效
    ZString logLevel() const { return m_logLevel; }
    void setLogLevel(const ZString& logLevel);

    int mainWindowX() const { return m_mainWindowX; }
    int mainWindowY() const { return m_mainWindowY; }
    void setMainWindowPosition(int x, int y);

    int scanIntervalMs() const { return m_scanIntervalMs; }
    void setScanIntervalMs(int ms);

    // 首次运行（配置文件不存在）标记：用于首启动自动弹出主窗口
    bool firstRun() const { return m_firstRun; }

protected:
    TrayConfig();
    ~TrayConfig();

    void _applyDefaults();
    bool _readBoolAttr(ZXmlNode node, const ZChar* name, bool defaultValue);

    ZString m_configPath;
    TrayOptions m_options;
    ZString m_language;
    ZString m_logLevel;
    int m_mainWindowX;
    int m_mainWindowY;
    int m_scanIntervalMs;
    bool m_dirty;
    bool m_firstRun;
};