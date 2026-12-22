// trayit 入口：命令行解析 → 配置 → 日志 → 单实例 → 多语言 → Profile → 应用 → 消息循环 → 清理。
// 注意：工程 EntryPointSymbol=WinMainCRTStartup（UNICODE 下仍调用 WinMain），命令行走 GetCommandLineW。

#include "base_utils.h"
#include "command_line.h"
#include "log_service.h"
#include "perf_trace.h"
#include "lang_service.h"
#include "single_instance.h"
#include "app_config.h"
#include "profiles.h"
#include "managed_windows.h"
#include "window_scanner.h"
#include "tray_icons.h"
#include "app/trayit_app.h"
#include "ui/web_ui.h"
#include "resource.h"
#include <zionjs.h>

#include <shellapi.h>
#include <crtdbg.h>
#include <vector>

#ifdef _DEBUG
// CRT 断言/RTC 失败写入日志（含栈帧地址），替代桌面模态对话框
static int __cdecl _crtReportToLog(int reportType, char* message, int* returnValue)
{
    ZString text;
    if (message)
    {
        int wlen = MultiByteToWideChar(CP_ACP, 0, message, -1, NULL, 0);
        if (wlen > 0)
        {
            std::vector<ZChar> buf((size_t)wlen, 0);
            MultiByteToWideChar(CP_ACP, 0, message, -1, &buf[0], wlen);
            text.assign(&buf[0]);
        }
    }
    for (size_t i = 0; i < text.size(); ++i)
        if (text[i] == '\n' || text[i] == '\r')
            text[i] = ' ';

    void* frames[24];
    USHORT depth = CaptureStackBackTrace(0, 24, frames, NULL);
    ZString stackText;
    stackText += zbase_utils::format1024(ZTEXT("base=%p"), GetModuleHandleW(NULL));
    for (USHORT i = 0; i < depth; ++i)
    {
        stackText += ZTEXT(" <- ");
        stackText += zbase_utils::format1024(ZTEXT("%p"), frames[i]);
    }

    ZERROR(ZTEXT("CRT report(%d): %s | stack: %s"), reportType, text.c_str(), stackText.c_str());
    if (returnValue)
        *returnValue = 1;
    return 1;
}
#endif

