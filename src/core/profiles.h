#pragma once

// Profile 系统：一个 Profile = 一类应用窗口的托管配置
// （对应原版注册表 HKCU\...\Profiles\<名称> 子键；新实现存 exe 同目录 profiles.xml）。
// 匹配规则沿用原版：exe 文件名（大写）精确 + 类名模式 + 标题模式（zpattern 语义）。

#include "base_utils.h"
#include "xml_utils.h"

#include <vector>

struct TrayProfile
{
    ZString name;                  // 显示名（Profile 列表中使用）
    ZString appName;               // exe 文件名（大写，如 NOTEPAD.EXE）
    ZString classPattern;          // 类名匹配模式（空 = 不限制）
    ZString titlePattern;          // 标题匹配模式（空 = 不限制）
    ZString iconPath;              // 自定义托盘图标路径（空 = 用窗口/程序图标）
    int iconIndex;                 // 图标文件内图标索引（PickIconDlg 选择结果）
    ZString iconGuid;              // 托盘图标 GUID 字符串（原版 NIF_GUID 语义）
    ZString createdAt;             // 创建时间（显示用）

    bool enabled;                  // Profile 启用
    bool showInTray;               // "Place in System Tray" 状态
    bool startMinimized;           // 启动/创建时最小化（Options bit2）
    bool startMaximized;           // 启动/创建时最大化（原版窗口属性对话框 91/94）
    bool startHidden;              // 启动/创建时隐藏进托盘（Options bit4）
    bool locked;                   // Profile 锁定（Options bit6；删除需确认）
    bool dominant;                 // 主导 Profile（Options bit8；匹配优先）
    bool hideTaskbarAlways;        // 始终隐藏任务栏按钮（Options bit9）
    bool usePolling;               // 轮询模式（Options bit15）
    bool titleMatchEnabled;        // 标题匹配开关（Options bit0）
    bool classMatchEnabled;        // 类名匹配开关（Options bit3）
    bool iconFromProfile;          // 使用 Profile 自带图标（Options bit14）
    bool transparencyEnabled;      // 启动时设置透明度（Options bit18）
    bool setAttrsOnStart;          // 创建/启动时应用窗口属性（Options bit16）
    bool handleSdi;                // SDI 类应用（Excel/PowerPoint 等）特殊处理
    bool safeMode;                 // 慢速兼容算法
    bool unhookableExtra;          // 对无法挂钩的窗口做额外处理
    bool compat64Bit;              // 64 位兼容模式
    bool statusMonitorFallback;    // 状态监控兜底
    bool layered;                  // 窗口 layered 化（透明支持）
    bool topmost;                  // 永远置顶
    bool onlyWindowsWithChildren;  // 仅对有子窗口的窗口建托盘图标
    bool lockSettings;             // 切换托盘状态时保留设置
    bool useProfileNameAsTooltip;  // 用 Profile 名作 tooltip
    bool complexityEnabled;        // 复杂度过滤启用
    int  complexity;               // 复杂度过滤值
    int  transparency;             // 透明度档位 0-9

    TrayProfile()
    {
        enabled = true;
        showInTray = false;
        startMinimized = false;
        startMaximized = false;
        startHidden = false;
        locked = false;
        dominant = false;
        hideTaskbarAlways = false;
        usePolling = false;
        titleMatchEnabled = true;
        classMatchEnabled = true;
        iconFromProfile = false;
        iconIndex = 0;
        transparencyEnabled = false;
        setAttrsOnStart = false;
        handleSdi = false;
        safeMode = false;
        unhookableExtra = false;
        compat64Bit = true;
        statusMonitorFallback = false;
        layered = false;
        topmost = false;
        onlyWindowsWithChildren = false;
        lockSettings = false;
        useProfileNameAsTooltip = false;
        complexityEnabled = false;
        complexity = 0;
        transparency = 0;
    }

    // 窗口是否命中本 Profile（appName 由调用方先行比较）
    bool matchesWindow(const ZString& className, const ZString& title) const;
};

class TrayProfileStore
{
public:
    static TrayProfileStore* instance();
    static void finalizeInstance();

    // 从 path 加载 profiles.xml；文件不存在时保持空列表并返回 true
    bool load(const ZString& path);
    bool save();
    bool saveIfDirty();

    ZString storePath() const { return m_storePath; }
    void setStorePath(const ZString& path) { m_storePath = path; }

    std::vector<TrayProfile>& profiles() { return m_profiles; }
    const std::vector<TrayProfile>& profiles() const { return m_profiles; }

    int count() const { return (int)m_profiles.size(); }

    TrayProfile* findByName(const ZString& name);
    int indexOfName(const ZString& name) const;

    // 查找命中窗口的 Profile：appName 精确 + 类名/标题模式；按列表顺序取第一个命中
    TrayProfile* findForWindow(const ZString& appNameUpper, const ZString& className, const ZString& title);

    // 原版 HandleMenuCommand 语义：命中返回既有 Profile；未命中创建新 Profile
    //（MFC "Afx:" 类名特殊处理；自动生成唯一名称与 GUID）
    // makePersistent=false 用于临时进托盘：新 Profile 的 showInTray 保持 false
    TrayProfile* findOrCreateForWindow(const ZString& appNameUpper, const ZString& className, const ZString& title, bool makePersistent = true);

    bool addProfile(const TrayProfile& profile);
    bool deleteProfile(const ZString& name);
    bool renameProfile(const ZString& oldName, const ZString& newName);

    // 预定义 Profile 导入（原版 trayit!.std：.reg 格式 Profiles 子键 + Options 位串）
    // 位定义见 doc/zh_CN/feature_traceability.md §4（trayit!.std 头部 legend）
    // 返回导入数量
    int importFromRegFile(const ZString& path);

    // 重新生成指定 Profile 的图标 GUID
    bool regenerateGuid(const ZString& name, ZString* newGuid = NULL);
    // 校验 GUID 字符串格式（原版 "Wrong GUID format"）
    static bool isValidGuidString(const ZString& guid);

    ZString uniqueDefaultName(const ZString& appNameUpper) const;

    // 单个 Profile 写入 XML 节点（导出/内部共用）
    void _writeProfileToXml(ZXmlNode parent, const TrayProfile& profile) const;

    void markDirty() { m_dirty = true; }

protected:
    TrayProfileStore();
    ~TrayProfileStore();

    bool _readProfileFromXml(ZXmlNode node, TrayProfile* profile) const;

    ZString m_storePath;
    std::vector<TrayProfile> m_profiles;
    bool m_dirty;
};