int WINAPI WinMain(HINSTANCE hInstance, HINSTANCE hPrevInstance, LPSTR lpCmdLine, int nCmdShow)
{
    zperf::resetStart();
    zperf::mark(L"process_start");
    UNREFERENCED_PARAMETER(hPrevInstance);
    UNREFERENCED_PARAMETER(lpCmdLine);
    UNREFERENCED_PARAMETER(nCmdShow);

    ZString exeDir = zbase_utils::currentModuleDirectory();

    // 命令行（宽字符）：--log-level=xxx --console
    ZCommandLineW cmdLine;
    bool wke = true;
    bool enableDevTools = false;
    bool isolatedUi = false;
    {
        ZString cmdlineW;
        wchar_t* cmdTail = GetCommandLineW();
        if (cmdTail)
        {
            int argc2 = 0;
            wchar_t** argv2 = CommandLineToArgvW(cmdTail, &argc2);
            if (argv2)
            {
                for (int i = 1; i < argc2; ++i)
                {
                    if (wcscmp(argv2[i], L"--engine=webview2") == 0) wke = false;
                    if (wcscmp(argv2[i], L"--engine=wke") == 0) wke = true;
                    if (wcscmp(argv2[i], L"--enable-devtools") == 0) enableDevTools = true;
                    // Release automation also uses the suffix-guarded, isolated test profile.
                    if (wcscmp(argv2[i], L"--test-isolated-ui") == 0) isolatedUi = true;
                    if (i > 1)
                        cmdlineW += ZTEXT(" ");
                    cmdlineW += argv2[i];
                }
                LocalFree(argv2);
            }
        }
        cmdLine.parseString(cmdlineW);
    }

    // 日志服务先行（TrayConfig::load 内部会写日志，必须先有 logger）
    ZString instanceSuffix = zbase_utils::testInstanceSuffix();
    ZString dataDir = exeDir;
    if (isolatedUi)
    {
        if (instanceSuffix.empty()) return 2;
        dataDir = zbase_utils::pathAppend(exeDir, L"..\\tmp\\" + instanceSuffix + L"\\data");
        if (!CreateDirectoryW(dataDir.c_str(), nullptr)) return 2;
    }
    ZLogService::initializeInstance(zbase_utils::pathAppend(dataDir, ZTEXT("log")),
        ZTEXT("ztrayit"), ZTEXT(""));
    ZLogger* logger = ZLogService::instance();
    logger->enableConsole(cmdLine.optionSwitch(ZTEXT("console"), false));

#ifdef _DEBUG
    _CrtSetReportHook(_crtReportToLog);
#endif

    // 配置加载（日志级别可能来自配置文件，加载后再覆盖）
    // settings/settings.xml；exe 目录旧 ztrayit.xml 存在且新路径缺失时先读旧再迁写新
    ZString settingsDir = zbase_utils::pathAppend(dataDir, ZTEXT("settings"));
    zbase_utils::pathCreateDirectoryRecursive(settingsDir);
    ZString configPath = zbase_utils::pathAppend(settingsDir, ZTEXT("settings.xml"));
    ZString legacyConfig = zbase_utils::pathAppend(dataDir, ZTEXT("ztrayit.xml"));
    bool migratedConfig = false;
    if (!zbase_utils::pathExists(configPath) && zbase_utils::pathExists(legacyConfig))
    {
        configPath = legacyConfig;
        migratedConfig = true;
    }
    TrayConfig* config = TrayConfig::instance();
    config->load(configPath);
    if (migratedConfig)
    {
        config->setConfigPath(zbase_utils::pathAppend(settingsDir, ZTEXT("settings.xml")));
        config->save();
    }

    ZString logLevel = cmdLine.optionValue(ZTEXT("log-level"));
    if (logLevel.empty())
        logLevel = config->logLevel();
    if (!logLevel.empty())
        logger->setMinLevelByName(logLevel.c_str());

    ZINFO(ZTEXT("Ztrayit %s starting: config=%s exeDir=%s"),
        TRAYIT_VERSION_TEXT, configPath.c_str(), exeDir.c_str());
    WebUi::selectEngine(wke);
    if (wke && enableDevTools) zionjsEnableDevTools(1);
    zperf::flush();
    zperf::mark(L"config_and_logger_ready");

    // 单实例（受控测试后缀仅当 ZTRAYIT_TEST_INSTANCE_SUFFIX 合法时隔离 mutex/窗口类名；默认完全不变）
    ZString suffixPart = instanceSuffix.empty() ? ZString() : (ZString(ZTEXT("_")) + instanceSuffix);
    ZString mutexName = ZString(ZTEXT("Local\\ZTrayItSingleInstance")) + suffixPart;
    ZString msgWindowClass = ZString(ZTEXT("ZTrayItAppMessageWindow")) + suffixPart;
    if (!instanceSuffix.empty())
        ZINFO(ZTEXT("Test instance suffix active: %s"), instanceSuffix.c_str());
    ZSingleInstance singleInstance;
    if (!singleInstance.tryAcquire(mutexName, msgWindowClass))
    {
        ZINFO(ZTEXT("Another instance is running; exiting"));
        ZLogService::finalizeInstance();
        return 0;
    }
    zperf::mark(L"single_instance_acquired");

    // 多语言（失败不致命：T() 退化为 key 本身）
    ZString langDir = zbase_utils::pathAppend(exeDir, ZTEXT("lang"));
    ZString defaultLang = config->language();
    if (!ZLangService::initializeInstance(langDir, defaultLang))
        ZWARN(ZTEXT("Lang service initialization failed; UI will show raw keys"));
    else if (defaultLang != ZLangService::instance()->currentLanguage())
        config->setLanguage(ZLangService::instance()->currentLanguage());

    // Profile 库（settings/profiles.xml；旧 profiles.xml 自动迁移）
    ZString profilesPath = zbase_utils::pathAppend(settingsDir, ZTEXT("profiles.xml"));
    ZString legacyProfiles = zbase_utils::pathAppend(dataDir, ZTEXT("profiles.xml"));
    if (!zbase_utils::pathExists(profilesPath) && zbase_utils::pathExists(legacyProfiles))
    {
        TrayProfileStore::instance()->load(legacyProfiles);
        TrayProfileStore::instance()->setStorePath(profilesPath);
        TrayProfileStore::instance()->save();
    }
    else
        TrayProfileStore::instance()->load(profilesPath);

    // 应用
    zperf::mark(L"data_loaded");
    TrayItApp* app = TrayItApp::instance();
    if (!app->initialize(hInstance, isolatedUi))
    {
        ZERROR(ZTEXT("App initialization failed"));
        singleInstance.release();
        TrayConfig::finalizeInstance();
        ZLogService::finalizeInstance();
        return 1;
    }
    zperf::mark(L"app_initialized");

    app->run();

    // 清理（顺序：应用 → 核心单例 → 配置 → 语言 → 日志）
    ZINFO(ZTEXT("Ztrayit message loop exited"));
    TrayItApp::finalizeInstance();
    TrayWindowScanner::finalizeInstance();
    TrayManagedWindows::finalizeInstance();
    TrayProfileStore::finalizeInstance();
    TrayConfig::finalizeInstance();
    ZLangService::finalizeInstance();
    singleInstance.release();
    ZLogService::finalizeInstance();

    return 0;
}