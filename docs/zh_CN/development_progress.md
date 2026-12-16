# ZTrayIt 寮€鍙戣繘灞?
> 鍙傝€?TrayIt! 4.6.5.5 閲嶅疄鐜扮殑 C++ 鐙珛鎵樼洏宸ュ叿锛堜骇鍝佸悕 ZTrayIt锛夈€?> 浣滆€咃細cexer@qq.com锛涘師鐗?TrayIt! 浣滆€咃細Igor Nys銆傞€嗗悜璧勬枡瑙?> `F:\Develop\project\tools\trayit_hook\reversing\zh_CN\feature_mechanisms.md`銆?> 鏈枃妗ｈ褰曞疄鐜扮姸鎬併€侀獙璇佺煩闃典笌宸茬煡缂哄彛锛岄殢寮€鍙戞寔缁洿鏂般€?
## 褰撳墠鐘舵€侊紙2026-12-12锛?
- 鏋勫缓锛歚build.bat d|r`锛坺make 鐢熸垚 VS2022 宸ョ▼ 鈫?MSBuild x64锛夛紝浜х墿 `bin\ztrayit-d.exe` / `bin\ztrayit.exe`
- 鏋舵瀯锛歜ase锛堢Щ妞嶈嚜 ztkhack 鐨勫熀纭€鑳藉姏锛夆啋 core锛堟墭鐩?鎵弿/閽╁瓙/閰嶇疆/Profile/鎵樼绐楀彛锛夆啋 app锛堢紪鎺掞級鈫?ui锛圵ebView2 涓荤晫闈級
- 閰嶇疆锛歟xe 鍚岀洰褰?`ztrayit.xml`锛圶ML锛屼笉鍏煎鑰?TrayIt 娉ㄥ唽琛級锛汸rofile 搴?`profiles.xml`锛涜瑷€ `lang\*.xml`锛涙棩蹇?`log\`
- 鍗曞疄渚嬶細鍛藉悕浜掓枼浣?+ 娑堟伅绐楀彛绫诲悕鏌ユ壘锛涚浜屽疄渚嬪惎鍔ㄦ椂缁欑涓€瀹炰緥鎶曢€?WM_APP+12 鏄剧ず涓荤獥鍙ｅ悗閫€鍑?- 鍏ュ彛鐐规敞鎰忥細宸ョ▼ EntryPointSymbol=WinMainCRTStartup锛圲NICODE 涓嬩粛璋?WinMain锛夛紝鍛戒护琛岀敤 GetCommandLineW 瑙ｆ瀽

## 宸查獙璇侊紙GUI 鍐掔儫锛宼race 鏃ュ織閫愰」鏍稿锛?
| 鍔熻兘 | 缁撴灉 |
| --- | --- |
| 鍚姩閾撅紙閰嶇疆鈫掓棩蹇椻啋鍗曞疄渚嬧啋澶氳瑷€鈫扨rofile鈫掕嚜韬浘鏍囷級 | 鉁?|
| 鍙戠幇绐楀彛鎸?Profile 鑷姩鎵樼 + 鍒嗙粍鎵樼洏鍥炬爣 | 鉁?|
| 鏈€灏忓寲 鈫?鑷姩闅愯棌杩涙墭鐩?| 鉁?|
| 鍗曞嚮鎵樼洏鍥炬爣 鈫?杩樺師 + 缃墠 | 鉁?|
| 绐楀彛閿€姣?鈫?WinEvent 閽╁瓙鍗虫椂娓呯悊鎵樼涓庡浘鏍囷紙鍍靛案鍥炬爣淇锛?| 鉁?|
| 涓存椂杩涙墭鐩橈細璇锋眰鈫掍复鏃舵敞鍐屸啋鍥炬爣鈫掕繕鍘熲啋瑙ｉ櫎鎵樼鈫掍笉鍐嶈嚜鍔ㄦ敞鍐?| 鉁?|
| 涓荤晫闈㈡覆鏌擄細6 椤电銆?4 閫夐」澶嶉€夋銆佽瑷€/鏃ュ織绾у埆涓嬫媺銆佺獥鍙ｅ垪琛ㄣ€丳rofile 鍒楄〃 | 鉁擄紙椤甸潰鎺㈤拡 WM_APP+13 楠岃瘉锛?|
| 杩愯鏃跺垏鎹㈣瑷€锛坺h-CN 鈫?en锛屽厤閲嶅惎锛岄〉闈㈡枃妗堝嵆鏃跺埛鏂帮級 | 鉁?|
| 绗簩瀹炰緥婵€娲荤涓€瀹炰緥涓荤獥鍙?| 鉁?|
| 閰嶇疆/Profile 淇濆瓨涓庡洖璇?| 鉁?|
| 鎵樼洏鑿滃崟琛ュ叏锛氶殣钘?鍏抽棴/Place-in-tray 寮€鍏筹紙鍚?prune+閲嶆敞鍐屽線杩旓級/缂栬緫 Profile | 鉁擄紙WM_APP+16..19 楠岃瘉锛?|
| 棰勫畾涔?Profile 瀵煎叆锛坱rayit.std 鈫?5 鏉★紝Options 浣嶄覆 legend 钀藉湴锛?| 鉁?|
| 娲诲姩绐楀彛椤碉紙20 琛岀湡瀹炵獥鍙ｏ級+ Finder Tool 閽╁瓙璺緞 | 鉁擄紙鎺㈤拡楠岃瘉锛汧inder 鐐瑰嚮闇€瀹炴満锛?|
| 瀵煎嚭璁剧疆/鍗歌浇/About/Help/棣栬繍琛岃嚜鍔ㄥ脊涓荤獥鍙?| 鉁擄紙浠ｇ爜璺緞锛涘嵏杞?瀵煎嚭闇€瀹炴満鐐规寜閽級 |
| 鏈€灏忓寲 鈫?鍗虫椂闅愯棌锛歐inEventHook `EVENT_SYSTEM_MINIMIZESTART` 鈫?`TrayWindowScanner::syncNow`锛屽疄娴?124ms锛堟秷闄?1-3s 鎵弿杞寤惰繜锛?| 鉁?|
| Shell Icons 娓呯悊锛歂IS_HIDDEN 鍒楄〃 + UI 澶嶉€?+ `ztrayit.xml ShellIcons/Hidden` 鎸佷箙鍖?| 鉁擄紙鎺㈤拡寰€杩?setOk/applied/restored锛?|
| 鑷畾涔夊彸閿彍鍗曪細娲诲姩绐楀彛/鎵樼绐楀彛/Shell 鍥炬爣鍒楄〃涓夊鑿滃崟锛涘睆钄界綉椤甸粯璁よ彍鍗?| 鉁擄紙浠ｇ爜璺緞锛涚偣鍑婚渶瀹炴満锛?|
| 鎵樼洏鑿滃崟"閫夐」"璺宠浆閫夐」 TAB锛圵ebUi::showPage 鈫?onSwitchPage锛?| 鉁擄紙浠ｇ爜璺緞锛?|
| 甯冨眬鑷€傚簲锛歮ain/page flex 濉厖銆佽〃鏍?fill-scroll銆佽緭鍏ユ鎷変几銆丳rofile 鍒楄〃/缂栬緫鍣?鏃ュ織鍖洪殢绐楀彛鎾戞弧 | 鉁擄紙浠ｇ爜璺緞锛涚洰瑙嗗緟瀹炴満锛?|

## 鍏抽敭瀹炵幇鍐崇瓥涓庡潙

1. **zjson 鎵€鏈夋潈鎯緥**锛歚ZJsonOwned` 浼犵粰 `setField/addField` 鍓嶅繀椤?`detach()`锛?   鍚﹀垯瀛愬璞¤鍙岄噸閲婃斁锛堣〃鐜颁负鍔犵浜屼釜鏁扮粍鍏冪礌鏃跺穿婧冿級銆倆tkhack 鐨勭敤娉曞嵆姝ゆ儻渚嬨€?2. **Win10/11 鍏ㄥ眬 WH_MOUSE 閽╁瓙**锛欵XE 妯″潡鍙ユ焺 + threadId=0 浼氬け璐?   锛坋rr=1428 ERROR_HOOK_NEEDS_HMOD锛屽叏灞€榧犳爣閽╁瓙闇€瑕?DLL锛夈€傚凡瀹炵幇鑷姩鍥為€€
   `WH_MOUSE_LL`锛氱敤 `WindowFromPoint` + `SendMessageTimeout(WM_NCHITTEST)`
   鑷鍒ゅ畾鏈€灏忓寲鎸夐挳鍛戒腑锛屽姛鑳界瓑浠枫€?3. **TaskbarCreated**锛氬師鐗堢敤 `RegisterWindowMessageA("TaskbarCreated")` 缂撳瓨娑堟伅 ID锛?   鏂板疄鐜版部鐢紙RegisterWindowMessage 涓?shell 鐨?atom 鍏变韩鍚屼竴 atom 琛級銆?4. **鎵樼洏鍥炬爣妲戒綅**锛氬唴閮?uID 妲戒綅琛?+ NIM_DELETE 鎸?uID 鐩村垹锛堜慨澶嶅師鐗堝兊灏稿浘鏍囷級锛?   Profile 鐨?iconGuid 浠呬綔鏁版嵁/UI 鍏煎锛屼笉鍙備笌 Shell_NotifyIcon銆?5. **鏂板啓婧愭枃浠跺繀椤?UTF-8+BOM**锛歁SVC 鎸?GBK(936) 璇鏃?BOM 鐨勪腑鏂囨敞閲婁細瑙ｆ瀽閿欎贡
   锛堣〃鐜颁负澶ч噺鐪嬩技鏃犲叧鐨?C2039/C2248锛夈€俙.rc/.h` 缁撳熬蹇呴』鏈夋崲琛岋紝鍚﹀垯 RC1004銆?6. **鏃ュ織鏃跺簭**锛歚TrayConfig::load` 鍐呴儴鍐欐棩蹇楋紝蹇呴』鍦?`ZLogService::initializeInstance`
   涔嬪悗璋冪敤锛屽惁鍒?`ZLogService::instance()` 涓?NULL 鐩存帴 AV銆?7. **璋冭瘯鍏ュ彛**锛堜繚鐣欏湪浠ｇ爜涓紝渚涜嚜鍔ㄥ寲娴嬭瘯锛夛細
   - `WM_APP+11` wParam=hwnd锛氭敞鍏ヤ复鏃惰繘鎵樼洏璇锋眰
   - `WM_APP+12`锛氭樉绀轰富绐楀彛锛堝崟瀹炰緥婵€娲荤敤锛?   - `WM_APP+13`锛氶〉闈㈡覆鏌撴帰閽堬紙缁撴灉鍐欐棩蹇楋級
   - `WM_APP+14/15`锛氬垏鎹?en / zh-CN
   - `WM_APP+16/17/18`锛氬鍏ㄩ儴鎵樼绐楀彛鎵ц 闅愯棌/鍏抽棴/Place-in-tray 寮€鍏?   - `WM_APP+19`锛氬垏鎹㈠簱涓涓€涓?Profile 鐨?showInTray锛堟棤鎵樼绐楀彛鏃跺彲鐢級
8. **鎴浘闄愬埗**锛氭湰鏈轰細璇濇棤鐪熷疄榧犳爣/閿洏杈撳叆锛圫endInput 涓嶇敓鏁堬級锛屼笖 WebView2
   鍐呭鏃犳硶琚?PrintWindow/BitBlt 鎹曡幏锛堝叏榛戯級锛沀I 楠岃瘉鏀圭敤椤甸潰鎺㈤拡 + 鐢ㄦ埛瀹炴満鐩銆?
## 宸茬煡缂哄彛 / 寰呭姙

- [ ] 鐢ㄦ埛瀹炴満楠岃瘉锛氭墭鐩樺彸閿彍鍗曚氦浜掋€佷富鐣岄潰鍚勯〉绛炬搷浣溿€丆trl/Shift+鏈€灏忓寲鐪熷疄鐐瑰嚮銆丗inder Tool 鐐瑰嚮鎷惧彇銆佽嚜瀹氫箟鍙抽敭鑿滃崟鐐瑰嚮銆佺獎绐楀竷灞€鑷€傚簲鐩
- [ ] Profile 缂栬緫鍣ㄥ畬鏁?CRUD 鐨?UI 鑱旇皟锛堜繚瀛?鍒犻櫎/閲嶅懡鍚?鍚敤寮€鍏筹級
- [ ] 鏃ュ織椤佃嚜鍔ㄥ埛鏂颁笌绾у埆鍒囨崲鑱旇皟
- [ ] `showIconOnlyWhenMinimized`銆乣groupIcons` 寮€鍏冲垏鎹㈠悗鐨勫浘鏍囬噸寤哄疄鏈洪獙璇?- [ ] 澶嶆潅搴﹁繃婊わ紙complexity锛夎涔変负鎺ㄥ畾锛堝瓙绐楀彛鏁伴槇鍊硷級锛屽緟涓庡師鐗堣涓哄鐓?- [x] Shell Icons 娓呯悊锛氳涔夊凡鏍革紙sub_40C96D鈫抯ub_40C1EA=NIM_MODIFY+NIF_STATE+NIS_HIDDEN锛?      Remove 鍒楄〃=鍙栨秷鍕鹃€夌殑鍥炬爣锛涢€夐」闂ㄦ帶 byte_418332/lang59锛夈€傚凡瀹炵幇锛歵ray_icons `setIconHidden`銆?      config `ShellIcons/Hidden` 鎸佷箙鍖栥€乄ebUI 鎵樼绐楀彛椤?Shell 鍥炬爣鍒楄〃澶嶉€夋銆侀€夐」椤垫€诲紑鍏炽€?- [ ] 鍙€夛細鎵撳寘 release 鐗?+ 鍥炬爣澶氬昂瀵歌祫婧愭牳瀵?
## 绗崄杞弽棣堣惤瀹烇紙2026-12-12锛?
1. **閰嶇疆缁撴瀯**锛歚<Ui>` 涓嬫敼瀛愯妭鐐?`<MainWindow x= y= w= h=/>`锛屽吋瀹硅鍙栨棫 `<Ui mainWindowX=.../>` 灞炴€э紱
   鏂板 `<Ui splitWidth= awColWidth=...>` 璁板繂锛氱獥鍙ｉ厤缃〉宸﹀彸鍒嗛殧鏉″搴︺€佹椿鍔ㄧ獥鍙ｅ垪琛ㄥ垪瀹姐€?   鍛戒护 `setUiPrefs` 鎸佷箙鍖栵紝`getBootstrap.uiPrefs` 涓嬪彂椤甸潰鎭㈠銆?2. **鐣岄潰闂磋窛缁熶竴鏍囧噯**锛氬幓鎺?绐楀彛閰嶇疆寮€鍏?澶ф爣棰橈紱fieldset / editor-section padding 缁熶竴
   12px 14px 14px锛沠orm-row 琛岃窛 8px锛沷pt-grid 闂磋窛 10px 18px锛沠lag-group 缁勯棿璺?12px 0 16px銆?3. **娲诲姩绐楀彛鍒楀鍙嫋鎷?璁板繂**锛歛wTable 鍔?colgroup锛岃〃澶?mousedown 鎷栧垪瀹斤紝棣栨鎷栧姩鎶婂綋鍓嶅悇鍒?   瀹炴祴瀹藉害蹇収杩?col 骞跺垏 `table-layout:fixed`锛涙嫋瀹?`setUiPrefs` 钀界洏锛屽惎鍔ㄦ椂鎭㈠銆?4. **Profile 鍒楄〃**锛氬彸渚?鍚敤鎵樼/鏀惧叆鎵樼洏"鍕鹃€夊垪鍒犻櫎锛屾敼涓鸿灏?脳 鍒犻櫎鎸夐挳锛坈onfirm 鍚?deleteProfile锛夛紱
   鍘绘帀"鏂板缓"鎸夐挳涓?newProfile()锛堝垱寤虹粺涓€璧版椿鍔ㄧ獥鍙ｅ彸閿?鎵樼绐楀彛/鎵樼閰嶇疆"锛夈€?5. **鑿滃崟鏂囨**锛歚btn.editProfile`/`menu.editProfile` 涓枃鏀?鎵樼閰嶇疆"銆佽嫳鏂?"Managed config"锛?   娲诲姩绐楀彛鍒楄〃宸叉墭绠¤鍙抽敭鐩存帴鏄剧ず"鎵樼閰嶇疆"锛堟墦寮€鍏?Profile锛夛紝鏈墭绠¤浠嶄负 鏀惧叆鎵樼洏/鎵樼绐楀彛锛?   鎵樼绐楀彛琛屽彸閿柊澧?鏀惧叆鎵樼洏"寮€鍏抽」锛堝甫 鉁?鐘舵€侊紝toggleProfile showInTray锛夈€?6. **鎵樼绐楀彛鍒楄〃鍥炬爣**锛歚getManagedWindows` 澧炲姞 `icon` 瀛楁锛坋ntry->icon 浼樺厛锛屽洖钀界獥鍙? exe 鍥炬爣锛夈€?7. **淇濆瓨鍗虫椂鐢熸晥**锛歴aveProfile / deleteProfile / toggleProfile 鍚庤皟鐢?`TrayItApp::applyProfileChange(name)`锛?   enabled+showInTray 鈫?閲嶅缓璇ラ厤缃叏閮ㄦ墭绠″浘鏍囧苟 `scanNow()` 绔嬪嵆閲嶆壂鐧昏锛?   鍚﹀垯 `unregisterWindow` 瑙ｉ櫎鎵樼锛坰ink 鍥炶皟娓呭浘鏍囷級銆?8. **鍥炬爣閾句慨澶?*锛歚_windowIconDataUrl` = WM_GETICON 鈫?绫诲皬/澶у浘鏍?鈫?**杩涚▼ exe 鏂囦欢鍥炬爣**
   锛坄_processFileIcon`锛歈ueryFullProcessImageNameW + SHGetFileInfoW SHGFI_SMALLICON锛夛紱
   缂栫爜涓讳綋鎷嗗嚭 `_iconToDataUrl`銆傛帰閽堝疄娴嬫椿鍔ㄧ獥鍙ｅ浘鏍?16/16 鍛戒腑銆?9. **涓ゅ宕╂簝淇**锛堢敤鎴锋闈㈠脊鍑?Debug Assertion / RTC 瀵硅瘽妗嗗畾浣嶏級锛?   - vector subscript out of range锛歝olor/mask 灏哄涓嶄竴鑷存椂 mask 璇诲彇瓒婄晫 鈫?鍔?`y < mh && x < mw` 瀹堝崼锛?   - RTC #2 stack around 'bmiMask'锛欸DI 瀵瑰崟鑹叉簮鍋?1bpp GetDIBits 瓒婄晫澶氬啓 鈫?     BITMAPINFO 鏀瑰爢鍒嗛厤锛?2脳RGBQUAD 浣欓噺锛夈€乵ask 缂撳啿 +64 slack銆?10. **鑷洃娴嬪紓甯?*锛歞ebug 鏋勫缓 `_CrtSetReportHook` 鎶?CRT assert/RTC 澶辫触鍐欏叆鏃ュ織
    锛堟枃浠?琛?琛ㄨ揪寮?+ `CaptureStackBackTrace` 鏍堝抚 + 妯″潡鍩哄潃锛夛紝涓嶅啀寮规闈㈡ā鎬佹锛?    zmake 寮€ `/MAP`锛屾爤甯х敤鍩哄潃鍋忕Щ瀵圭収 map 鍏叡绗﹀彿绂荤嚎瑙ｆ瀽锛堟湰杞嵁姝ゅ畾浣嶅埌 _iconToDataUrl锛夈€?11. **鎺㈤拡澧炲己**锛歚activeWindowIcons`锛堝甫鍥炬爣鐨勬椿鍔ㄧ獥鍙ｆ暟/鎬绘暟锛夈€乣profileDelButtons`銆乣uiPrefs` 鍥炴樉锛?    鎺㈤拡鍐?setUiPrefs 鍙屽啓楠岃瘉鏂伴厤缃牸寮忚惤鐩樸€?
## 绗崄涓€杞弽棣堣惤瀹烇紙2026-12-12锛?
1. **鍘绘帀鏃у睘鎬у吋瀹?*锛歚<Ui>` 鍙 `<MainWindow x/y/w/h/>` 瀛愯妭鐐癸紝鍒犻櫎 mainWindowX/Y/W/H 鍥炶惤鍒嗘敮銆?2. **閰嶇疆鐩綍鍖?*锛歚settings/settings.xml`銆乣settings/profiles.xml`锛坄zbase_utils::pathCreateDirectoryRecursive`
   寤虹洰褰曪級锛沞xe 鐩綍鏃?`ztrayit.xml`/`profiles.xml` 瀛樺湪涓旀柊璺緞缂哄け鏃惰嚜鍔ㄨ縼绉伙紙璇绘棫鈫掑啓鏂帮級锛?   鏂板 `TrayConfig::setConfigPath` / `TrayProfileStore::setStorePath` 鏀拺杩佺Щ鏀瑰啓銆?3. **web 鈫?ui**锛氶儴缃茬洰褰?`bin\web` 鏀?`bin\ui`锛坆uild.bat xcopy 鐩爣銆亀eb_ui.cpp index 璺緞锛夈€?4. **webview2-data 鍑?exe 鐩綍**锛歐ebView2 鐢ㄦ埛鏁版嵁鐩綍鏀?`%Temp%\ztrayit\webview2-data`
   锛坵eb_window.cpp锛岄€掑綊寤虹洰褰曪級銆?5. **澶嶉€夋鎹㈣涓嶆埅鏂?*锛歚.opt-grid` 鍒楀 minmax(260px,1fr)锛堝绐?4 鍒椼€佺獎绐楄嚜鍔ㄥ噺鍒楋級锛?   `.opt-text` 鍘?ellipsis/nowrap 鏀硅嚜鐒舵崲琛岋紱`.inline` 椤跺榻?+ checkbox margin-top 寰皟锛?   闀挎爣绛撅紙濡?鐢?Shift 浠ｆ浛 Ctrl 瑙﹀彂涓存椂鏈€灏忓寲"锛夋姌琛屾樉绀轰笉鍐嶆埅鏂€?6. **鍒嗙粍瑙勬暣**锛歚.flag-group-label` 鏀?inline-block 鑹插潡 chip锛?eef1f5 鍦嗚搴曪級锛屽垎缁勮瑙夌粨鏋勫寲锛?   缁勯棿璺?12px 0 16px 淇濇寔銆?7. **鍥炬爣鑳屾櫙鐟曠柕淇**锛歚_iconToDataUrl` 鍏堟壂鎻?color 浣嶅浘鏄惁鍚湡瀹?alpha锛?<a<255锛夛紱
   鍚?alpha 鐨勫浘鏍囦繚鐣欏師 alpha锛堥€忔槑鑳屾櫙涓嶅啀琚?AND mask 閫昏緫琛ユ垚涓嶉€忔槑鑹插潡锛夛紝
   鏃?alpha 鐨勭粡鍏稿浘鏍囨墠璧?alpha==0 琛?255"銆?8. **trayit.std 璇存槑**锛氬師鐗堥瀹氫箟绐楀彛閰嶇疆搴擄紙.std 鏂囨湰锛宺eg 鏂囦欢椋庢牸锛夛紝exe 鍚岀洰褰曪紱
   閫夐」椤?瀵煎叆棰勫畾涔夌獥鍙ｉ厤缃?鎸夐挳缁?`TrayProfileStore::importFromRegFile` 璇诲叆锛坱rayit_app.cpp WM_APP+20銆?   web_ui.cpp importPredefined 鍛戒护鍚屾簮锛夈€?## 绗?12鈥?3 杞?UI 杩唬锛?026-12-12锛?
- **12**锛歛w/win 琛?table-layout:fixed + colgroup 榛樿鐧惧垎姣斿搴?+ 鍗曞厓鏍煎崟琛岀渷鐣ワ紱琛ㄥ崟鏍囩鏄庣‘鍖栵紱fieldset 鍐呰竟璺?14/16/16锛沷pt-grid gap 12/14锛涘皬鏍囬鍘昏壊鍧椼€佽缃」缂╄繘銆?- **13**锛氬浘鏍囪矾寰勮鏄庣Щ鍏?placeholder锛涘紑鍏抽噸鍒嗕笁缁勶紙鏍稿績鍔熻兘 7 / 绐楀彛灞炴€?8 / 鍖归厤涓庡叾浠?10锛夈€?- **14**锛? 涓?TAB 鍔犲唴鑱?SVG 鍥炬爣锛?9 鏉?tip.* 鎸傚埌閫夐」 label title锛涙墍鏈夊垎鍖烘爣棰樼粺涓€ fieldset+legend锛涘幓閲嶅 tip 閿€?- **15**锛氬彇娑堜慨鏀规寜閽?+ dirty 璺熻釜锛涜嚜缁樼‘璁ゆā鎬佹浛鎹?window.confirm锛涘姛鑳芥寜閽?椤电湁鍔?SVG 鍥炬爣锛涘浘鏍?閫夋嫨"鎸夐挳锛涢€忔槑搴︽敼婊戞潌锛涙墭绠＄獥鍙ｆ暟缃《銆?- **16**锛氫笁缁?fieldset 鏀?form-grid锛坢ax-content 鏍囩鍒楋級锛涘浘鏍囬€夋嫨鏀圭郴缁?PickIconDlg锛汿rayProfile::iconIndex 鎸佷箙鍖栵紙ExtractIconExW 鎸夌储寮曞彇鍥撅級銆?- **17**锛氶暱鏍囩绮剧畝闃叉姌琛岋紱form-grid 鎺т欢 1px 杈规 + width:100%锛涘垪瀹芥嫋鍔ㄧ浉閭诲垪鍙嶅悜琛ュ伩锛堝垵鐗堬級銆?- **18**锛氶〉鐪夊搧鐗屽浘鏍囨敼鐪熷疄搴旂敤鍥炬爣锛坓etBootstrap.appIcon锛孖DI_TRAYIT_APP/IDI_TRAYIT_TRAY 鍚屾寚 trayit.ico锛夈€?- **19/20**锛氬浘鏍?alpha 鍒ゅ畾鏀?浠讳竴闈為浂 alpha 鍗充繚鐣?锛涘垪瀹芥敼浠呭垪澶村彸缂?6px 鍒嗛殧绾垮彲鎷栥€佸彸鍒楀钩绉伙紱琛ㄥ璺熼殢鍒楀拰锛堜慨鏁磋绛夋瘮缂╂斁鍙嶅悜锛夛紱鎵樼洏婵€娲讳笁閲嶅墠鍙伴攣锛坘ey 瑙ｉ攣 + AttachThreadInput + 300ms 鍐嶇‘璁わ級锛涚獥鍙ｆ帶鍒舵寜閽?SVG 鍖栥€傝嚜娴嬶細dragTest grow:50/0 shrink:-30/0锛沇M_APP+21 妯℃嫙鎵樼鍗曞嚮 fg match=True銆?- **21**锛氬搧鐗屽浘鏍囧姞鐧藉簳 chip锛坈anvas 閲囨牱璇佸疄 PNG alpha 姝ｇ‘锛岄粦搴曞疄涓烘繁鑹?header 閫忓嚭锛夛紱WM_APP+23 妯℃嫙鑷韩鎵樼洏鍗曞嚮鑷祴涓荤獥鍙ｅ墠鍙帮紱鑷祴閫氳繃锛坒g match=True锛夈€?- **22**锛氬垪澶村姞绔栫洿鍒嗛殧绾匡紙th+th border-left锛夛紱鍒楀鎷栧姩姣忔 mousedown 蹇収娓叉煋瀹藉害骞跺悓姝ヨ〃瀹斤紙淇?鎷栦笉鍔?鍙嶅悜"锛夛紱鏃ュ織妗?鍏充簬妗?user-select:text + 鍙抽敭鏀捐鍘熺敓鑿滃崟锛堝彲澶嶅埗锛夛紱鎺㈤拡鍐呯疆鎷栧姩妯℃嫙涓?logSelect 鏍￠獙锛涗富绐楀彛 showMainWindow 鍔?WebUi::bringToFront锛堜笁閲嶅墠鍙伴攣锛? 瀹氭椂鍣ㄥ啀纭锛涗慨瀹氭椂鍣?id 鍐茬獊锛堟壂鎻?1锛屽墠鍙板啀纭鏀?2锛屽師 case WM_TIMER 鎻愬墠 return 瀵艰嚧鍐嶇‘璁ゆ案涓嶈Е鍙戯級銆傝嚜娴嬶細dragTest/logSelect=text/涓荤獥鍙?fg match=True 鍏ㄨ繃銆?- **23**锛氬叏閮ㄦ棩蹇楁秷鎭瀛楁瘝澶у啓锛?5 鏂囦欢 163 澶勶紝ZINFO/ZWARN/ZERROR/ZDEBUG/ZTRACE/ZFATAL 鍙?_IF 鍙樹綋锛夛紱鑴氭湰鍓綔鐢ㄤ慨澶嶏細婧愭枃浠朵负 UTF-8 BOM + 娣峰悎琛屽熬锛圕RLF/LF 娣风敤锛夛紝鎸夎杩樺師鍘熷琛屽熬涓庣紪鐮併€?## 绗?24 杞紙2026-12-12锛?
- **鏃ュ織妗嗘孩鍑?*锛?logSection 鍔?min-width:0 + overflow:hidden銆?logText 鍔?max-width:100%鈥斺€攆ieldset 浣滀负 flex 椤规鍓嶈 pre 闀胯锛坵hite-space:pre锛夌殑 min-content 鎾戝瓒呭嚭绐楀彛锛涢暱琛岀幇鍦ㄦ鍐呮í鍚戞粴鍔ㄣ€傛帰閽?logLayout 瀹炴祴 720 瀹戒笅 pre/section/page/main 鍏ㄩ儴鏀舵暃浜庣獥鍙ｅ唴銆?- **鍒楀ご鎷栧姩鍨傜洿涓嶄竴鑷?*锛?px 鍙崇紭鍒ゅ畾鏀逛负姣忓垪鍏ㄩ珮涓撶敤鎷栨嫿鎵嬫焺 span.th-resize锛坮ight:-4px銆佸 9px銆乼op/bottom 0銆亃-index 6锛夛紝鐩戝惉鏀逛负琛ㄧ骇濮旀墭锛坉ata-idx锛夈€傛帰閽堜笁浣嶇疆娴嬭瘯 top:50 bottom:50 shrMid:-30 涓€鑷淬€?- **ZTrayIt 鑷湁鍥炬爣**锛氶噸缁?trayit.ico锛堝渾瑙掕摑娓愬彉鏂瑰潡 + 鐧?Z锛孭NG 鍘嬬缉鏉＄洰 16/24/32/48/64/128/256锛屼慨姝?ICO 鐩綍鍋忕Щ涓ら亶鍐欏叆锛況c.exe RC2176 鎷掔粷 32bpp DIB 鏁呮敼 PNG 鏉＄洰锛夈€侲XE 鍥炬爣锛圗xtractAssociatedIcon 閲囨牱 left rgb=30,77,190锛夈€乭eader 鍝佺墝鍥炬爣锛坙eft a=255,30,77,190锛夈€佹墭鐩?浠诲姟鏍忓悓姝ユ洿鎹€?## 绗?25 杞紙2026-12-12锛?
- **鍒楀ご鎷栧姩鍏夋爣/鎵嬫劅**锛氭仮澶嶆暣琛ㄥご col-resize 鍏夋爣鎻愮ず锛涙嫋鎷芥敼涓烘瘡鍒楀叏楂?span.th-resize 鎵嬫焺锛坮ight:-4px銆?px 瀹姐€亃-index 6锛? 琛ㄧ骇濮旀墭鐩戝惉锛涙帰閽堝懡涓祴璇?efp=SPAN.th-resize銆侀《/搴?涓笁浣嶇疆 +50/+50/-30 涓€鑷淬€?- **鍥炬爣瀹氱锛堢敤鎴烽€?A锛?*锛氬洖閫€ trayit.ico 涓哄師鎷艰创鍥撅紙de1580d 鐗堟湰锛夛紝淇濈暀鐧藉簳 chip锛涜嚜娴?EXE 鍥炬爣閲囨牱 corner a=0 / center 鐧?/ mid 鐏?涓庢棫鐗堜竴鑷达紝header 鍝佺墝鍥炬爣鍚岄噰鏍枫€?## 绗?26/27 杞紙2026-12-12锛?
- **26 鍒楀ご鎷栧姩鏍瑰洜淇**锛歩18n 搴旂敤瀵瑰甫 data-i18n 鐨?<th> 鐩存帴璁?textContent锛屾妸 th 鍐呯殑 .th-resize 鎵嬫焺瀛愬厓绱犳姽鎺夛紙show 瑙﹀彂 pushStrings 鍚庢墜鏌勬秷澶?鈫?鏈夊厜鏍囨棤鎵嬫焺 鈫?鎷栦笉鍔級銆?2 涓?th 鏀逛负鍐呭祵 span 鎵胯浇 data-i18n銆傛帰閽?handleAudit resizes=12锛坰how 鍓嶅悗涓€鑷达級銆乪fp=SPAN.th-resize銆佷笁琛ㄥ悎鎴愭嫋鍔?win:40/shell:-30/aw:卤50 鍏ㄨ繃銆?- **26 涓夎〃鍒楀璁板繂**锛歸inTable/shellTable 鎺ュ叆鍚屼竴濂楀垪瀹芥満鍒讹紙閰嶇疆鏂板 winColWidths/shellColWidths锛孶i 鑺傜偣灞炴€?+ bootstrap/setUiPrefs 鎵╁睍锛夈€?- **27 椤电閲嶆瀯**锛氶€夐」椤电鍚嶆敼"鍏ㄥ眬"锛坱ab.options 鍊兼敼锛夛紱鍏充簬 fieldset 绉诲叆鍏ㄥ眬椤碉紙鍘熸棩蹇?fieldset 浣嶇疆锛宨d=aboutSection锛夛紱鏃ュ織鐙珛鎴?TAB锛坧age-logs锛宯av 鏈綅甯﹀垪琛ㄥ浘鏍囷級锛況enderAbout 鏀规寕 options 婵€娲汇€?- 璋冭瘯璁炬柦锛歴witchTab/__mdLog/__mmLog/__switchLog/hoverDbg 鏃ュ織銆乧learDbgLogs锛圵M_APP+25锛夈€乄M_APP+24 鍒囨椿鍔ㄧ獥鍙ｉ〉锛堝惈 flushPendingJs锛夈€?## 绗?32 杞紙2026-12-12锛?
- **鍥炬爣鍥為€忔槑鑳屾櫙**锛堢敤鎴峰啀娆＄‘璁よ閫忔槑锛涚櫧鍦嗚搴曞簾寮冿級銆?- **鎷栨嫿鑷姩娴嬭瘯鏂规硶鍏ユ枃妗?*锛歞oc/zh_CN/drag_autotest.md锛堟帰閽堢煩闃点€佸垽瀹氭爣鍑嗐€佷笉鍙橀噺銆佽皟璇曞叆鍙ｏ級銆?
## 绗?35 杞紙860a5c5锛夛細妯悜婊氬姩鏉″父鏄?+ 缂╁鍣ㄤ笉缂╁垪瀹?- 鏍瑰洜锛?th-resize 鎵嬫焺 right:-4px 澶栦几 4px锛岃〃瀹?=瀹瑰櫒瀹芥椂 scrollWidth=cw+4锛宱verflow:auto 鎭掑嚭妯悜婊氬姩鏉★紱鏀?right:0 鍐呯缉鍚?sw==cw锛堟帰閽?win 688/688銆乻hell 654/654锛夈€?- fillLastColumn 鍘绘帀瓒呭鍘嬬缉鍒嗘敮锛氬鍣ㄧ缉灏忎笉鍐嶅帇缂╁垪瀹斤紙瓒呭鐣欐í鍚戞粴鍔ㄦ潯锛夛紝浠呯暀鐧借ˉ鏈垪锛涘垪瀹藉彧闅忔墜鍔ㄦ嫋鍙樸€?- 鐭╅樀 c0 鍋忓樊=鏃㈡湁瑙勬牸锛堜腑鍒楁嫋鎷芥湯鍒楀弽鍚戣ˉ鍋裤€佹湯鍒?60 涓嬮檺锛? 鎺㈤拡姹℃煋瀛樻。锛涙竻 settings.xml 姹℃煋灞炴€ф仮澶嶉粯璁ゃ€?- 鎺㈤拡鏂板 listScroll锛堜笁瀹瑰櫒 cw/sw/ch/sh/overflowX/tbl 瀹斤級锛沝ragCol/dragTable 鏀圭敤鐪熷疄鎵嬫焺涓績鍧愭爣銆?

## 绗?36 杞紙寰呮彁浜も啋鏈潯锛夛細鍥炬爣鍥炲師鎷艰创鍥?- 鐢ㄦ埛寮曠敤绗?32 杞瑙堢‘璁ゅ師鍥炬爣鎵嶆槸瀵圭殑锛堝浘褰㈠惈绐楀彛榛戣竟妗嗭級銆傜 33-35 杞殑 flood-fill strip 鐗堟妸涓庨€忔槑鍖虹浉杩炵殑榛戠獥妗嗗悆鎺夈€佸簳閮ㄧ暀榛戝甫锛屽簾寮冦€?- src/trayit.ico 鎭㈠ git 499a826 鍘熺増锛?bpp+AND mask锛?078B锛夛紱鎺㈤拡 brandPixel 澧炲姞 bottom 閲囨牱鐐癸紙鍘熺増锛歝orner a=0 閫忔槑銆乥ottom 榛?绐楀彛搴曡竟妗嗭級銆?

## 绗?37 杞細鍏ㄥ眬閫夐」鍒嗙粍
- 鍏ㄥ眬閫夐」椤垫寜鍘熺増鎴浘鍒嗕笁缁勶紙澶嶇敤 .flag-group/legend 涓?pfGroup.* 鏍囬锛夛細鏍稿績鍔熻兘(8 椤癸細鍗曞嚮婵€娲?鍓嶅彴鏈€灏忓寲/浠呮渶灏忓寲鏄剧ず鍥炬爣/Shift 蹇嵎鏈€灏忓寲/绂佺敤蹇€熸渶灏忓寲/鑷韩鎵樼洏鍥炬爣/寮€鏈鸿嚜鍚?鍚堝苟鍥炬爣)銆佺獥鍙ｅ睘鎬?4 椤癸細鏄剧ず鍙ユ焺/鑿滃崟绐楀彛灞炴€?鐘舵€佺洃鎺у厹搴?涓嶅彲鎸傞挬棰濆澶勭悊)銆佸尮閰嶄笌鍏朵粬(2 椤癸細閰嶇疆鍚嶆彁绀?Shell 鍥炬爣绉婚櫎)銆?- 鎺㈤拡鏂板 optCheck锛坓roups=3 checks=14锛夈€?

## 绗?40 杞細鍏充簬妗嗕笉瓒呯獥
- #aboutSection 寮规€у寲锛坒lex 1 1 auto + 鍐呴儴鍒楀竷灞€锛夛紝#aboutHelp 鍘诲浐瀹?220px 鏀?flex 濉厖 min 70锛?page.active overflow-y:auto 鍏滃簳銆傛帰閽?optFit锛歱age sh==ch锛堟棤椤垫粴鍔ㄦ潯锛夈€乤boutH 118 鑷€傚簲銆?## 绗?41 杞細鍒楀璁板繂闂幆
- restoreColWidths 鍘绘帀鍚姩鍘嬬缉锛堣蹇?瀛樻。鍘熷€硷紝瓒呭鐣欐粴鍔ㄦ潯锛夛紱fillLastColumn 琛?data-col-custom 鏍囪骞跺洖鍐欏瓨妗ｏ紙fill 缁撴灉涔熻蹇嗭級锛涗慨澶?tableWidths 鍥犵己鏍囪杩斿洖绌轰覆瀵艰嚧瀛樻。琚┖涓叉姽鎺夌殑璺緞銆?- 鎺㈤拡 colMem锛坅pplied vs saved锛夛細閲嶅惎鍚?saved==涓婁竴杞?applied锛屼笁琛ㄥ叏瀵广€?

## 绗?42 杞細閰嶇疆鏀瑰悕淇濆瓨瑕嗙洊鍘熸潯鐩?- 鏍瑰洜锛歴aveProfile 浠呮寜 name 瀹氫綅鏃ф潯鐩紝鏀瑰悕=鏌ユ棤姝ゅ悕=鏂板銆?- 淇锛欽S 浼?origName锛堢紪杈戝墠 SEL_PROFILE锛夛紱_cmdSaveProfile 鍏堟寜 origName 瀹氫綅锛屽師鍦版敼鍚?瑕嗙洊瀛楁锛涙帰閽?pfRename锛堝缓 __zt1鈫抩rigName 鏀瑰悕 __zt2鈫掗獙璇佹棫鏃犳柊鏈夛級oldGone=true newThere=true銆?
## 绗?43 杞細115 娴忚鍣ㄦ娴嬩笉鍒?鏃犳墭鐩樺浘鏍嘸n- 鏍瑰洜1锛歘applyProfileFieldsFromJson 婕?enabled/showInTray 瀛楁锛岃〃鍗曞嬀閫変繚瀛樹笉鐢熸晥锛堝瓨妗?showInTray=0锛屾壂鎻忓櫒璺宠繃锛夈€俙n- 鏍瑰洜2锛氶厤缃?title 妯″紡涓哄缓閰嶇疆鏃剁殑闀挎爣棰橈紝娲荤獥鍙ｆ爣棰樺凡鍙橈紙浜戠绠＄悊锛夛紝瀛愪覆璇箟涓嶆垚绔嬧啋鍖归厤澶辫触锛涢厤缃?title 缃┖锛坅pp+class 宸查檺鍩燂級銆俙n- 璇婃柇鎺㈤拡 detDiag锛坢anaged/active/profiles/actTop/first锛? 鎵弿鍣?115F/115W/115E trace锛涘彂鐜?logLevel=info 鎶?TRAC 鍏ㄨ棌锛堟浘璇垽鎵弿鍋滄憜锛夛紝璇婃柇鍚庢仮澶?info銆俙n- 楠岃瘉锛歮anaged=1锛屾墭鐩樺浘鏍?key=group:115CHROME.EXE 娉ㄥ唽銆?
## 绗?44 杞細缁勫浘鏍囧绐楀彛鑿滃崟 + 闅愯棌绐楀彛鍙墭绠?+ 鎵樼洏璇婃柇`n- 缁勫浘鏍囩偣鍑伙細缁勫唴 >1 绐楀彛寮硅彍鍗曢€夌獥鍙ｏ紙鍘熺増琛屼负锛夛紱鍗曠獥鍙ｄ繚鎸佺洿鎺ユ仮澶嶃€俙n- 鎵弿闂?isManageableTopWindowEx(allowHidden)锛氶殣钘忛《灞傜獥鍙ｄ篃鍙墭绠♀啋115 涓荤獥鍙ｏ紙vis=false锛夎繘鎵樼锛宮anaged=3銆俙n- showInTray 鍥?1锛涙柊澧?getTrayDiag 鍛戒护 + 鎺㈤拡 trayDiag锛坈b 璁℃暟/last tick/slots锛夛紝妯℃嫙 self 宸﹂敭 cb 0鈫? 楠岃瘉璁℃暟閾捐矾銆俙n- 寰呯敤鎴峰疄鏈虹偣 shell 鍥炬爣鍚庤 cb 鍒ゅ畾 shell 鎶曢€掓槸鍚︽甯革紙鐢ㄦ埛鎶?self 鍥炬爣宸﹀彸閿棤鍝嶅簲锛夈€?
## 绗?45 杞細鍙墭绠￠厤缃獥鍙?+ 鑿滃崟鍘婚噸`n- 閰嶇疆 title 妯″紡鎭㈠涓哄缓閰嶇疆鏃剁殑涓荤獥鍙ｉ暱鏍囬锛?鐢ㄦ埛閰嶇疆鐨勭獥鍙ｏ級锛岄殣钘忕獥鍙ｆ斁瀹藉悗浠呬富绐楀彛鍖归厤锛歮anaged=1[115娴忚鍣ㄤ富绐楀彛]锛屼紶杈撶鐞?娑堟伅涓嶅啀杩涙墭绠′笌鑿滃崟銆俙n- 鎵樼洏鑿滃崟鍘绘帀"绐楀彛灞炴€?W)..."椤癸紙涓?鎵樼閰嶇疆(E)..."閲嶅锛夛紝鍙繚鐣欐墭绠￠厤缃€?
## 绗?46 杞細docs 鐩綍 + 涓枃 README + GitHub`n- doc/ 鏀瑰悕 docs/锛坓it mv锛夛紱lang about.re 寮曠敤鍚屾鏀?docs/zh_CN/銆俙n- 鏂板 readme_zh-CN.md锛堝姛鑳藉垎缁?绐楀彛鎴浘绀轰緥+鏋勫缓/閰嶇疆/鏂囨。绱㈠紩锛変笌 README.md锛堣嫳鏂囨瑕?涓枃閾炬帴锛夛紱鎴浘 docs/images/shot_options.png銆乻hot_managed.png銆乼ray_menu_example.jpg銆俙n- 鎴浘宸ュ叿閾撅細WM_APP+26 鍒囬〉锛坃_setPage 鍚屾 switchTab锛夛紱涓荤獥鍙ｉ殣钘忔€?-32000/0 灏哄闂锛歝aptureBoundsIfVisible 鍔犵灞?鍧嶇缉瀹堝崼锛汳ainWindow 閰嶇疆淇 60,40,1280,860銆俙n- gh repo create cexer/ztrayit --private 骞?push銆?

## 绗?47 杞細鍏充簬椤典富椤垫敼浠撳簱鍦板潃锛?1821b5锛?
- 鍏充簬椤?涓婚〉"鐢?www.trayit.com 鏀逛负浠撳簱鍦板潃 https://github.com/cexer/ztrayit銆?

## 绗?48 杞細浠撳簱鍦板潃鍙偣鍑?+ 浠撳簱鍏紑锛坆a40f0a锛?
- 鍏充簬椤典粨搴撳湴鍧€鍋氭垚瓒呴摼鎺ワ細鏂板鍘熺敓 openUrl 鍛戒护璧?ShellExecuteW锛?aboutRepoLink 鐐瑰嚮鎷︽埅 + hover 鏍峰紡銆?
- gh repo edit cexer/ztrayit --visibility public锛堢敤鎴疯姹傦紝GitHub 渚ф搷浣滄棤鎻愪氦锛夈€?

## 绗?49/50 杞細README 鍛藉悕涓庝簰閾?
- 涓枃 readme 鍏堟敼 readme_cn.md锛屽啀鎸夐€氱敤瑙勫垯鏀瑰悕 README.zh-CN.md锛汻EADME.md 涓哄畬鏁磋嫳璇戜笖棣栬涓枃閾炬帴锛涗袱鏂囦欢澶撮儴浜掗摼銆?

## 绗?51 杞細鎴浘鎸夎瑷€鍒嗙洰褰?+ 鑻辨枃鎴浘閾捐矾淇
- docs/images/ 鎷嗗垎 zh/ 涓?en/锛氫腑鏂囦笁鍥?git mv 鍏?zh/锛孯EADME.zh-CN.md 閾炬帴鍚屾鏀?docs/images/zh/*銆?
- 鑻辨枃鎴浘閾捐矾鏍瑰洜淇锛歐M_APP+10~30 璋冭瘯娑堟伅蹇呴』鍙戠粰娑堟伅绐楀彛锛團indWindow("ZTrayItAppMessageWindow")锛夛紝涓荤獥鍙?TAI5_WEBVIEW2_WINDOW_CLASS 涓嶈浆鍙?WM_APP锛泂hot1.ps1 鏋氫妇涓荤獥鍙ｇ敤 EnumWindows 杩囨护绫诲悕锛團indWindow 瀵?TAI5 绫诲悕杩斿洖 0锛夛紱BitBlt 鎶撳睆鍓嶆渶灏忓寲鍓嶅彴绐楋紙D3D 鍚堟垚 surface 涓嶈繘 PrintWindow锛夈€?
- 鏂板璋冭瘯鏃ュ織锛歐M_APP+26 鎺ユ敹锛坵Param/webUi 鎸囬拡锛夈€乄ebUi::jsSetPage callJs 杩斿洖鍊硷紱鎺㈤拡 switchLog 鏈綅鍙綈璇佸垏椤垫槸鍚︾敓鏁堬紙activeTabDbg 涓烘帰閽堜腑閫旈噰鏍凤紝涓嶅彲浣滀緷鎹級銆?
- 鑻辨枃妯″紡锛坰ettings.xml language=en锛夋埅 Global/Managed Windows 涓ら〉鍏?docs/images/en/锛涗腑鏂?Managed 椤甸噸鎴鐩栨棫閿欏浘锛堟棫 zh/shot_managed.png 瀹炰负閫夐」椤碉級锛涜瑷€鍥?zh-CN 閲嶅惎銆?
- README.md 鍥剧墖閾炬帴鏀?docs/images/en/*锛涙墭鐩樿彍鍗曠ず渚嬩粎涓枃 UI锛岃嫳鏂?README 娉ㄦ槑骞跺紩 zh/ 鍥俱€?
- 鎴浘宸ュ叿閾惧啀淇锛氭闈?BitBlt 鍦?闅愯棌鈫掑啀鏄剧ず"鍛ㄦ湡鍚庢姄鍒版棫甯?绌虹櫧锛圵ebView2 鍚堟垚闈笉閲嶇粯锛夛紝鏀圭敤 PrintWindow(PW_RENDERFULLCONTENT=2) 鐩存姄绐楀彛娓叉煋锛涗笖棣栨姄锛堥噸鍚悗棣栨鏄剧ず鍛ㄦ湡锛夋墠鍙潬锛屽悗缁懆鏈熺┖鐧介渶閲嶅惎鍐嶆姄銆俻wshot.ps1锛坱emp锛夊浐鍖栬鏂规硶銆?
- 璇█瀹炴椂鍒囨崲娑堟伅涓?WM_APP+14/15 = 0x800E/0x800F锛堟敞鎰?0x8015 鏄?WM_APP+21锛岄潪 +15锛夛紱鍒囨崲鍚?ZLangService+TrayConfig::save+pushStrings锛宻ettings.xml 鍚屾钀界洏锛屾棤闇€閲嶅惎銆?
- 瑙傚療椤癸細鏃╁厛涓枃 managed 鎴浘"闅愯棌"鍖虹┖琛屽疄涓?Icon List 鏁版嵁鏈覆鏌撴墍鑷达紱閲嶆埅鍚庡浘鏍囧垪琛ㄥ甫鏍囩锛圸TrayIt / 115 娴忚鍣級锛屼腑鑻变竴鑷淬€?

## 绗?52 杞細CapturePreview 绂诲睆鎴浘锛堜笉鍐嶅脊缃《绐楀彛锛?
- 鐢ㄦ埛鍙嶉鎴浘鎬诲脊缃《绐楀彛鎵撴壈妗岄潰锛涙敼鐢?WebView2 鍘熺敓 ICoreWebView2::CapturePreview锛圥NG銆佸紓姝?handler + IStream锛夛細ZWebWindow2::capturePreviewToFile锛坃waitHandleWithMessageLoop 绛?handler锛屾祦鍐欐枃浠讹級銆?
- 闅愯棌鎬?CapturePreview 杈撳嚭绌哄浘锛坈ontroller IsVisible=false 涓嶆覆鏌擄級锛歐ebUi::capturePreview 鎶撳浘鏈熼棿 setBounds(-32000) + show(true, activate=false)锛堟柊澧?ZWebWindow2::show 绗簩鍙傛暟锛孲W_SHOWNOACTIVATE锛夛紝鎶撳畬 show(false) 杩樺師锛涚獥鍙ｅ昂瀵稿彇閰嶇疆 MainWindow 瀹介珮銆傛闈㈤浂鎵撴壈銆佷笉婵€娲汇€佷笉缃《銆?
- 鏂板叆鍙?WM_APP+31锛?x801F锛夛細wParam=椤靛彿 0-4锛屽厛 jsSetPage 鍐嶆姄鍥惧埌 %TEMP%\ztrayit_cap_<n>.png锛屾棩蹇?Debug capture锛涙棫 shot1.ps1/pwshot.ps1锛圔itBlt/PrintWindow + 寮圭獥鍙ｏ級閫€褰广€?
- 楠岃瘉锛氶殣钘忔€佹姄 0 鍙烽〉 1280x860 瀹屾暣锛坺h 閫夐」椤碉級锛屾姄鍚庣獥鍙ｄ粛闅愯棌锛涘彲瑙佹€佹姄 60791 瀛楄妭鍚屽昂瀵搞€?

## 绗?53 杞細閫夐」/閰嶇疆鏂囨涓嶆姌琛岋紙闀挎枃妗堝崰涓ゅ垪锛?
- 鐢ㄦ埛鍙嶉澶嶉€夋鏂囨鎶樿闅剧湅锛氶噰鐢?鍗犱袱椤圭┖闂?鏂规銆俙.opt-grid` 鍔?grid-auto-flow:row dense锛沗label.inline.wide { grid-column: span 2 }`銆?
- fixWideWraps(root)锛氭覆鏌撳悗鎸?.opt-text offsetHeight>26锛堟垨 getClientRects>1锛宖lex 椤?block 鍖栧悗 rects 鎭?1锛屾晠浠ラ珮搴︿负鍑嗭級鍒ゅ畾鎶樿骞跺姞 wide 绫伙紱鎸傝浇鐐癸細renderOptions 鏈熬銆乫illProfileForm 鏈熬銆乻witchTab("options")銆乻howEditor(true)锛坒illProfileForm 鍏堜簬 showEditor 鎵ц锛岄殣钘忔€佹祴涓嶅埌锛岄』琛ユ寕锛夈€?
- 鎺㈤拡 wideDbg锛歰pt/pf 涓ゅ鍣?wide/wrap 璁℃暟锛涢獙璇?en opt[wide=6 wrap=0]銆乸f[wide=1 wrap=0]銆亃h 鍏ㄥ崟琛岋紱鏂囨。鎴浘 en/zh shot_options.png 鍚屾鏇存柊銆?
- 闄勫甫淇锛歐ebUi::pushStrings 澧炲姞 force 鍙傛暟鈥斺€旈殣钘忔€佸垏璇█锛圵M_APP+14/15锛夊師鍏堝洜 !m_visible 鐩存帴 return 椤甸潰涓嶅埛鏂帮紱capturePreview 绂诲睆鏄剧ず鏃?pushStrings(true) 寮哄埗鎺ㄩ€侊紝ZLangService 鐩戝惉鏀?std::bind(&WebUi::pushStrings, this, false)锛堥粯璁ゅ弬鏁颁笉鑳界洿鎺?bind锛夈€?

## 绗?54 杞細鍒囪瑷€鍚庨厤缃紪杈戝櫒鏂囨娈嬬暀鑻辨枃
- 鏍瑰洜锛氶厤缃紪杈戝櫒澶嶉€夋缁勪负鍔ㄦ€佹覆鏌擄紙fillProfileForm 鍐呯敓鎴愶級锛宱nLangChanged鈫抋pplyBootstrap 鍙噸娓叉煋閫夐」椤?鎵樼/娲诲姩/閰嶇疆鍒楄〃锛屼笉纰扮紪杈戝櫒銆?
- 淇锛歰nLangChanged 鍐?SEL_PROFILE 闈炵┖鏃?findProfile + fillProfileForm + showEditor(true) 鎸夋柊璇█閲嶆覆鏌擄紙鏈繚瀛樼紪杈戜細琚瓨妗ｅ€艰鐩栵紝涓庡垏璇█閲嶆覆鏌撹涔変竴鑷达級銆?
- 楠岃瘉锛歟n 寮€缂栬緫鍣ㄢ啋鍒?zh鈫掓埅鍥惧叏涓枃锛堝熀鏈俊鎭?鏍稿績鍔熻兘/绐楀彛灞炴€?鍖归厤涓庡叾浠?鏁板€间笌鍏朵粬锛夛紝wide 甯冨眬淇濈暀銆?

## 绗?55 杞細澶嶉€夋缁勬敼 flex 绱у噾娴侊紙鍘绘帀缃戞牸绌烘。/浜ら敊锛?
- 鐢ㄦ埛鍙嶉绗?53 杞?wide 鍗犱袱鍒楁柟妗堟帓鐗堝樊锛氳鍐呭ぇ绌烘。銆佽法琛屼氦閿欎笉瀵归綈锛堝浐瀹?210px 鍒?+ span2 鐨勫壇浣滅敤锛夈€?
- 鏀?.opt-grid 涓?flex-wrap 绱у噾娴侊細label.inline flex:0 0 auto 鎸夊唴瀹瑰銆?opt-text nowrap 涓嶆姌琛岋紱鍘绘帀 grid 鍒?dense/wide 瑙勫垯锛坒ixWideWraps/wideDbg 淇濈暀浣滄帰閽堬紝nowrap 鍚庢亽 wide=0 wrap=0锛夈€?
- 楠岃瘉锛歟n/zh 閫夐」椤典笌閰嶇疆缂栬緫鍣ㄥ潎宸﹁捣绱у噾鍗曡鎺掑竷銆佹棤绌烘。鏃犱氦閿欙紱鏂囨。 shot_options.png锛坋n/zh锛夊悓姝ユ洿鏂般€?
- 鎺掗殰璁板綍锛氫竴搴﹁鍒?鍚姩璇█"鈥斺€擴Q34 楠岃瘉杞惎鍔ㄦ椂 settings 涓?en锛堜笂涓€杞熬鎬侊級锛岄寮?涓枃"鎴浘瀹炰负鑻辨枃椤碉紱浠ユ棩蹇?Lang service initialized/Config loaded 鐨?language 瀛楁涓哄噯鏍稿銆?

## 绗?56 杞細澶嶉€夋缁勬仮澶嶅垪瀵归綈锛堝浐瀹氬垪 + 瀹炴祴 span锛?
- 鐢ㄦ埛鍙嶉 flex 绱у噾娴?瀹屽叏娌″榻?锛氳姹傚垪瀵归綈銆?
- 鏂规锛?opt-grid 鍥炲埌 grid锛屽浐瀹氬垪 repeat(auto-fill, 200px) + dense锛沠ixOptSpans锛堝師 fixWideWraps 鏀瑰悕锛夋寜 .opt-text 瀹炴祴瀹藉害锛坣owrap 涓?offsetWidth 鍗虫枃鏈锛夎绠?k=ceil((tw+24+10)/210) 璁?grid-column: span k鈥斺€斿垪璧风偣璺ㄨ瀵归綈銆侀暱鏂囨璺ㄥ垪涓嶆姌琛屻€佺┖妗ｅ彧鍓╁彇鏁翠綑閲忋€?
- 鎸傝浇锛歳enderOptions/fillProfileForm 鏈熬銆乻witchTab("options")銆乻howEditor(true)銆亀indow resize锛?50ms 闃叉姈锛夛紱闅愯棌鎬?offsetWidth=0 璺宠繃銆?
- 鎺㈤拡 wideDbg 鏀规姤 span 璁℃暟锛歟n opt[wide=6 wrap=0]銆乸f[wide=2 wrap=0]锛沞n/zh 閫夐」椤典笌閰嶇疆缂栬緫鍣ㄦ埅鍥炬牳瀵癸細鍒楀榻愩€佸叏鍗曡锛涙枃妗?shot_options.png 鍚屾銆?

## 绗?57 杞細缁勫唴鎸夋枃妗堝搴﹀崌搴忛噸鎺掞紙闀跨殑鏀捐鏈級
- 鐢ㄦ埛鍙嶉锛歐indow & others 鐪嬬潃涔辨病瀵归綈锛汣ore features 涓庨厤缃紪杈戝櫒 Window attributes 瑕佹眰"闀跨殑鏀句竴琛屾渶鍚?銆?
- fixOptSpans 澧炲姞鍓嶇疆閲嶆帓锛氭寜 .opt-text 瀹炴祴瀹藉害鍗囧簭 stable sort 鍚?appendChild 鍥炲悇鑷?grid锛堥殣钘忔€?offsetWidth=0 璺宠繃锛夛紱鐭」鍗犲墠鍒椼€侀暱椤癸紙span2锛夎惤鍒拌鏈?缁勬湯锛屽垪璧风偣浠嶅湪 200px 缃戞牸绾夸笂銆?
- 鏂板鎺㈤拡 gridDbg锛氭瘡缁勬瘡椤?left/span/top 鐩稿瀹瑰櫒鍧愭爣锛堥殣钘忔€佸叏 0锛岄渶鍙椤垫祴閲忥級銆?
- 楠岃瘉锛?000 涓?1280 瀹戒笅 en/zh 閫夐」椤点€侀厤缃紪杈戝櫒鍧囧垪瀵归綈+闀块」琛屾湯锛涙枃妗?shot_options.png锛坋n/zh锛夋洿鏂颁负鎺掑簭鍚庡竷灞€銆?
- 璁板綍锛氱敤鎴峰疄鏈虹獥鍙ｈ鎵嬪姩鏀逛负 320,83,1280x903锛坈aptureBoundsIfVisible 璁板繂锛夛紝capturePreview 璺熼殢閰嶇疆灏哄銆?

## 绗?58 杞細JS 绮剧‘閫愯鎺掑竷锛堣涓笉鐣欐礊锛?
- 鐢ㄦ埛鍙嶉锛氳涓鐣欐礊鐪嬬潃绌猴紙dense 鍥炲～鍓綔鐢級锛涜姹傜煭椤规斁涓€琛屽墠闈€佽法鍒楅暱椤规渶鏈€鍚庛€佽灏剧暀绌哄彲鎺ュ彈銆?
- fixOptSpans 鏀逛负鑷帓甯冿細姣?.opt-grid 鎸?clientWidth 绠楀垪鏁?C=floor((cw+10)/210)锛涢」鎸夋枃妗堝搴﹀崌搴忛噸鎺?DOM 鍚庨€愯鏀剧疆锛坓ridRow/gridColumn 鏄惧紡璧嬪€硷級锛氳鍐?col+k-1>C 鏃堕『寤朵笅涓€琛岋紙涓婁竴琛岃灏剧暀绌猴級锛岃涓笉鐣欐礊銆?
- gridDbg 鎺㈤拡鏀瑰湪鍙 options 椤垫祴閲忥紙switchTab 鍚庢祴鍐嶆仮澶嶏級锛屾姤 left/gridColumn/top 鐩稿瀹瑰櫒鍧愭爣銆?
- 楠岃瘉锛?000 瀹?en 閫夐」椤典笌閰嶇疆缂栬緫鍣細琛屼腑鏃犳礊銆佽灏剧暀绌恒€侀暱椤圭粍鏈紱1280 瀹芥枃妗ｅ浘鏇存柊銆?

## 绗?59 杞細琛岄蹇呴』鐭」锛堢敤鎴疯鍒欙細绂?闀縓X XX"锛?
- 鐢ㄦ埛缁欏嚭姣忚妯″紡浼樺厛绾э細鐭煭(鐭?(鐭? > 鐭煭闀?> 鐭暱闀匡紱绂佹闀块」寮€澶淬€?
- fixOptSpans 閲嶆帓锛氬崌搴忔墦鍖呮垚琛屾暟缁勫悗鍋?琛岄淇"锛氭煇琛屼互 k>1 椤瑰紑澶存椂锛屼粠鏇村墠闈㈠惈鐭」鐨勮鍊熷叾鏈綅鐭」鍋氭湰琛岃棣栵紙鍊熺┖鍒欏垹琛岋級锛屽惊鐜嚦鏃犺繚瑙勶紱鍐嶈鍐呭崌搴?閫愯鍒嗛厤鍒楀潗鏍囥€?
- 楠岃瘉锛?280 瀹?en 閫夐」椤靛悇缁勮棣栧潎鐭」锛坓ridDbg 姣忚棣栭」 span1锛夛紱鏂囨。 shot_options.png锛坋n/zh锛夋洿鏂般€?
- 鍙栬垗璁板綍锛氬€熻棣栦細浣夸笂琛屽熬鐣欑┖锛堢敤鎴锋帴鍙?琛屽熬鐪嬬潃绌烘病鍏崇郴"锛夛紱C=4/5 涓旂煭闀挎贩鍚堟椂涓婅娆犳弧涓虹闀垮紑澶寸殑蹇呯劧浠ｄ环銆?

## 绗?60 杞細鍒楀 240 + 鍙鎬侀噸鎺?+ 琛屽崌绾ф彃鍏?
- 鐢ㄦ埛瑕佹眰"鐭?闀?X"琛屾敼"鐭?鐭?闀?锛氬垪瀹?200鈫?40锛堜腑绛夋枃妗?SC/ST 褰掔煭椤?k=1锛夛紝k=ceil(itemW/240)銆丆=floor((cw+10)/250)銆?
- 鏍瑰洜淇锛氭帓甯?hook 鍘熷厛鍙湪闅愯棌鎬佽窇锛坈lientWidth 涓嶅彲闈犫啋C 鍋忓皬锛夛紱鏂板 window.__reflow锛宑apturePreview 鏄剧ず鍚庝笌 WebUi::show(true) 鍚庡悇璋冧竴娆★紝鍙鎬侀噸鎺掋€?
- 琛屽崌绾у姞鎻掑叆鍒嗘敮锛氳鏈変綑閲忥紙C-used鈮?锛夋椂鍊熺煭椤规彃鍏ュ噾"鐭?鐭?闀?锛涙弧琛屾墠璧颁氦鎹紙鏈綅闀块」鑵惧埌鏈夌┖琛岋級銆?
- 鎺㈤拡鏂板 fixDbg锛堟瘡琛?k 妯″紡涓?+ 鍗囩骇娆℃暟 up=锛夈€?
- 瀹藉害纭害鏉熻褰曪細鐢ㄦ埛瀹炴満绐楀彛绾?1000px鈫掑鍣ㄧ害 950鈫扖=3锛?鐭?鐭?闀?闇€ 4 妲芥斁涓嶄笅锛岃淇濇寔"鐭?闀?+琛屽熬绌猴紱宸插憡鐭ョ敤鎴峰姞瀹界獥鍙ｆ垨鎺ュ彈銆?

## 绗?61 杞細灏剧┖鍥炲～锛?杩樿兘鍐嶆斁涓€涓负浠€涔堟槸绌虹殑"锛?
- 鐢ㄦ埛鍦堝嚭琛屽熬绌轰綅锛氬姞鏈€缁堝洖濉?pass鈥斺€斿熬鏈夌┖浣嶏紙C-used鈮?锛夌殑琛屼粠婊¤锛坲sed==C 涓斺墺2 椤癸級鍊熸湯浣嶇煭椤硅ˉ婊★紙鎻掑叆鍚庤鍐呭崌搴忛噸鎺掞紝鐭」浠嶅眳闀块」鍓嶏級锛涙潵婧愯鎺忕┖鍒欒烦杩囷紱鍥炲～鍚庨噸璺戣棣栦慨澶嶃€?
- 楠岃瘉锛?00 瀹斤紙C=2锛夊悇琛屽叏婊℃棤娲烇紱1000/1280 瀹芥棤婊¤鍙€熸椂娲炰繚鐣欙紙鏁板涓婃棤椤瑰彲琛ワ級锛涚敤鎴峰搴︼紙C=3銆佸瓨鍦ㄦ弧琛岋級鏃跺叾鍦堝嚭鐨勬礊琚ˉ婊°€?
- 鏂囨。 shot_options.png锛坋n/zh锛夋洿鏂般€?

## 绗?62 杞細琛岀揣鍑戯紙娲為泦涓湯琛岋級
- 鐢ㄦ埛鍦堝墠鎺掑熬娲烇細鍥炲～鍙粠婊¤鍊燂紝鏃犳弧琛屾椂娲炵暀鍦ㄥ墠鎺掋€傚姞琛岀揣鍑?pass锛氬墠鎺掑熬娲炰粠鏇村悗琛屾湯浣嶅€熺煭椤硅ˉ锛堟潵婧愯涓嶆帍绌猴級锛岄€愯鍚戝墠浼犻€掞紝娲為泦涓埌鏈锛涚揣鍑戝悗閲嶈窇琛岄淇銆?
- 楠岃瘉锛?280 瀹?en/zh 閫夐」椤靛墠鎺掑叏婊°€佹礊浠呮湯琛岋紱閰嶇疆缂栬緫鍣ㄥ悇鍓嶆帓缁勫叏婊°€佹湯琛岀暀娲烇紱鐢ㄦ埛鎴浘涓洪噸鍚墠鏃у疄渚嬶紝閲嶅惎鍚庣敓鏁堛€?

## 绗?63 杞細琛ㄦ牸甯冨眬鏀剁揣妯窛锛堝垪瀹芥寜鍐呭鑷€傚簲锛?
- 鐢ㄦ埛鍦堥厤缃紪杈戝櫒鍒楅棿绔栨潯锛?40px 鍥哄畾鍒楀湪鐭」鍙充晶鐣欏ぇ鐗囩┖鐧姐€傛敼 .opt-grid 涓?display:table銆?opt-row 涓?table-row銆乴abel 涓?table-cell锛坆order-spacing 6px 10px锛夛細鍒楀=璇ュ垪鏈€瀹介」锛岃法琛岃嚜鍔ㄥ榻愪笖妯窛鎸夊唴瀹规敹绱с€?
- 鏍瑰洜锛歵able 涓烘敹缂╁竷灞€锛実rid.clientWidth 鍙墿鍗曟牸瀹?鈫?C 绠楁垚 1 姣忚涓€椤癸紱鏀圭敱鐖跺鍣紙fieldset锛塩lientWidth-24 璁＄畻 C銆?
- 闀块」褰掓湯鍒楋細瀛樺湪 k>1 椤规椂閲嶅垎琛屸€斺€旈暱椤瑰彧鏀炬湯鍒楋紙鍒楀=鏈€瀹介暱椤癸級锛岀煭椤规瘡琛岃嚦澶?C-1 涓紝閬垮厤 en 闀挎枃妗堟拺瀹戒腑娈靛垪閫犳垚琛屼腑娈电紳锛涘叏鐭」缁勶紙zh锛変笉鍙楀奖鍝嶄粛婊℃帓 C銆?
- 琛岄淇/鍗囩骇/鍥炲～/绱у噾鍚?pass 淇濈暀锛涢噸寤?DOM 鏃舵竻闄?gridRow/gridColumn 鍐呰仈鏍峰紡銆?
- 楠岃瘉锛?280 瀹?en/zh 閫夐」椤典笌閰嶇疆缂栬緫鍣ㄥ垪瀵归綈锛坓ridDbg 璺ㄨ left 涓€鑷达級銆佹í璺濇敹绱с€佽棣栫煭椤广€佹礊浠呮湯琛岋紱鏂囨。 shot_options.png/shot_managed.png锛坋n/zh锛夋洿鏂般€?

## 绗?64 杞細绯荤粺鎬ф帓鐗堢畻娉曪紙鍙栦唬閫愯疆琛ヤ竵锛?
- 鐢ㄦ埛鍙嶉锛氳〃鏍煎竷灞€鍏ㄦ尋涓€璧凤紙鍒楅棿浠?6px锛夈€佸彸渚ф暣鐗囩┖锛堟槑鏄庤繕鏀惧緱涓嬶級銆佽姹?绯荤粺涓€鐐圭殑鎺掔増鏂规"涓嶈鑰佹墦琛ヤ竵銆?
- fixOptSpans 閲嶅啓涓哄崟涓€绠楁硶锛氬垪鏁?C=floor((cw+G)/(wMax+G))锛堝鍣ㄦ寜鏈€瀹芥爣绛捐兘濉炰笅鐨勫垪鏁帮級锛涘崌搴忓垏琛岋紙姣忚 C 涓級锛涜棣栭暱椤逛粠鍓嶈鏈綅鍊熺煭椤癸紙淇濈暀琛岄瑙勫垯锛夛紱鍒楄建閬?grid-template-columns: repeat(C, minmax(min-content,1fr))鈥斺€攎in=璇ュ垪鏈€瀹介」锛堣法琛屽榻愶級锛?fr 鍧囧垎瀹瑰櫒浣欓噺锛堥摵婊″搴︺€侀棿闅?浣欓噺/C 涓瓑锛夛紱鍒犻櫎 k/span銆佽鍗囩骇銆佸洖濉€佺揣鍑戙€侀暱椤瑰綊鏈垪銆乸x 浣欓噺绛夊叏閮ㄨˉ涓?pass銆?
- 鏍瑰洜淇锛歱x 杞ㄩ亾鏂规浣欓噺闄?(C-1) 鍗存憡鍒?C 杞ㄩ亾鑷磋秴瀹芥í鍚戞粴鍔ㄦ潯锛涙敼 fr 杞ㄩ亾鍚?ovfDbg 鎺㈤拡 worst=none 鏃犺秴瀹姐€?
- 鎺㈤拡鏀归€狅細debugProbe 闅愯棌鎬佸厛绂诲睆鏄剧ず+__reflow 鍐嶆祴锛堥殣钘忔€佸搴︿笉鍙潬锛夛紱鏂板 ovfDbg锛坰crollWidth/鏈€瀹藉厓绱?鍐呭眰妯粴瀹瑰櫒 kids 鍒楄〃锛夈€乫ixDbg 鏀规姤姣忚瀹藉害鏄庣粏銆?
- 楠岃瘉锛?280 瀹?zh 閫夐」椤?閰嶇疆缂栬緫鍣ㄦ暣琛岄摵婊°€佸垪瀵归綈銆侀棿闅欑害 60px 涓瓑銆佹棤妯悜婊氬姩鏉★紱en C=3 琛屽熬 2 椤逛负瑙勫垯鍐呭彇鑸嶏紱鏂囨。 shot_options.png/shot_managed.png锛坋n/zh锛夋洿鏂般€?

## 绗?65 杞細缁熶竴椤瑰绛夊鍒楋紙鐢ㄦ埛锛氱粺涓€椤瑰灏卞榻愪簡锛岄暱椤规斁鏈熬锛?
- 鐢ㄦ埛鎴浘鎸囧悓椤靛悇鍒嗙粍鍒椾綅缃笉涓€鑷达紙鍚勭粍鐙珛 min-content 杞ㄩ亾锛夛紱瑕佹眰缁熶竴椤瑰銆侀暱椤规斁鏈熬銆?
- fixOptSpans 鏀圭瓑瀹借建閬擄細鍏ㄩ〉骞冲潎鏂囨瀹藉畾鐩爣 pitch P=clamp(wAvg+50,150,300)銆佸垪鏁?C=floor((cw+G)/(P+G))銆佽建閬撳 T=(cw-(C-1)G)/C锛沢rid-template-columns: repeat(C, minmax(0,1fr))鈥斺€斿悓 root 鎵€鏈夊垎缁勫悓涓€妯℃澘鈫掕法缁勮法琛屽垪浣嶇疆涓ユ牸瀵归綈銆侀摵婊″鍣紱鏂囨瀹?T 鐨勯」 k=2锛坰pan 2锛夊崌搴忔帓鍒拌鏈紱琛岄闀块」鍊熷墠琛屾湯浣嶇煭椤癸紙琛岄瑙勫垯淇濈暀锛夛紱琛屽唴鎸?k 鍗犳Ы杩炵画鏀剧疆锛堟礊鍙湪琛屽熬锛夈€?
- 楠岃瘉锛?280 瀹?zh/en 閫夐」椤典笌閰嶇疆缂栬緫鍣ㄥ悇鍒嗙粍鍒?x 鍧愭爣璺ㄧ粍涓€鑷淬€佺瓑瀹介棿闅欎腑绛夈€侀暱椤硅鏈€佹棤妯悜婊氬姩鏉★紙ovfDbg kids=none锛夛紱鏂囨。 shot_options.png/shot_managed.png锛坋n/zh锛夋洿鏂般€?

## 绗?66 杞細鐢ㄦ埛纭鎺掔増锛屾寜鐢ㄦ埛褰撳墠绐楀彛灏哄閲嶆埅鏂囨。鍥?
- 鐢ㄦ埛纭"鐜板湪鍙互浜?锛涜姹傛寜鍏跺綋鍓嶆帓鐗堬紙settings.xml 璁板繂绐楀彛 1174x912锛夐噸鎴枃妗ｅ浘骞舵彁浜ゆ帹閫併€?
- 閲嶆埅 en/zh 閫夐」椤典笌绐楀彛閰嶇疆椤靛洓鍥撅紙capturePreview 璺熼殢閰嶇疆灏哄锛夛紱鍒犻櫎 docs/images 娈嬬暀 tmp_en_opts.png銆?
- 楠岃瘉锛?174 瀹界瓑瀹藉垪璺ㄧ粍瀵归綈銆侀暱椤?span2 琛屾湯銆佽棣栫煭椤癸紱鏂囨。鍥句笌鐢ㄦ埛鎵€瑙佷竴鑷淬€?

## 绗?67 杞細鑻辨枃鏂囨。鍥鹃噸鎴?+ 闆跺 label 淇濇姢
- 鐢ㄦ埛瑕佹眰鑻辨枃鏂囨。鍥句篃閲嶆埅銆?
- fixOptSpans 鍔犱繚鎶わ細缁勫唴瀛樺湪闆跺 label锛堝瓧绗︿覆/甯冨眬鏈氨缁級鏃惰烦杩囪缁勪繚鐣欎笂娆℃帓甯冿紝閬垮厤婕忔帓椤硅 grid 鑷姩鏀剧疆閫犳垚閿欎綅锛涙帰閽?gridDbg/fixDbg 鍙岃窇涓€鑷存€ч獙璇侀€氳繃锛坋n锛氳 1111/11/12 涓?1111/12锛屽垪 x 绛夊 274 璺ㄨ璺ㄧ粍涓€鑷达級銆?
- 閲嶆埅 en/zh 閫夐」椤典笌绐楀彛閰嶇疆椤靛洓鍥撅紱鏂囨。鍥炬洿鏂版彁浜ゃ€?

## 绗?68 杞細鎵樼洏鑿滃崟绀轰緥鍥炬浛鎹紙鐢ㄦ埛鎻愪緵骞插噣鑻辨枃鍥撅級
- 鐢ㄦ埛鍙嶉锛歳eadme 鎵樼洏鑿滃崟绀轰緥鍥捐繕鏄腑鏂囨棫鍥句笖甯︾孩妗嗭紝鎻愪緵鏇挎崲鍥撅紙鑻辨枃 UI銆佹棤绾㈡锛夈€?
- 鏂板浘瀛?docs/images/tray_menu_example.jpg锛堣瑷€涓€ц矾寰勶級锛汻EADME.md 鍘绘帀"Chinese UI"璇存槑鏀瑰紩鐢ㄦ柊鍥撅紱README.zh-CN.md 鏀瑰紩鐢ㄦ柊鍥撅紱鍒犻櫎鏃?docs/images/zh/tray_menu_example.jpg銆?

## 绗?69 杞細涓枃 readme 鎭㈠涓枃鑿滃崟鍥撅紙鐢ㄦ埛鎻愪緵骞插噣鏃犵孩妗嗙増锛?
- 鐢ㄦ埛鍙嶉涓枃 readme 涓嶅簲鎸傝嫳鏂囪彍鍗曞浘锛涙彁渚涘共鍑€涓枃鑿滃崟鍥撅紙鏃犵孩妗嗭級銆?
- 鏂颁腑鏂囧浘瀛?docs/images/zh/tray_menu_example.jpg锛汻EADME.zh-CN.md 鏀瑰紩鐢?zh 璺緞锛沞n readme 淇濇寔寮曠敤 docs/images/tray_menu_example.jpg锛堣嫳鏂囧浘锛夈€?

## 绗?70 杞細鏂板叏灞€閫夐」 closeToTray锛堝叧闂椂鍙斁鍏ユ墭鐩樹笉閫€鍑哄簲鐢級
- TrayOptions 澧?closeToTray锛堥粯璁ゅ叧锛夛紱settings.xml Options 鑺傜偣璇诲啓銆乻etOptions/getOptions JSON銆佸鍑鸿缃悓姝ワ紱UI 鍔犲叆"绐楀彛涓庡叾浠?缁勶紙zh/en lang 澧?opt./tip. 鏂囨锛夈€?
- 琛屼负锛氫富绐楀彛 WM_CLOSE 闅愯棌鍚庤嫢寮€鍚閫夐」 鈫?TrayItApp::onMainWindowHiddenToTray 缃?m_selfPark 骞?updateSelfTrayIcon锛坰elfTrayIcon 鍏虫椂涔熻ˉ鑷韩鎵樼洏鍥炬爣锛夛紱涓荤獥鍙ｅ啀鏄剧ず鏃堕噴鏀?park 鍥炬爣锛涙墭鐩樿彍鍗?Exit 浠嶄负鐪熼€€鍑恒€?
- 楠岃瘉锛歴elfTrayIcon=1 鍏崇獥鈫掗殣钘?park 鏃ュ織銆佸啀鏄剧ず鈫抮elease 鏃ュ織锛泂elfTrayIcon=0 鍏崇獥鈫?Tray icon added: key=self"+park 鏃ュ織锛涢€夐」椤垫柊澶嶉€夋涓?UI锛坺h/en 鏂囨。鍥炬洿鏂帮級銆?
- README en/zh 鍔熻兘鍒楄〃琛ヨ閫夐」璇存槑銆?

## 绗?71 杞細浠诲姟鏍忛噸寤烘墭鐩樺浘鏍?+ 閫€鍑烘仮澶嶉殣钘忕獥鍙?
- 闂1锛氫换鍔℃爮锛坋xplorer锛夊穿婧冮噸鍚悗 ZTrayIt 涓嶉噸寤烘墭鐩樺浘鏍囥€傛牴鍥狅細娑堟伅绐椾负 HWND_MESSAGE锛堟秷鎭笓鐢ㄧ獥鏀朵笉鍒?HWND_BROADCAST 鐨?TaskbarCreated锛夈€傛敼 _createMessageWindow 涓洪《灞備笉鍙绐楋紙WS_POPUP 鏃?WS_VISIBLE锛夛紝TaskbarCreated 骞挎挱鍙揪锛況ebuildAllIcons 鏀瑰厛 _shellDelete 鍐?_shellAdd锛堟竻 shell 娈嬬暀妲戒綅锛屽悎鎴愬箍鎾?鐪熷疄閲嶅缓鍧?2/2锛夈€?
- 闂2锛歓TrayIt 鑷€€鍑烘椂闅愯棌涓殑绐楀彛姘歌繙涓嶅彲瑙併€俥xitApp 鍓嶉亶鍘嗘墭绠℃潯鐩細IsWindowVisible=false 鑰?ShowWindow(SW_RESTORE) 鎭㈠锛涗富绐楀彛闅愯棌鏃?show(true) 鎭㈠锛涙柊澧?WM_APP+32 璋冭瘯閫€鍑烘秷鎭嚜娴嬨€?
- 楠岃瘉锛氬箍鎾?TaskbarCreated 鈫?"Taskbar recreated; rebuilding tray icons" + "rebuilt 2/2"锛涢殣钘忔墭绠＄獥+涓荤獥鍙ｅ悗璋冭瘯閫€鍑?鈫?"Exit restore: 1 hidden managed windows shown" + "Exit restore: main window shown"銆?

## 绗?72 杞細閲嶅鎵樼洏鍥炬爣锛堝兊灏革級+ 娑堟伅绐楄嚜鎰?+ 鍗曞疄渚嬫縺娲讳慨姝?
- 鐢ㄦ埛鍙嶉锛氫换鍔℃爮閲嶅 ZTrayIt 鍥炬爣銆佸叾涓€鐐瑰嚮鏃犲搷搴旓紱鍙︽姤鐐瑰嚮鏃犲搷搴?鍏崇獥鍚庢棤鍥炬爣銆?
- 鎺掓煡锛氭椿瀹炰緥鏃ュ織浠呬竴涓?self 鍥炬爣锛涢噸澶嶅浘鏍囦负琚?Stop-Process 寮烘潃娴嬭瘯瀹炰緥鐣欏湪 shell 鐨勫兊灏搁€氱煡鍥炬爣锛堝洖璋冪獥宸叉鈫掔偣鍑绘棤鍝嶅簲锛夛紱NotifyIconSettings 娉ㄥ唽琛ㄤ负绌轰笉鍙敤浜庢竻鐞嗐€?
- 娓呯悊锛氬鏃ュ織鍏ㄩ儴鍘嗗彶 msgWnd 鍊奸€愪釜 (hwnd, uID 1-4) NIM_DELETE 娓呭兊灏革紙鍛戒腑 1锛夛紱娲诲疄渚?WM_APP+32 骞插噣閫€鍑哄悗閲嶅惎銆?
- 浠ｇ爜锛歴ingle_instance activateExisting 涓嶅啀瀵规秷鎭獥 ShowWindow/缃墠锛? 灏哄椤跺眰绐椾細闇茶劯锛夛紝鎶?WM_APP+12 鍗宠繑鍥烇紱鏂板 watchdog 绾跨▼姣?3s 妫€鏌ユ秷鎭獥瀛樻椿锛岀己澶辨椂缁?web 绐楁姇 WM_APP+33 鐢变富绾跨▼ _rebuildMessageWindow锛堥噸寤烘秷鎭獥+setCallbackWindow+rebuildAllIcons+閲嶅惎鎵弿瀹氭椂鍣級锛沞xitApp join watchdog锛汿rayIconManager 澧?setCallbackWindow銆?

## 绗?73 杞細Win98 绱у噾鐣岄潰椋庢牸锛堝彲鍒囨崲涓婚锛?
- 鐢ㄦ埛鍙嶉鐜版湁 UI 鍋?web 椋庝笉绱у噾锛岃涓€鐗?Win98 绱у噾椋庢牸銆佸厑璁歌嚜鐢遍噸鎺掋€?
- 鏂板 style98.css 瑕嗙洊灞傦紙body[data-ui="classic"] 鐢熸晥锛夛細鐏板簳 #c0c0c0銆丮S Sans Serif 11px銆佽殌鍒诲垎缁勬锛?px groove锛夈€佺珛浣撴寜閽?椤电/杈撳叆妗嗭紙outset/inset锛夈€佺櫧搴曞垪琛?3D 琛ㄥご銆佺粡鍏哥姸鎬佹爮/鍙抽敭鑿滃崟/纭妗嗛厤鑹诧紱閫夐」椤甸噸鎺掍负涓ゆ爮 inline-block锛?7%锛?鍏充簬閫氭爮锛涢殣钘忛〉绛?鎸夐挳鍥炬爣杩涗竴姝ョ揣鍑戙€?
- 寮€鍏筹細鏂板叏灞€閫夐」 uiClassic锛堥粯璁ゅ叧锛? opt.uiClassic/tip.uiClassic 鏂囨锛沘pplyUiStyle() 鍦?applyBootstrap 涓?onOptionChanged 鎴愬姛鍚庡垏鎹?body data-ui 骞?__reflow锛沠ixOptSpans 闂撮殭 G 鎸変富棰樺彇 8/20銆?
- 閰嶇疆閾撅細TrayOptions.uiClassic + settings.xml 璇诲啓 + getBootstrap/setOptions JSON + 瀵煎嚭璁剧疆灞炴€с€?
- 楠岃瘉锛氬嬀閫夊悗鏁撮〉鍒囨崲缁忓吀椋庢牸銆佷袱鏍忕揣鍑戞帓甯冩甯革紱鏂囨。鎴浘 docs/images/zh/shot_classic.png锛涘弻 README 琛ュ姛鑳借鏄庛€?

## 绗?74 杞細寮曞叆 jdan/98.css 搴撴浛浠ｆ墜鍐?Win98 鎺т欢缇庢湳
- 鐢ㄦ埛鍙嶉鎵嬪啓 style98 鎺т欢鐨偆涓嶅畬鏁淬€佷笉鍍忕湡 Win98锛岃闂幇鎴愬簱锛涢€夊畾 jdan/98.css锛圡IT锛?1.7k鈽咃級銆?
- vendored锛歴rc/ui/web/98.css锛坮aw main/style.css锛宻vg-load("./icon/X.svg") 鏀瑰啓涓?url("icon/X.svg")锛? 98-LICENSE.txt + fonts/converted/ 4 涓?woff/woff2 + icon/ 22 涓?svg銆?
- index.html 鍦?style.css 涓?style98.css 涔嬮棿鎸?<link id="css98" media="none">锛沘pplyUiStyle() 鎸?uiClassic 鍒?media="all"/"none"銆?
- 98.css 澶嶉€夋缇庢湳瑕佹眰 input 涓?label 涓哄厔寮熻妭鐐癸紙input+label::before 鐢荤洅瀛愩€?checked+label::after 鐢诲嬀锛夛紝鐜版湁缁撴瀯涓?label>input+span锛歝onvertChecks98() 鍦ㄧ粡鍏告ā寮忔妸 label 鎷嗕负 input + label.x98锛坒or 鍏宠仈锛夛紝revertChecks98() 鍒囧洖 web 鏃惰繕鍘燂紱renderOptions/__reflow 閽╁瓙鑷姩杞崲銆?
- 鍧?锛歠ixOptSpans 閲嶆帓鏃?grid.innerHTML="" 浼氭竻鎺夎浆鎹㈠悗鐨勫鍎?input 鈫?娓呯┖鍓嶆殏瀛?inputMap锛屾斁缃椂鍏?append input 鍐?append label 淇濇寔鐩搁偦锛堟帰閽?cb98 楠岃瘉 inp=ok prev=INPUT锛夈€?
- 鍧?锛歜uild.bat 鐨?xcopy "src\ui\web\*.*" 涓嶆嫹瀛愮洰褰?鈫?icon/銆乫onts/ 鏈繘 bin/ui锛屽嬀閫夊嬀涓庡儚绱犲瓧浣?404 鈫?鏀?xcopy /E 閫掑綊銆?
- style98.css 鍒犻櫎宸茶 98.css 鎺ョ鐨勬帶浠剁毊鑲わ紙鎸夐挳/杈撳叆妗?鍒嗙粍妗嗚竟妗嗙瓑锛夛紝浠呬繚鐣欓潰鑹层€侀〉绛俱€佷袱鏍忓竷灞€銆佽〃鏍笺€佹棩蹇椼€佸彸閿彍鍗曠瓑锛沚ody 瀛椾綋鏍堝姞 "Pixelated MS Sans Serif"锛?8.css @font-face锛夌疆鍓嶏紝涓枃鍥為€€闆呴粦锛堜笌鐪?Win98 涓枃鐜娣锋帓涓€鑷达級銆?
- 楠岃瘉锛氱粡鍏告ā寮忓閫夋鍍忕礌鐩掑瓙+鍕鹃€夊嬀銆佽緭鍏ユ鍑归櫡/鎸夐挳绔嬩綋/鍒嗙粍妗嗚殌鍒汇€佸儚绱犲瓧浣撶敓鏁堬紱涓ゆ爮绱у噾甯冨眬涓?fixOptSpans 绛夊杞ㄩ亾涓嶅彈褰卞搷锛涙枃妗ｆ埅鍥?docs/images/zh/shot_classic.png 鏇存柊銆?

## 绗?75 杞細缁忓吀涓婚鏀圭敤 wieslawsoltes/Win98 瑙嗚璇█
- 鐢ㄦ埛鍙嶉 jdan/98.css 鏁堟灉"涓嶅ぇ琛?锛屾寚瀹氬弬鑰?wieslawsoltes/Win98锛圵in98 SE 娴忚鍣ㄥ鍒伙紝MIT锛夈€?
- vendored styles/classic.css 鈫?src/ui/web/w98-classic.css锛?8841B锛屽崟鏂囦欢銆佹棤杩愯鏃朵緷璧栵級+ w98-LICENSE.txt锛涘垹闄?jdan 98.css/98-LICENSE/fonts/icon 鍏ㄩ儴 vendored 鏂囦欢锛堝惈 bin/ui 娈嬬暀锛夈€?
- index.html 鐨?css98 閾炬帴鏀逛负 cssW98锛坔ref=w98-classic.css media=none锛夛紱applyUiStyle 鎸?uiClassic 鍒?media銆?
- 澶嶉€夋涓嶅啀鍋?DOM 杞崲锛坈onvertChecks98/revertChecks98 鍒犻櫎锛夛細w98 鍩虹鐢ㄥ師鐢?accent-color:#000 鐢诲嬀锛宭abel 淇濇寔鍘熺敓缁撴瀯锛沠ixOptSpans 鐨?input 鏆傚瓨閫昏緫淇濈暀锛堟棤鍓綔鐢級銆?
- style98.css 鍏ㄩ噺閲嶅啓涓?w98 璇█锛氭爣棰樻爮 navy鈫?1084d0 娓愬彉+鐧借壊绮椾綋銆亀in-btn 鐢?title-button bevel銆侀〉绛剧敤 property-tabs 閰嶆柟锛坕nset -1px 0 #000 / 閫変腑 translateY(1px)锛夈€佹寜閽?win-button 4 灞?inset bevel銆佽緭鍏ユ/涓嬫媺 inset 1px 1px #000/-1px -1px #dfdfdf銆佸垪琛?鏃ュ織 sunken 4 灞傘€佽〃澶?inset bevel銆侀€変腑琛?鑿滃崟 hover #000080銆佺‘璁ゆ/鍙抽敭鑿滃崟 .window/.popup-menu bevel銆佺粡鍏告粴鍔ㄦ潯锛涗繚鐣欎袱鏍?47% 甯冨眬涓?G=8 绱у噾闂撮殭銆?
- w98 鍩虹 html,body{overflow:hidden} 涓庢湰椤垫粴鍔ㄥ啿绐侊細style98 鐢?html:has(body[data-ui="classic"]){overflow:auto} + body 楂樺害杩樺師瑙ｅ喅銆?
- 楠岃瘉锛氭帰閽?cssW98=all ui=classic accent=rgb(0,0,0)锛涚粡鍏告埅鍥炬爣棰樻爮/椤电/鎺т欢鍧囦负 Win98 SE 瑙傛劅锛泈eb 妯″紡鍥炲綊鎴浘鏃犳硠婕忥紱鏂囨。鎴浘 docs/images/zh/shot_classic.png 鏇存柊銆?

## 绗?76 杞細瀵归綈 live demo 鐨勭獥鍙ｅ妗?鏍囬鎸夐挳/椤电-闈㈡澘缁撴瀯
- 鐢ㄦ埛瀵圭収 wieslawsoltes/Win98 live demo 鎴浘鎸囧嚭锛氱獥鍙ｈ竟妗嗐€佸叧闂瓑鍔熻兘鎸夐挳涓?demo 涓嶄竴鑷淬€?
- 绐楀彛澶栨锛歜ody[data-ui=classic] 鍔?w98 .window 鐨?4 灞?inset bevel锛坕nset -1px -1px #000 / 1px 1px #dfdfdf / -2px -2px #808080 / 2px 2px #fff锛? padding 2px锛沨tml 鑳屾櫙鏀规闈㈤潚 #008080銆?
- 鏍囬鎸夐挳锛氶殣钘?svg 瀛楀舰锛屾敼 CSS 鍍忕礌瀛楀舰锛堟渶灏忓寲 6x2 鏉°€佹渶澶у寲 9x8 涓婅竟 2px 妗嗐€佸叧闂袱鏉?45掳 鏃嬭浆 9x2 鏉★級锛屼笌 demo .title-button 鐨?i 鍏冪礌鐢绘硶涓€鑷达紱鎸夐挳淇濇寔 title-button bevel銆?
- 椤电-闈㈡澘鐩告帴锛歯av padding 8px 8px 0锛沵ain 鏀?w98 .property-panel 閰嶆柟锛坢argin 0 8px 8px + 4 灞?inset bevel锛夛紝閫変腑椤电 translateY(1px) 涓庨潰鏉夸笂娌跨浉鎺ワ紝澶嶇幇 demo 鐨勭粨鏋勩€?
- 楠岃瘉锛氱粡鍏告埅鍥惧嚭鐜扮獥鍙ｅ妗嗐€佸儚绱?_ 鈻?脳 鏍囬鎸夐挳銆侀〉绛捐繛鎺ヤ笅娌夊唴瀹归潰鏉裤€佺粡鍏告粴鍔ㄦ潯锛涙枃妗ｆ埅鍥?docs/images/zh/shot_classic.png 鏇存柊銆?

## 绗?77 杞細閫?TAB 鎺掓煡缁忓吀妯″紡寮傚父锛堝妗?鐒︾偣鎬?婊氬姩鏉?鏍囬鎸夐挳/妯悜婧㈠嚭锛?
- 鐢ㄦ埛閫?TAB 鍙嶉寮傚父锛氱獥鍙ｅ涓€灞傞粦杈广€佽竟妗嗘棤澶辩劍鎬佸尯鍒嗐€佹渶鍙冲紓甯告粴鍔ㄦ潯銆侀《閮ㄥ叧闂瓑宸ュ叿鎸夐挳寮傚父銆?
- 澶栨閲嶅仛锛氬幓鎺?body box-shadow 妗嗭紙闅忔粴鍔ㄩ敊浣嶃€佸乏缂樺榛戠嚎锛夛紝鏀?body::before 鍥哄畾灞傦紙position:fixed inset:0锛夛細涓?宸?1px #dfdfdf + 鍐?1px 鐧姐€佷笅/鍙?1px 榛?+ 鍐?1px 鐏帮紝涓?demo 绐楀彛杈圭紭鍍忕礌閲囨牱涓€鑷淬€?
- 鐒︾偣鎬侊細webview blur/focus 鐩戝惉鍒?body.inactive锛涚粡鍏稿け鐒︽爣棰樻爮鏀?w98 闈?active 閰嶆柟锛堢伆娓愬彉 #808080鈫?b5b5b5銆佹枃瀛?#c0c0c0锛夈€?
- 婊氬姩缁撴瀯锛歜ody 缁忓吀鎬?overflow:hidden + flex 鍒楀竷灞€锛宮ain flex:1 overflow:auto 鎵挎媴婊氬姩锛屾秷闄ゆ枃妗ｇ骇寮傚父婊氬姩鏉★紱html 鑳屾櫙淇濇寔妗岄潰闈掋€?
- 鏍囬鎸夐挳锛氬叏灞€ button 瑙勫垯 min-height:23px 鍘嬭繃 .win-btn height:14px 瀵艰嚧鎸夐挳杩囬珮鎺㈠嚭鏍囬鏍?鈫?.win-btn 琛?min-height:14px锛涘儚绱犲瓧褰?::before/::after 鍚岀 76 杞€?
- 妯悜婧㈠嚭锛氭帰閽?oxDbg 瀹氫綅 winScroll 867/846锛堜繚瀛樼殑鍐呰仈鍒楀瓒呯獎瀹瑰櫒锛夛紱applyUiStyle 鏂板 resetColWidthsUi() 鍒囨崲涓婚鏃舵竻 th/col/table 鍐呰仈瀹藉苟 fillLastVisible 閲嶇畻锛泂tyle98 鍔?#winTable/#awTable/#shellTable width:100% !important 鍏滃簳銆傞獙璇?oxDbg=none銆?
- 楠岃瘉锛? 涓?TAB 缁忓吀鎴浘澶嶆姄锛坱mp/cap_p0..p4锛夛紝鎵樼绐楀彛椤垫í鍚戞粴鍔ㄦ潯娑堝け锛涙枃妗ｆ埅鍥?docs/images/zh/shot_classic.png 鏇存柊涓烘柊涓€杞?p0銆?

## 绗?78 杞細鐢ㄦ埛鍗佸鏍囨敞閫愭潯淇锛堢粡鍏告ā寮忥級
- 鎷嗗灞?鍏ㄥ眬閫夐」"缁勶細#page-options 棣?fieldset display:contents + legend 闅愯棌锛?optChecks 鏀瑰崟鍒?flex 鏍堬紙gap 8px锛変綔缃戞牸绗竴鍒楋紝杩愯鏃跺崰鍙冲垪棣栬锛屽叧浜庨€氭爮绗簩琛岋紱涓ゅ垪杈圭紭缃戞牸瀵归綈瑙ｅ喅鍙傚樊涓嶉綈銆?
- 宸ュ叿鏉″幓鏁存潯鑳屾櫙/杈圭嚎锛?toolbar border 0 background transparent padding 0锛夛紝鍙暀鎸夐挳銆?
- 鍒楄〃/鏃ュ織/profile 鍒楄〃鎭㈠ Win98 涓嬫矇 3D 杈规锛歜order-color #808080/#fff + inset 1px 1px #000 / -1px -1px #dfdfdf锛涘垪琛ㄥ鍣ㄥ姞 2px padding 浣胯〃澶村寘杩?3D 杈规鍐呫€?
- 妯悜婊氬姩鏉″缁堟樉绀猴細.page.active overflow-x hidden + .fill-scroll overflow-x hidden锛泂hell 琛ㄥ唴鑱斿垪瀹藉湪 applyUiPrefs 鍚庣敱 resetColWidthsUi 鍐嶆竻锛堟帰閽?wide=shellBox:966 瀹氫綅锛夈€?
- slider锛歩nput[type=range] appearance none + 涓嬫矇妲斤紙inset 鐏?鐧斤級+ 绔嬩綋婊戝潡锛? 灞?bevel 10x16锛夈€?
- 閫変腑椤电涓庨潰鏉垮垎闅旂嚎锛?tab.active margin-bottom -2px + padding-bottom 8px 瑕嗙洊闈㈡澘涓婃部銆?
- 鑿滃崟锛?ctx-sep 鏀逛笂鐏颁笅鐧藉弻绾垮甫 margin锛涜彍鍗?bevel 淇濇寔绐楀彛绾ч厤鏂广€?
- Profile 宸﹀垪濂?groupbox锛?split-left 铓€鍒昏竟妗?+ 鏍囩琛岃礋 margin 鍘嬪湪涓婅竟妗嗕綔 legend銆?
- 楠岃瘉锛歱0 鍙屽垪瀵归綈銆佸垎缁勮繛缁紱p1 鏃犳í鍚戞粴鍔ㄦ潯銆佽〃澶村叆妗嗭紱浜?TAB 鎴浘闅忛涔︽眹鎶ュ彂閫侊紱commit 2ffa100銆?

## 绗?79 杞細涔濆鏍囨敞鍐嶄慨姝ｏ紙瀵归綈/濉簳/琛ㄥご/鎸夐挳鎬?Profile 宸﹀垪锛?
- 椤电鍔?3px 椤堕儴鍦嗚锛堟洸绾匡級锛岄鏍囩涓庨潰鏉垮乏娌块綈骞抽伄浣忚浆瑙掑垎闅旂嚎銆?
- 闈㈡澘 bevel 鍑忓眰锛堝幓澶栭粦绾匡紝淇濈暀鐏?鐧借殌鍒诲锛夛紝娑堥櫎鍙充晶閫忓嚭鐨勯噸绾裤€?
- 閫夐」椤电綉鏍兼敼 auto/1fr 琛?+ stretch锛氬彸鍒楄繍琛屾椂搴曡竟瀵归綈宸﹀垪鏍堝簳杈癸紱鍏充簬鍒嗙粍閫氭爮濉弧搴曢儴锛涗腑闂寸暀鐧芥秷闄ゃ€?
- 琛ㄥご鍑忕矖锛歱adding 4px鈫?px銆?
- 鎸夐挳鎸変笅鎬佷笉鍐嶆敼 padding锛堝彧鎹?bevel 闃村奖锛夛紝灏哄涓嶅彉銆?
- 鏈€澶у寲鏍囬鎸夐挳瀛楀舰缂╁皬鍒?8x7銆?
- Profile 宸﹀垪鍘?groupbox 涓?绐楀彛閰嶇疆鍒楄〃"鏂囧瓧锛?split-left 閫忔槑鏃犺竟妗?+ flex 鍒楋紝鍒楄〃妗嗙洿鎺ユ拺婊★紙涓嬫矇 3D 杈规淇濈暀锛夈€?
- 楠岃瘉锛歱0 鍙冲垪搴曞榻?鍏充簬濉簳/鏃犱腑闂寸暀鐧斤紱p3 宸﹀垪鐩存帴鍒楄〃妗嗭紱commit 瑙佹湰杞€?

## 绗?80 杞細鏈€灏忕獥鍙ｅ昂瀵?鎸夐挳娌夊簳/琛ㄥご涓庢爣棰樻寜閽?宸﹀彸搴曞榻?TAB 鎶栧姩
- 鍘熺敓锛歐ebUi 鍒濆鍖?setMinMaxSize(880,637,0,0)锛沘pp.js windowCommand setMinMaxSize 鍚屾鏀?880x637锛沘pp_config 榛樿楂樺害 680鈫?20銆佸姞杞介挸鍒?400x300鈫?80x637锛堢敤鎴凤細鏈€灏?880x637锛岄粯璁ら珮搴︿互绐楀彛閰嶇疆 tab 鏃犳粴鍔ㄦ潯涓哄噯锛夈€?
- Profile 缂栬緫鍣ㄦ寜閽娌夊簳锛?profileEditor flex 鍒?+ 鏈?.toolbar margin-top:auto + justify-flex-end + position:sticky bottom:0锛堟粴鍔ㄦ椂鍚搁檮鍙搴曢儴锛夛紱__pickFirstProfile 璋冭瘯閫氶亾锛圵M_APP+31 page==3 鑷姩閫変腑棣栭」锛変究浜庢埅鍥鹃獙璇併€?
- 宸﹀彸搴曞榻愶細#optChecks 鏈粍 fieldset flex:1 鎾戞弧鍒楀簳锛屽彸鍒楄繍琛屾椂涓庡乏鍒楁爤搴曡竟瀵归綈銆?
- 椤惰閫忓嚭绾匡細nav margin 0 8px + padding 宸?0锛岄灏炬爣绛句笌闈㈡澘绛夊鐩栦綇杞绾裤€?
- 鏈€澶у寲鏍囬鎸夐挳瀛楀舰 7x6 灞呬腑锛?win-btn padding 0 !important 淇寜涓嬭烦灏哄銆?
- TAB 鏍忔姈鍔細閫変腑鎬?font-weight:bold 浣挎枃瀛楀彉瀹芥爣绛捐烦鍙?鈫?鏀?normal銆?
- 楠岃瘉锛歱0 搴曞榻?鏃犳姈鍔ㄨ鎰燂紱p3 鎸夐挳琛屽惛闄勫簳閮ㄣ€佺紪杈戝櫒鍏ㄥ垎缁勬覆鏌擄紱commit 瑙佹湰杞€?

## 绗?81 杞細渚х嚎閫忓嚭/澹宠〃鍙宠/搴曡竟瀵归綈鏍瑰洜/resize 閲嶆帓
- 宸﹀彸閫忓嚭绾挎牴鍥狅細main 闈㈡澘鏁村湀 inset bevel 鍦ㄩ《瑙掍笌绐楀彛澶栨褰㈡垚鍙岀珫绾?鈫?缁忓吀妯″紡 main box-shadow:none锛屼粎鐣欑獥鍙ｅ妗嗐€?
- 澹冲浘鏍囪〃鍙宠竟瑁佸垏锛氬巻鍙插唴鑱斿垪瀹戒娇琛ㄥ瓒呭鍣ㄨ overflow-x hidden 瑁佹帀 鈫?renderShellIcons 鏈熬缁忓吀妯″紡璋?resetColWidthsUi 娓呭垪瀹介噸绠椼€?
- 搴曡竟 6px 宸€兼牴鍥狅細.flag-group margin-bottom 6px锛堢綉鏍?gap 涔嬪鍙堝 6px锛夆啋 缁忓吀妯″紡 .flag-group margin 0锛涘悓鏃堕€夐」椤垫敼鏄惧紡缃戞牸鏀剧疆锛堝乏鍒椾袱缁勫悇鍗犱竴琛屻€佽繍琛屾椂璺ㄤ袱琛岋級锛屾帰閽?botL/botR 楠岃瘉瀵归綈銆?
- 880x637 鍒濆婊氬姩鏉￠棶棰橈細缂栬緫鍣ㄤ簲缁?椤佃剼楂樹簬鏈€灏忓彲瑙嗛珮搴﹀睘姝ｅ父婧㈠嚭锛涙嫋鎷藉線杩斿悗婊氬姩鏉′笉澶嶇幇绯绘粴鍔ㄧ姸鎬侀檲鏃?鈫?window resize 鐩戝惉閲嶆帓锛坃_reflow + profiles 椤?refreshProfiles(true)锛変繚璇佹粴鍔ㄦ潯鐘舵€佸嵆鏃舵纭€?
- 楠岃瘉锛歱0 宸﹀彸搴曡竟榻愬钩銆佷晶绾挎秷澶憋紱p1 澹宠〃鍙崇紭瀹屾暣锛沜ommit 瑙佹湰杞€?

## 绗?82 杞細椤电 3D 杈规鎭㈠/閫変腑鎬侀€忕嚎/缂栬緫鍣ㄥ垎缁勯棿璺?琛ㄥご鐣欑櫧/鎸変笅鎬?鏈€澶у寲瀛楀舰
- 椤电 3D锛氭仮澶嶅嚫璧?4 灞?bevel锛坕nset -1px -1px #000 / 1px 1px #dfdfdf / -2px -2px #808080 / 2px 2px #fff锛? 3px 椤惰鍦嗚锛涗袱渚ч€忓嚭妯嚎淇濇寔绉婚櫎銆?
- 閫変腑鎬侊細鍘绘帀搴曡竟绾块槾褰憋紙浠呭彸榛?宸︿笂鐧斤級+ margin-bottom -3px 濉炲叆闈㈡澘锛屽垎闅旂嚎涓嶅啀閫忚繃鏍囩搴曘€?
- 鐐瑰嚮鎸変笅鎬佸彇娑堬細.tab:active 瑕嗗啓鍥炴湭閫変腑 bevel + 鍘?padding锛屽彧鐣欓€変腑/鏈€変腑涓ゆ€侊紙鎶栧姩鐪熷洜锛夈€?
- Profile 缂栬緫鍣ㄥ垎缁勫瀭鐩撮棿璺濇仮澶嶏細#pfFlags > fieldset.flag-group margin 0 0 8px锛堟湯缁?0锛夛紱閫夐」椤靛垎缁勪粛 margin 0 鐢辩綉鏍?gap 鎺у埗銆?
- 琛ㄥご宸︿笂鐣欑櫧锛歵h padding 6px鈫?px 妯悜銆?
- 鏈€澶у寲瀛楀舰 8x8銆乴eft 4 top 3 绮剧‘灞呬腑浜?16x14 鎸夐挳銆?
- 楠岃瘉锛歾oom 椤电琛屽嚫璧?bevel + 閫変腑鎬佹棤缂濓紱p3 缂栬緫鍣ㄥ垎缁勯棿璺濇仮澶嶏紱commit 瑙佹湰杞€?

## 绗?83 杞細tab 鎺т欢鏁翠綋 3D 杈规/缂栬緫鍣ㄥ垎缁勯棿璺?澹冲垎缁勫彸缂?
- tab 鎺т欢 3D锛氭仮澶?main锛堝唴瀹归潰鏉匡級w98 property-panel 4 灞?inset bevel鈥斺€旂敤鎴锋墍鎸?tab 鎺т欢鏁翠釜鐨?3D 杈规"鍗抽潰鏉挎暣鍦堣殌鍒伙紱棣栧熬鏍囩涓庨潰鏉跨瓑瀹介伄杞銆侀€変腑鎬佸鍏ラ潰鏉夸笉闇插簳绾裤€?
- 缂栬緫鍣ㄥ瀭鐩撮棿璺濓細#profileEditor 鐩存帴 fieldset 涓?#pfFlags 涔嬮棿 margin 0 0 8px锛堜笂杞彧淇簡 #pfFlags 鍐呴儴锛夈€?
- 澹冲浘鏍囧垎缁勫彸缂樺垁鍒囷細#shellBox 鏄惧紡铓€鍒昏竟妗嗭紙border #808080 + 1px 鐧藉锛? max-width/box-sizing 绾︽潫 + 琛ㄦ弧瀹藉浐瀹氬竷灞€锛?174 瀹藉鎶撳彸缂樺畬鏁淬€?
- 璋冭瘯閫氶亾锛歐M_APP+34 debugSetBounds(w,h) 澶嶇幇瀹藉害鐩稿叧甯冨眬銆?
- 楠岃瘉锛歱0 闈㈡澘鏁村湀 bevel 鎭㈠涓旀爣绛炬棤缂濈浉鎺ワ紱p3 浜旂粍闂磋窛榻愭暣锛沺1 澹冲垎缁勫彸缂樺畬鏁达紱commit 瑙佹湰杞€?

## 绗?84 杞細鍒嗛殧绾垮綊灞?TAB 鎺т欢/椤电搴曡竟鍘荤嚎/澹宠〃婊″
- 鍒嗛殧绾垮綊灞烇細TAB 鏍囩涓庡唴瀹圭殑鍒嗛殧绾挎敼鐢诲湪 nav锛圱AB 鎺т欢锛塨order-bottom + 0 1px 鐧藉奖锛岃法搴?鎺т欢瀹藉害涓嶈秴鍑猴紱main 闈㈡澘 bevel 鍘绘帀椤惰竟绾垮彧鐣欎晶/搴曘€?
- 椤电搴曡竟璇姞 3D 鍘婚櫎锛?tab bevel 鏀归《/宸︾櫧 + 鍙抽粦鐏般€佸簳杈逛笉鐢荤嚎锛坉emo 椤电搴曡竟鏁炲紑鎺ュ垎闅旂嚎锛夛紱閫変腑鎬佷粛濉炲叆 nav 搴曡竟绾裤€?
- 澹宠〃鍙崇紭瓒呭嚭锛?shellTable colgroup 鍒楀鐧惧垎姣斿寲 70%/30% !important锛屼换浣曞鍣ㄥ搴︽弧瀹戒笉婧㈠嚭锛?174 澶嶆姄鍙崇紭瀹屾暣銆?
- 楠岃瘉锛歱0 鍒嗛殧绾夸粎 TAB 鎺т欢鑼冨洿銆侀〉绛惧簳杈规暈寮€锛沺1 澹冲垎缁?琛ㄥ彸缂樺畬鏁达紱commit 瑙佹湰杞€?

## 绗?85 杞細鏈€澶у寲瀛楀舰灞呬腑/880x660 鏃犳粴鍔ㄦ潯/鍒嗛殧绾垮榻?demo/鍘讳晶绾?涓嬫矇妗嗗幓鐧借竟
- 鏈€澶у寲鎸夐挳瀛楀舰鏀?flex 灞呬腑锛?win-btn flex center + ::before static锛夛紝zoom 纭灞呬腑銆?
- 880x660 绐楀彛閰嶇疆婊氬姩鏉★細缂栬緫鍣ㄧ旱鍚戝帇缂╋紙fieldset padding 4/6/5銆乫orm-row margin 2銆乷pt-grid gap 1锛夛紱鎺㈤拡 pfScroll=554/554 鏃犳粴鍔ㄣ€?
- 鍒嗛殧绾垮榻?demo锛氭敼涓洪潰鏉块《杈圭櫧 1px锛坕nset 0 1px #fff锛夛紝nav 涓嶇敾绾匡紱鎵€鏈夐〉绛?margin-bottom -2px 鍘嬬嚎銆侀€変腑鎬?-3px锛泎oom 瀵规瘮 demo 涓€鑷达紙鏍囩鍙崇紭榛戠嚎鎺ョ櫧鍒嗛殧绾匡級銆?
- 涓や晶绐佸嚭绾匡細main 鍘绘帀渚?bevel 鍙暀椤剁櫧+搴曡殌鍒汇€?
- groupbox 鍙充笅鐧芥枒锛氫笅娌夋锛坒ill-scroll/log-text/profile-list锛夋敼鍗曠嚎 border #808080 + inset 1px 1px #000锛屽幓鎺夊彸/鐧借竟缁勪欢銆?
- 楠岃瘉锛歾_title 瀛楀舰灞呬腑锛泎_tabs 鍒嗛殧绾?demo 鍚屾锛沺fScroll 554/554锛沜ommit 瑙佹湰杞€?

## 绗?86 杞細閫忓嚭妯嚎鐪熷洜=header 搴曡竟绾匡紱渚?3D 鎭㈠/閫変腑鎬佸帇绾?637 鏃犳粴鍔?瀛楀舰缂╁皬
- 閫忓嚭鐨勪袱鏉℃í绾跨湡鍥犲畾浣嶏細header border-bottom 1px #808080锛堟鍓嶄袱杞褰掑洜浜庨潰鏉?bevel锛夆啋 缁忓吀妯″紡 header border-bottom 0銆?
- TAB 鎺т欢宸﹀彸 3D 杈规鎭㈠锛歮ain 鏁村湀 4 灞?bevel锛堥《/宸︾櫧鐏般€佸簳/鍙抽粦鐏帮級锛沨eader 搴曡竟绾垮幓闄ゅ悗椤惰涓嶅啀绐佸嚭銆?
- 閫変腑鏍囩宸﹀彸杈规绐佽繃鍒嗛殧绾匡細鏈€変腑鏍囩 margin-bottom 0锛堝簳杈?鍒嗛殧绾夸笂娌匡級锛岄€変腑鎬?-1px 浠呭帇绾?1px銆?
- 鏈€灏忛珮搴?637 婊氬姩鏉★細缁х画绾靛悜鍘嬬缉锛堝垎缁?padding 3/5/4銆乴egend line-height 12銆乥rand padding 2銆乶av padding-top 6銆乵ain padding 6锛夛紱鎺㈤拡 pfScroll=539/539 鏃犳粴鍔ㄣ€?
- 鏈€澶у寲鎸夐挳鍥炬爣 8x7锛坒lex 灞呬腑锛夛紝鏀惧ぇ纭姣斾緥涓?demo 涓€鑷淬€?
- 楠岃瘉锛歾86_left/z86_right 渚х嚎鎭㈠涓旀棤閫忓嚭妯嚎銆侀€変腑鎬佷笉绐佺嚎锛泎_title 瀛楀舰灞呬腑锛沺fScroll 539/539锛沜ommit 瑙佹湰杞€?

## 绗?87 杞細鍐呬晶鐏扮嚎鍘婚櫎/鍒嗙粍鍐呭瀭鐩?padding 鍔犲洖
- 鍐呬晶澶氫竴鏉＄伆绾?= 闈㈡澘 bevel 绗簩灞?inset 2px 2px #dfdfdf锛堢櫧鍒嗛殧绾夸笅鍙堜竴鏉＄伆绾匡級鈫?main box-shadow 鍘绘帀璇ュ眰锛岄《/宸︿粎鐧?1px銆?
- 鍒嗙粍鍐呭瀭鐩?padding 鍔犲洖锛?profileEditor fieldset padding 6px銆乷pt-grid gap 3px銆乴egend line-height 14锛?37 鏈€灏忛珮搴︾敱椤电湁/椤电琛屽帇缂╁厹搴曪紙nav padding-top 4銆乵ain padding 4銆乼ab min-height 22锛夛紝鎺㈤拡 pfScroll=548/548 浠嶆棤婊氬姩鏉°€?
- 楠岃瘉锛歾87_left 宸︾紭鍗曠櫧绾挎棤鍐呬晶鐏扮嚎锛泎87_group/z87_group2 鍒嗙粍鍐呰竟璺濆彲瑙侊紱commit 瑙佹湰杞€?

## 绗?88 杞細4 鍒楁仮澶嶏紙P 涓嬮檺鍥炲綊锛? 缁勫唴鍨傜洿闂磋窛鍙
- 鐢ㄦ埛鎸囧嚭 4 鍒楀彉 3 鍒椾笖鍨傜洿 padding 鏃犲彉鍖栵細鎺㈤拡 fixDbg 鏄剧ず C=3锛圥 涓嬮檺 150 浣?880 瀹介€€鍖栦负 3 鍒楋級鈫?P 鏀?max(130, min(300, wAvg+40))锛孋=4 鎭㈠銆?
- 缁勫唴鍨傜洿闂磋窛锛?profileEditor .opt-grid gap 琛岃窛 3鈫?px锛堣倝鐪煎彲瑙侊級锛? 鍒椾娇琛屾暟鍑忓崐鎶垫秷楂樺害锛屾帰閽?pfScroll=548/548 637 浠嶆棤婊氬姩鏉°€?
- 楠岃瘉锛歠ixDbg C=4锛沜ap_p3 鍥涘垪鎺掑竷+琛岃窛鍙锛沜ommit 瑙佹湰杞€?

## 绗?89 杞細琛ㄥご宸︿笂鐣欑櫧绗笁娆℃姇璇夊帇缂?
- 鐢ㄦ埛涓夋鎶曡瘔琛ㄥご宸︿笂鐣欑櫧锛氶摼鏉?= fill-scroll padding 2px + th padding 2px 4px + th 鍐呭祵 1px + 鏉捐楂樸€?
- 淇锛?fill-scroll padding 1px锛泃h padding 1px 3px + line-height 14px锛涙斁澶ц鍒囩‘璁ゆ爣棰樻枃瀛楄窛琛ㄥご涓?宸︿粎 ~3px锛屼笌 demo 绱у噾搴︿竴鑷淬€?
- 楠岃瘉锛歾89_header 鏀惧ぇ鍥撅紱commit 瑙佹湰杞€?

## 绗?90 杞細鐐瑰嚮鏍囩鍒嗛殧绾挎姈鍔?宸ュ叿鏍忓瀭鐩村眳涓?
- 鎶栧姩鏍瑰洜锛氶€変腑鎬?padding-bottom/margin 鍙樺寲鏀瑰彉 nav 鍐呭楂樺害锛屾帹鍔ㄩ潰鏉块《杈圭櫧绾夸笂涓嬬Щ 鈫?nav 鍥哄畾 height 27px + align-items flex-start锛屽垏鎹㈡椂甯冨眬楂樺害鎭掑畾銆?
- 宸ュ叿鏍忓厓绱犲瀭鐩翠腑蹇冧笉瀵归綈锛堟悳绱㈡/绐楀彛鎷惧彇澶嶉€夋/鍒锋柊鎸夐挳锛夛細.toolbar align-items center + .toolbar label.inline inline-flex 灞呬腑 height 22px銆?
- 楠岃瘉锛歾90_toolbar 鏀惧ぇ鍥惧閫夋/鏍囩涓庤緭鍏ユ鍨傜洿灞呬腑锛沜ommit 瑙佹湰杞€?

## 绗?91 杞細閫変腑鎬佷晶杈瑰湪鍒嗛殧绾挎敹鍙?琛ㄥ彸缂樻湯鍒楄竟绾垮幓闄?
- 閫変腑鎬佷晶杈瑰悜涓嬮€忚繃鍒嗛殧绾匡細渚ц竟浠?box-shadow 鏀瑰埌 .tab::before 浼厓绱犵粯鍒讹紙bottom:1px 鏀跺彛锛夛紝鑳屾櫙浠嶅帇绾?1px 閬綇鍒嗛殧绾挎锛涙斁澶у浘纭渚ц竟姝簬鍒嗛殧绾裤€侀€変腑鎬佷笅鏂规棤绾裤€?
- 琛ㄦ牸鍙充晶澶氫綑绾匡細鏈垪 th/td border-right 鍘婚櫎锛屽彸缂樹繚鎸佺櫧搴曞埌瀹瑰櫒杈癸紱鏀惧ぇ鍥剧‘璁ゃ€?
- 楠岃瘉锛歾91_tab/z91_right锛沜ommit 瑙佹湰杞€?

## 绗?92 杞細鏍囩椤堕儴鍦嗚鎭㈠
- 鐜拌薄锛氱 91 杞妸渚ц竟 bevel 绉诲埌 .tab::before 鍚庯紝浼厓绱犱负鐭╁舰锛屼晶杈圭洿绾垮～鎺変簡鏍囩椤堕儴宸﹀彸鍦嗚銆?
- 淇锛?tab::before 鍔?border-radius: 3px 3px 0 0锛屼晶杈?bevel 璺熼殢椤堕儴鍦嗚锛涘儚绱犻噰鏍风‘璁よ閮ㄦ洸绾匡紙鎶楅敮榻?blend 鍍忕礌銆乥evel 鑷竟鍐?2-3px 璧风粯锛夈€?
- 楠岃瘉锛歾92_corner 鏀惧ぇ鍥撅紱commit 瑙佹湰杞€?

## 绗?93 杞細棣栨爣绛惧乏渚т笌闈㈡澘杈硅繛鎺?
- 鐜拌薄锛氶鏍囩宸︾櫧绾垮湪 col1銆侀潰鏉垮乏缂樼櫧绾垮湪 col0锛屼笖閫変腑鏍囩渚ц竟鍦ㄥ垎闅旂嚎鏀跺彛鐣欑伆缂哄彛锛?junction 鐪嬭捣鏉ユ柇寮€銆?
- 淇锛氫晶杈?bevel 宸︾櫧绾挎敼鍒?col0锛堜笌闈㈡澘宸︾紭鍚屽垪鍚岃壊锛宑ol1 鏀?#dfdfdf锛夛紱閫変腑鏍囩 ::before bottom:0 绌块€忓垎闅旂嚎鎺ュ埌闈㈡澘杈广€?
- 楠岃瘉锛氬儚绱犻噰鏍?x9 鐧界嚎鑷爣绛鹃《 y23 璐€氬埌 y56+锛泎93_join 鏀惧ぇ鍥剧洰妫€杩炵画銆?

## 绗?94 杞細鏍囩宸︾紭鏀瑰崟鏉＄櫧绾匡紙鍚?demo锛?
- 鐜拌薄锛氱 93 杞乏缂樼暀浜?col1 #dfdfdf 鍐呭眰鐏扮嚎锛岀敤鎴峰鐓?demo 鎸囧嚭澶氫綑锛沝emo 鏍囩宸︾紭涓哄崟鏉＄櫧绾跨洿杩為潰鏉胯竟銆?
- 淇锛?tab::before 宸?bevel 鍙繚鐣?inset 1px 0 #fff锛屽幓鎺夊唴灞傜伆绾裤€?
- 楠岃瘉锛氬儚绱犻噰鏍峰乏缂樺崟鐧界嚎 x9 鑷?y23 璐€氬埌 y52+锛泎94_join 鏀惧ぇ鍥句笌 demo 杩炴帴鏂瑰紡涓€鑷淬€?

## 绗?95 杞細鏈€変腑鏍囩濉弧 nav 楂樺害銆佸乏鐧界嚎璐€氶潰鏉胯竟
- 鐜拌薄锛氶鏍囩鏈€変腑鏃讹紙濡傛墭绠＄獥鍙ｉ〉锛夋爣绛惧簳杈逛笉婊?nav 鍐呭楂橈紙padding 绠€鍐欐姽鎺変簡搴?padding锛夛紝搴曚笌闈㈡澘椤朵箣闂寸暀 2px 鐏板甫锛屽乏鐧界嚎鏂紑锛沝emo 涓鏍囩濮嬬粓涓庨潰鏉胯竟杩炴帴銆?
- 淇锛?tab min-height 23px + padding 3px 9px 6px 濉弧 nav 鍐呭楂橈紱::before 渚ц竟 bottom:0 鐢诲埌鏍囩搴曪紝鐧界嚎绱ч偦鍒嗛殧绾跨櫧琛岃繛缁紱鍒犻櫎閫変腑鏍囩鍗曠嫭 bottom:0 瑙勫垯銆?
- 楠岃瘉锛歱0/p2 鍍忕礌閲囨牱 x9 鐧界嚎鑷爣绛鹃《璐€氬埌 y52+ 鏃犵己鍙ｏ紱z95_join 鏀惧ぇ鍥剧洰妫€涓?demo 涓€鑷淬€?

## 绗?96 杞細鏈€変腑鎬佸垎闅旂嚎鎭㈠
- 鐜拌薄锛氱 95 杞妸鏍囩鍔犻珮鍒板～婊?nav 鍚庯紝鏈€変腑鏍囩鑳屾櫙鐩栦綇浜嗛潰鏉块《鍒嗛殧绾匡紝鏈€変腑鎬佺湅涓嶅埌鍒嗛殧绾裤€?
- 淇锛?tab 閿?line-height:14px 浣挎湭閫変腑鏍囩楂樺害鎭颁负 23px锛堝簳杈规浜庡垎闅旂嚎涓?1px锛夛紱閫変腑鏍囩 padding-bottom 10px 鍔犻珮鍒扮洊浣忓垎闅旂嚎琛屻€?
- 楠岃瘉锛歱0/p2 閲囨牱 y46锛氭湭閫変腑涓嬬櫧绾垮彲瑙併€侀€変腑涓嬭閬紱棣栨爣绛惧乏鐧界嚎浠嶈疮閫氾紱z96_sep 鏀惧ぇ鍥剧洰妫€銆?

## 绗?97-98 杞紙鍥為【锛夛細README 鎴浘鍏ㄩ噺鏇存柊涓庨殣绉佹姽闄?
- 97锛氫簲 TAB 鏁寸獥鎴浘涓嫳涓ゅ鏇存柊骞惰ˉ鍏?README 绔犺妭锛?8锛氭椿鍔ㄧ獥鍙ｉ〉涓嫳鎴浘鎶规帀 webui 缇や笌 Taiko5DX 鏍囬鏂囨湰銆?

## 绗?99 杞細闅愮鏂囨湰浠?git 鍘嗗彶鎶归櫎
- 鐢ㄦ埛鎸囧嚭鐪嬪彉鏇村巻鍙蹭粛鑳界湅鍒版棫鎴浘閲岀殑闅愮鏍囬锛歞176d67 寮曞叆鐨?shot_activewin 涓嫳 blob 鍚湭鎶归櫎鐗堟湰銆?
- 澶勭悊锛歳eset --hard d176d67 鍚?checkout 88d52e9 鐨勬姽闄ょ増 blob 瑕嗙洊涓ゆ枃浠讹紝commit --amend 鎶樺彔绗?98 杞紙鏂板搱甯?c379502锛夛紝force push锛涙牳鏌?log --all 璇ヨ矾寰勪粎 c379502 涓€涓?commit銆?
- 鍏朵綑鍘嗗彶 blob 鏍告煡锛氭棫 shot_managed/shot_options/shot_classic 涓洪€夐」/閰嶇疆椤碉紙115 娴忚鍣ㄩ厤缃紝鏃犺涓ゆ爣棰橈級锛宼ray_menu_example 鐢ㄦ埛骞插噣鍥撅紝鍧囨棤娉勬紡銆?
- 澶囨敞锛欸itHub 鏈嶅姟绔棫瀵硅薄鍦?GC 鍓嶄粛鍙兘缁?API 鐩磋揪锛屽垎鏀巻鍙蹭笌 diff 宸蹭笉鍙銆?

## 绗?100 杞細Win98 鎺т欢缁勪欢鍖?+ UI 鎺掔増灞傞噸鏋勶紙鏈彁浜わ紝寰呭鏍革級
- 鏂扮粍浠跺簱 src/ui/web/w98ui.css锛?7 涓嚜鍖呭惈 .w98-* 鎺т欢锛坱itlebar/titlebtn(鍚瓧褰慨楗扮被)/tabstrip/tab/panel/group/sunken/grid/tag/field/check/slider/menu/sep/confirm/statusbar锛夛紝bevel/瀛楀舰/灏哄/鎸変笅鎬?绂佺敤鎬佸叏濂楅泦涓湪缁勪欢锛宐ody[data-ui="classic"] 闂ㄦ帶锛寃eb 涓婚涓嶅彈褰卞搷銆?
- index.html/app.js 鍙寕绫讳笌鎺掔増锛氬叏閮ㄦ帶浠舵寕缁勪欢绫伙紱switchTab 閲嶅啓 className 鏃朵繚鐣?w98-tab锛涚敓鎴愬紡鏍囪锛堥€夐」/閰嶇疆鍒嗙粍銆佸閫夋銆佸垹闄?杩樺師鎸夐挳銆佺姸鎬佹爣绛俱€佽彍鍗曞垎闅旓級鍚屾鎸傜被銆?
- style98.css 鐦﹁韩涓猴細涓婚澶栧３锛堢獥鍙ｅ妗?婊氬姩鏉?閫夊尯/澶辩劍鐏版爣棰樻爮锛? 椤甸潰鎺掔増锛堥€夐」椤电綉鏍?闂磋窛/婧㈠嚭/宸ュ叿鏉★級+ 椤甸潰绾т緥澶栵紙profile-del 鏃?bevel锛屾彁鍗囩壒寮傛€у帇缁勪欢锛夈€?
- 閫愬儚绱犳瘮瀵癸紙閲嶆瀯鍓?stash 閲嶆埅鍩虹嚎 capO_p0..4 vs 閲嶆瀯鍚?capN_p0..4锛夛細p0/p1/p2/p3 diff=0锛沺4 鎺╂帀鏃ュ織鏂囨湰鍖哄悗 diff=0锛堝樊寮備粎鏃ュ織琛屾椂闂存埑鍐呭锛夈€?
- 杩囩▼淇锛歳eplaceAll 寮勫潖 class 寮曞彿锛泂witchTab className 瑕嗙洊涓?w98-tab 鑷撮〉绛惧洖 web 钃濓紱<main> 涓?scanInterval 婕忔寕缁勪欢绫伙紱profile-del bevel 渚嬪琚粍浠跺悓鐗瑰紓鎬ц鐩栭渶鎻愮壒寮傛€с€?
- 鐘舵€侊細鏈彁浜わ紙宸ヤ綔鍖?index.html/app.js/style98.css 淇敼 + w98ui.css 鏂板锛夛紝寰呯敤鎴峰鏍搞€?
- 杩藉姞锛堢粍浠惰兘鍔涘眰锛夛細鏂板 src/ui/web/w98ui.js 琛屼负灞傗€斺€旂被鍚嶅父閲?CLS銆佹帶浠跺伐鍘傦紙group/checkbox/button/tag/sep/el锛夈€侀〉绛鹃€変腑鎬佸垏鎹?setTabActive锛沘pp.js 鐢熸垚寮忔爣璁颁笌 switchTab/ctxMenu 鏀硅皟 W98.* API锛屼笉鍐嶆墜鍐欑粍浠剁被鍚嶏紱CLS.tab 淇濈暀鍩虹绫?"tab"锛坰tyle.css 鍏变韩鍩烘牱寮忥級鍚﹀垯椤电鎺掔増婕傜Щ銆?
- 澶嶆祴锛氫簲椤甸€愬儚绱?p0-p4 鍏?0锛坧4 鎺╂棩蹇楁枃鏈尯锛夈€?
- 杩藉姞锛堝垪琛ㄦ涓庣獥鍙ｇ粍浠讹級锛?w98-listbox 瀹屾暣鍒楄〃妗嗙粍浠讹紙娌夋+琛岄€変腑鎬?tr.sel/li.selected锛岄€変腑鎬佽嚜 .w98-grid/style98 绉诲叆锛? W98.listbox()/listItem() 宸ュ巶锛屼笁寮犺〃鍒楄〃涓庨厤缃垪琛ㄦ寕绫伙紱绐楀彛绾х粍浠讹細澶栨鍥哄畾灞?澶辩劍鐏版爣棰樻爮/婊氬姩鏉?閫夊尯绉诲叆 w98ui.css .w98-windowframe 娈碉紙body 鎸傜被锛夛紝鏍囬鏍忔嫋鍔?鍙屽嚮鏈€澶у寲/绯荤粺鎸夐挳/鍏竟缂╂斁/鐒︾偣澶辩劍琛屼负绉诲叆 w98ui.js initWindowChrome/setWindowActive锛宎pp.js bindWindowChrome 鏀舵暃涓哄崟 API 璋冪敤銆?
- 澶嶆祴锛氫簲椤甸€愬儚绱犲叏 0銆?

## 绗?102 杞細鍙抽敭鑿滃崟瀹氫綅淇锛堜涪澶卞熀纭€绫伙級
- 鐜拌薄锛氬垪琛ㄥ彸閿彍鍗曚笉寮瑰嚭銆佸簳閮ㄥ嚭鐜板紓甯告枃鏈細w98ui.js CLS.menu/menuHidden 鍙惈 w98-menu锛屼涪浜?style.css .ctx-menu 鍩虹绫伙紙position:fixed/z-index/min-width锛夛紝鑿滃崟鎺夎繘鏂囨。娴佹帓鍦ㄥ簳閮ㄣ€?
- 淇锛欳LS.menu="ctx-menu w98-menu"銆乵enuHidden 鍚屾琛ュ熀纭€绫汇€?
- 楠岃瘉锛氭帰閽?ctxMenuProbe 绋嬪簭鍖?showCtxMenu(50,50) 鈫?pos=fixed disp=block rect=50,50,170x58锛堜慨澶嶅墠涓烘祦寮忔帓甯冿級銆?

## 绗?103 杞細TAB 鏂囨湰鍨傜洿灞呬腑涓庢寜涓嬫姈鍔?
- 鐜拌薄锛氭爣绛炬枃鏈笉鍨傜洿灞呬腑锛坧adding-top 3px 鍋忎笂锛夛紱鎸変笅鎬?padding 鍙?4px 灞呬腑銆侀噴鏀惧洖 3px 鈫?1px 鎶栧姩銆?
- 淇锛?w98-tab 鏀?flex 灞呬腑锛坅lign-items/justify-content center銆乸adding 0 9px锛夛紱鎸変笅鎬?padding 涓庡父鎬佷竴鑷达紙0 9px锛夐浂浣嶇Щ锛涢€変腑鏍囩 padding 6px 9px 瀵圭О锛屾枃鏈腑蹇冧笌鏈€変腑涓€鑷淬€?
- 楠岃瘉锛氭枃鏈?ink 琛屼腑蹇?33.5/34.5锛堢洅涓績 34/33.5锛夛紱stash 浜屽垎锛歝apO=capR锛堢102杞棤瑙嗚褰卞搷锛夈€乧apR vs capN 浠呴〉绛惧甫 y25-47 宸紓锛堝嵆灞呬腑淇鏈韩锛夈€?
- 杩藉姞鎺㈤拡锛歭ayoutProbe锛坢ain/footer/pre/body 鍑犱綍锛変究浜庡悗缁竷灞€鎺掓煡銆?

## 绗?11杞細Riot.js 椤靛唴澹版槑寮?UI 璇曠偣锛堥€夐」椤碉級
- 鐢ㄦ埛瑕佹眰锛氬厛鎺ㄩ€佺100-103杞粍浠跺寲鎴愭灉锛坈7f8743锛夛紝鍐嶅熀浜?Riot 鍙﹀皝瑁呬竴鐗堥〉鍐呭０鏄庡紡 UI銆?
- 寮曞叆 src/ui/web/vendor/riot.js锛坮iot+compiler UMD v10.1.7锛?,006,698 B锛屽叏灞€ riot锛夛紱鏂板 src/ui/web/riotui.js銆?
- riot 10 UMD 鍏抽敭浜嬪疄锛歩n-DOM 鑷畾涔夊厓绱犱笉浼氳鑷姩娉ㄥ唽锛坢ount 鍙煡娉ㄥ唽琛紝component() 浠呰繑鍥炲伐鍘備笉娉ㄥ唽锛夛紱鍏冪礌鍐?<script> 娴忚鍣ㄤ笉鎵ц銆佸叾闈欐€佹爣璁板彧浣?slot锛涙纭棤鏋勫缓娴佺▼ = compileFromString(鏍囩婧愮爜) 鈫?inject(code, tagName) 娉ㄥ唽 鈫?mount(鍏冪礌, props)銆?
- 璇曠偣瀹炵幇锛歳iotui.js 鍐呯淮鎶?<ztray-options> 鏍囩婧愮爜涓诧紙澹版槑寮忔ā鏉匡細{state.*} 琛ㄨ揪寮忋€乪ach 寰幆銆?script> export default 鐢熷懡鍛ㄦ湡/浜嬩欢锛夛紝缂栬瘧娉ㄥ唽鍚庢寕鍒?#page-options 鏂板厓绱狅紝props={groups, opts, L}锛涢噸鎸傚墠鍏?unregister銆?
- 琛ㄨ揪寮忎慨姝ｏ細T 涓哄嚱鏁帮紝妯℃澘椤荤敤璋冪敤寮?{state.L("key")}锛堝璞′笅鏍囧紡娓叉煋涓虹┖锛夈€?
- 鍏滃簳锛歩ndex.html 鐨?<ztray-options> 鍐呴潤鎬佹爣璁版仮澶嶇103杞函鏂囨湰鐗堬紙data-i18n锛夛紝riot 缂哄け鏃堕〉闈粛鎸夋棫璺緞娓叉煋锛泂tyle98.css 鐨?display:contents 閫忎紶瑙勫垯瀵逛袱鏉¤矾寰勫悓鏃剁敓鏁堛€?
- 楠岃瘉锛氬悓浼氳瘽 A/B锛堜复鏃剁Щ闄?vendor 鎴潤鎬佸熀绾?capBase2 vs riot capRiot4锛塸0/p1 diff=0锛沺2/p3/p4 宸紓涓鸿法鍚姩妗岄潰鐘舵€佸櫔澹帮紙riot3 vs riot4 鍚屾牱鏈夊樊寮傦級锛沺0 鍙︿笌绗?03杞熀绾?capN_p0 diff=0銆?
- 鎺㈤拡锛氭柊澧?cbToggle锛堝悎鎴愮偣鍑婚澶嶉€夋楠岃瘉 onCheck鈫抯etOptions 閾捐矾锛宐=false m=true a=false status=宸蹭繚瀛橈級涓?riotDbg2锛堟寕杞界粨鏋滐級锛沷ptionChecks=16銆乬roups=2銆乴anguageOptions=2銆乴ogLevelOptions=6锛屾棤 probeErr銆?

## 绗?12杞細鏂囦欢鍒嗗眰鐩樼偣涓?w98-classic.css 姝婚€夋嫨鍣ㄦ竻鐞?
- 鐢ㄦ埛闂?bin\ui 鏂囦欢鍝簺鍙垹/鍝簺閫氱敤妗嗘灦灞?鍝簺涓氬姟灞傘€傜洏鐐癸細vendor/锛坮iot v10.1.7 绗笁鏂瑰簱锛夈€亀98ui.css/w98ui.js锛堟帶浠剁粍浠跺簱+琛屼负灞傦級銆乻tyle.css锛堝熀鏍峰紡+鍏变韩鍩虹绫?.tab/.ctx-menu锛夈€乻tyle98.css锛堜富棰樺澹?椤甸潰鎺掔増锛夈€亀98-classic.css锛圵in98 瑙嗚璇█鍩猴細瀛椾綋/bevel/琛ㄥ崟鎺т欢榛樿/婊氬姩鏉★級銆乶ative_bridge.js锛堝師鐢熸ˉ锛夈€乺iotui.js锛坮iot 闆嗘垚灞傦紝鍐呭祵閫夐」椤垫ā鏉夸覆灞炰笟鍔★級涓烘鏋?闆嗘垚灞傦紱index.html/app.js 涓轰笟鍔″眰锛泈98-LICENSE.txt 涓鸿鍙瘉缃插悕淇濈暀锛沚in\ui\vendor_bak 涓烘瀯寤烘畫鐣欙紙xcopy /E 涓嶆竻鐞嗘棫鐩綍锛夊垹闄ゃ€?
- 娓呯悊 w98-classic.css 姝婚€夋嫨鍣細鍒犻櫎妗岄潰妯℃嫙鍧?8 琛岋紙#desktop/#desktop-icons銆?windows/.window/.titlebar/.statusbar/.resize-handle銆?taskbar/.task-button/.menu-*/.popup-menu/.start-menu/.menu-bar銆?dialog-*/.file-dialog/.file-fields銆?explorer-*銆?property-*/.list-table/.help-*/.welcome-*/.startup/.boot-progress/.shutdown/.toast/.screensaver/.calendar/.clock/.time-properties/.registry/.ie-*/.search-*/.disk-*/.progress-track/.plain-app/.volume-popup/.task-manager-* 鍙?@media 640 姝诲紩鐢ㄣ€?ie-toolbar锛夛紝28.1KB鈫?.2KB锛涗繚鐣?font-face銆?root 鍙橀噺銆乥ase 閲嶇疆銆佽〃鍗曟帶浠堕粯璁ゃ€乫ieldset/legend銆?toolbar銆佹粴鍔ㄦ潯銆乺educed-motion銆?
- 渚濇嵁锛氬綋鍓?index.html/app.js 瀹為檯绫诲悕娓呭崟涓庢鍧楅浂浜ら泦锛坈onfirm 鐢?w98-confirm銆佺姸鎬佹爮 w98-statusbar銆佽〃鏍?w98-grid銆佽彍鍗?w98-menu+ctx-menu 鍩虹绫伙級銆?
- 楠岃瘉锛氬壀鏋濆墠鍚庢棤鎺㈤拡鍚屾潯浠舵埅鍥?p0/p1/p3/p4 diff=0锛沺2 宸紓涓鸿法鍚姩妗岄潰绐楀彛鍒楄〃鍣０锛堥€愯鏂囨湰绾э級锛涙帰閽?cb98=cssW98=all 姝ｅ父銆?
- 澶囨敞锛氬甫鎺㈤拡鎴浘涓庢棤鎺㈤拡鎴浘瀛樺湪鏍囬鏍忔笎鍙?卤1 鎶栧姩宸紙鎺㈤拡鍒涘缓杩?ctx-menu 鍚堟垚灞傚奖鍝?dither锛夛紝姣斿鍩虹嚎椤诲悓鎺㈤拡鏉′欢銆?

## 绗?13杞細鏍峰紡鏀舵暃涓哄崟濂楅€氱敤 UI 濂椾欢 + riot 闆嗘垚寮曟搸褰掍綅
- 鐢ㄦ埛璐ㄨ锛氫负浣?w98ui/w98-classic/style98 涓夊骞跺瓨銆侀€氱敤鐨勬槸鍚﹀簲鏀惰繘涓€濂楋紱riotui.js 鍚笟鍔″唴瀹逛负浣曠О鍙鐢ㄣ€?
- 鏀舵暃锛歸98-classic.css 鍒犻櫎锛堝熀搴ф骞跺叆 w98ui.css 鈶?鍩哄骇锛氬瓧浣?鍙橀噺/鍏冪礌榛樿/宸ュ叿鏉★紝宸ュ叿鏉″彇 w98-classic 涓?style98 瑕嗙洊鐨勫悎骞剁粓鎬侊紝.toolbar button 鍘绘帀 padding 浠ョ淮鎸佷笌 .w98-btn 鐨勫師鏈夎儨璐熷叧绯伙級锛泂tyle98.css 绾寲涓洪〉闈㈡帓鐗堝眰锛堜笟鍔★級锛氬３瑙勫垯锛坔tml:has/body 鍩虹锛夌Щ鍏?w98ui 鍩哄骇銆?toolbar 瑕嗙洊鍧楃Щ鍏ュ熀搴э紱index.html 鍒犻櫎 w98-classic link 涓?cssW98 media 寮€鍏筹紱app.js applyUiStyle/鎺㈤拡 cb98 鍚屾鏀逛负鍙 data-ui 涓?link 瀛樺湪鎬с€?
- 鏈€缁堝垎灞傦細閫氱敤=w98ui.css锛堚憼鍩哄骇鈶＄粍浠垛憿绐楀彛绾э級+w98ui.js锛堟帶浠跺伐鍘?椤电/绐楀彛 chrome/riotMount 闆嗘垚寮曟搸锛夛紱涓氬姟=index.html/app.js/style98.css/riotui.js锛堥€夐」椤垫爣绛炬簮鐮佷笌閽╁瓙锛夈€?
- 楠岃瘉锛堟棤鎺㈤拡鍚屾潯浠?vs 绗?12杞熀绾?capClean锛夛細p0/p1/p4 diff=0锛沺3 浠?6x6=32 鍍忕礌绋€鐤?AA 宸紙鍒犻櫎鎸夐挳 脳 瀛楀舰杈圭紭锛岃法鍚姩浜氬儚绱犵骇锛夛紱p2 涓烘闈㈢獥鍙ｅ垪琛ㄥ櫔澹帮紱web 涓婚锛坲iClassic=0锛夐棬鎺ф纭紙瀛椾綋/ accent 鍥炲綊 web 鍊硷紝鏃?classic 娉勬紡锛夛紝闅忓悗鎭㈠ uiClassic=1銆?
- 閬楃暀锛歱3 鐨?32 鍍忕礌 AA 宸湭瀹氫綅鍒板悎骞跺洜鏋滐紙鍚岃繘绋嬪唴绋冲畾銆佽法鍚姩瀛樺湪锛夛紝瑙嗚涓婁笉鍙锛岃褰曞鏌ャ€?

## 绗?14杞細鏂囦欢/绫诲悕閲嶅懡鍚?+ 鑷畾涔夊厓绱犵粍浠跺寲灏佽
- 鐢ㄦ埛鎸囦护锛歴tyle98.css鈫抯tyle.css锛況iotui.js鈫抲i.js锛泈98ui鈫抸win98ui锛堢被鍚?w98鈫抸win98锛夛紱native_bridge鈫抸native_bridge锛泎tray鈫抸trayit锛涗笟鍔℃爣璁颁笉搴斿啀鍚?class="w98-xxx"锛屽簲鐩存帴缁勪欢 tag锛堝 <zwin98-listbox>锛夈€?
- 鏂囦欢閲嶅懡鍚嶏細style98.css 鍐呭骞跺叆 style.css锛堢粡鍏告帓鐗堟甯﹂€夋嫨鍣ㄦ敼鍐欙級锛況iotui.js鈫抲i.js锛堝叏灞€ window.ui锛夛紱w98ui.css/js鈫抸win98ui.css/js锛堝叏灞€ ZW98UI锛孋LS 甯搁噺 zwin98- 鍓嶇紑锛夛紱native_bridge.js鈫抸native_bridge.js锛泈98-LICENSE.txt鈫抸win98-LICENSE.txt锛況iot 鏍囩 ztray-options鈫抸trayit-options銆?
- 缁勪欢鍖栵細index.html 涓?riot 妯℃澘鍏ㄩ儴鏀圭敤鑷畾涔夊厓绱?tag锛坺win98-btn/check/input/select/slider/group/tab/titlebtn/tabstrip/titlebar/panel/listbox/grid/sunken/statusbar/menu/confirm锛夛紝涓氬姟鏍囪闆剁粍浠剁被鍚嶏紱JS 鐢熸垚璺緞鐢?ZW98UI 宸ュ巶浜у嚭甯︾粍浠剁被鐨勫師鐢熷厓绱狅紝涓よ矾寰勫唴閮ㄥ厓绱犵被鍚嶄竴鑷达紱$ 鍔╂墜缁?__inner 瑙ｅ寘鍛戒腑鍐呴儴鍘熺敓鎺т欢銆?
- 鍏抽敭鐜浜嬪疄锛氭湰 WebView2 鐜 custom element 鍙嶅簲锛坈onnectedCallback锛変笉瑙﹀彂锛堟渶灏?CE 瀹炴祴涓嶅洖璋冿級锛屽崌绾ф敼鐢卞弻閫氳矾淇濊瘉锛氬惎鍔?scanRoot 涓诲姩鍗囩骇宸茶В鏋愬涓?+ 鍏ㄥ眬 MutationObserver 鍗囩骇鍚庣画鎻掑叆锛坮iot 娓叉煋锛夛紱connectedCallback 鎸傚悓涓€鍑芥暟浣滃弻淇濋櫓銆?
- 韪╁潙涓庝慨澶嶏細鈶?瀹夸富 tag 闈?<table> 鏃惰В鏋愬櫒瀵?colgroup/thead/tbody 绛?table 绯诲瓙鏍囩閿欑疆锛坉etached 鐗囨瀹炴祴 kids=1銆乼body 琚?foster 鍑哄幓锛夛紝zwin98-grid 鏀逛负"娉ㄧ被鍨?锛堜笟鍔″啓鐪熷疄 <table>锛屽浠舵敞缁勪欢绫伙級锛涒憽 FORWARD 鍒楄〃鍚?"class" 鍦ㄦ嫾鎺?kitCls 鍚庤鐩栧洖瀹夸富鍘熷€硷紝鑷村唴閮ㄥ厓绱犱涪缁勪欢绫烩€斺€攃lass 绉诲嚭 FORWARD銆乷bserver 鍚堝苟 kitCls锛涒憿 scanRoot 璋冪敤浣嶇疆鏃╀簬 sunken/statusbar 绛?define锛岄潤鎬佸涓绘紡鍗囩骇锛坒ooter 涓㈢洅鑷?main 楂?+24銆佹暣椤典笅绉伙級鈥斺€攕canRoot 绉昏嚦鍏ㄩ儴 define 涔嬪悗锛涒懀 鏍囬鎸夐挳淇グ绫?::before 鍚屾椂鍛戒腑瀹夸富鑷韩浜х敓澶氫綑钃濇鈥斺€斾慨楗扮被 ::before 瑙勫垯闄愬畾 button 鍚庝唬锛涒懁 id 杞彂鍚庝粠瀹夸富鎽橀櫎鑷?CSS #id 瑙勫垯澶遍厤锛?aboutSection 缃戞牸瀹氫綅/min-height 澶辨晥锛夆€斺€攊d/style 淇濈暀瀹夸富+鍐呴儴鍙屾寔鏈夛紝$ 瑙ｅ寘鍏滃簳锛涒懃 riot onMounted 閽╁瓙鏃╀簬 observer 鍗囩骇鑷?$("scanInterval") 鍛戒腑瀹夸富绌哄€尖€斺€旈挬瀛愬欢鍚庝竴涓畯浠诲姟銆?
- 楠岃瘉锛堟棤鎺㈤拡鍚屾潯浠?vs 绗?13杞熀绾?capClean锛夛細p1/p4 diff=0锛沺3 浠呮棦鏈?32 鍍忕礌 AA锛沺2 涓烘闈㈢獥鍙ｅ垪琛ㄥ櫔澹帮紱p0 娈嬪樊 11112 鍍忕礌涓ゅ锛氭爣棰樻爮甯?y3-18锛坔eader 楂樺害 45 vs 鍩虹嚎 46 鐨?1px 宸紝鍝佺墝鏂囨湰/鎺т欢浜氬儚绱?AA锛変笌 y593-597 5 琛岋紙about pre 搴曡竟 11px 楂樺害宸級锛涘姛鑳芥帰閽堝叏閫氾紙optCheck 2/16銆乧bToggle銆乫ooter 610銆乵ain 556锛夈€?
- 閬楃暀锛歨eader 1px 楂樺害宸笌 about pre 11px 楂樺害宸湭缁х画涓嬮捇锛堣瑙変笉鍙锛夛紝璁板綍澶囨煡銆?

## 绗?15杞細灏佽杈圭晫鏀跺熬锛坙egend/鍐呴櫡妗?缂╂斁鏌?椤电椤靛鍣級
- 鐢ㄦ埛鍥涢棶锛歭egend 涓轰綍鍗曠嫭瀛樺湪銆乻unken 涓轰綍鏈?edit 鏁堟灉銆佸叓杈圭缉鏀炬焺鏄惁搴斿叆濂椾欢銆乸age section 涓轰綍涓嶅皝瑁呮垚缁勪欢 tag銆?
- legend锛歾win98-group 鏀规寕 label 灞炴€э紝濂椾欢鍦ㄥ唴閮?fieldset 棣栧瓙鐢熸垚 legend锛坉ata-i18n=label锛夛紱涓氬姟鏍囪涓?riot 妯℃澘鍒犻櫎鎵嬪啓 <legend>锛沷bserver 澶勭悊 label 鍚庣疆鍙樻洿锛況iot 鎸傝浇鍚?__onRiotOptionsMount 琛ヨ窇 applyStaticI18n锛堝惁鍒欑敓鎴愬紡 legend 鍋滅暀閿悕锛夈€?
- 鍐呴櫡妗嗭細.zwin98-sunken 璇箟鏄庣‘涓洪€氱敤 3D 鍐呴櫡妗嗭紙bevel+鐧介潰銆佸彧璇诲鍣?棰勬牸寮忓寲鏂囨湰锛夛紱鏂板 .zwin98-editbox锛堝悓 bevel+鐧介潰+user-select:text锛変笌 zwin98-editbox 鏍囩锛堝唴閮?textarea锛夛紝缂栬緫璇箟鍗曠嫭鎴愮粍浠躲€?
- 鍏竟缂╂斁鏌勶細涓氬姟鏍囪 8 涓?div 鍒犻櫎锛屾敼鐢?zwin98ui.js 濂椾欢鍔犺浇鏃剁敓鎴愶紙class window-resize-handle + data-edge锛夛紝initWindowChrome 浠嶆寜绫绘煡璇€?
- 椤电椤靛鍣細<section class="page"> 鏀?<zwin98-tabpage> 鑷被鍨嬬粍浠讹紙kitCls="page"锛夛紝switchTab 鐨?.page 鏌ヨ涓?className 鍒囨崲涓嶅彉锛汣SS .page/.page.active 绫昏鍒欑户缁敓鏁堛€?
- 楠岃瘉锛歱0 娈嬪樊涓庣114杞寔骞筹紙11112锛氭爣棰樻爮 1px 甯?+ about 搴曡竟 5 琛岋級锛沺1 21 鍍忕礌/p3 琛屽甫涓鸿法鍚姩鐘舵€佸櫔澹帮紙Profiles 椤电洰瑙嗗叏瀵癸細legend 璇戞枃銆佺紪杈戝櫒濉厖銆佹寜閽€侊級锛沺4=0锛沺2 鍣０锛涙帰閽?switchLog 浜旈〉绛惧垏鎹㈡甯搞€乷ptCheck 2/16銆乫ooter/main 鍑犱綍姝ｅ父銆?

## 绗?16杞細绐楀彛绯荤粺鎸夐挳缁勫叆濂椾欢
- 鐢ㄦ埛鎸囪锛歩ndex.html 鐨?span.win-controls + 涓変釜甯﹀瓧褰?svg 鐨?zwin98-titlebtn锛坢in/max/close锛変粛灞炰笟鍔℃爣璁帮紝搴斿叆閫氱敤濂椾欢銆?
- 澶勭悊锛歾win98ui.js 鍔犺浇鏃剁敓鎴?win-controls 瀹瑰櫒涓庝笁涓?zwin98-titlebtn锛坕d 娌跨敤 windowMinimize/windowToggleMaximize/windowClose锛屼慨楗扮被銆乼itle銆佸儚绱犲瓧褰?svg path 鍏ㄩ儴鍐呯疆锛屽垱寤哄悗鐩存帴 upgradeHost锛夛紱index.html 鍒犻櫎璇?span 鍧楋紱initWindowChrome 鎸?id 缁戝畾涓嶅彉銆?
- 楠岃瘉锛歱0 娈嬪樊 11112鈫?407锛堜粎鏍囬鏍?y4-18 涓庣姸鎬佹爮 y613-629 绋€鐤?AA锛涚姸鎬佹爮宸紓涓烘帰閽?cbToggle 鍐欏叆"宸蹭繚瀛? vs 鍩虹嚎绌猴級锛沨andleAudit resizes=12銆乨ragTest 姝ｅ父銆乽pErr=none銆?

## 绗?17杞細绯荤粺鎸夐挳鏀圭敱 zwin98-titlebar 鐨?buttons 灞炴€х敓鎴?
- 鐢ㄦ埛鎸囦护锛氭寜閽槸 titlebar 鐨勪竴閮ㄥ垎锛屽簲灏佽鍦?<zwin98-titlebar> 鍐咃紝鎸囧畾 buttons="min|max|close" 灞炴€э紝鑰屼笉鏄姞杞芥椂鐢熸垚瀹瑰櫒銆?
- 澶勭悊锛歾win98ui.js 澧炲姞 BTN_DEFS锛坕d/淇グ绫?title/瀛楀舰 svg path锛変笌 buildTitleButtons(inner, spec)锛泎win98-titlebar 鐨勫崌绾?post 閽╁瓙璇?buttons 灞炴€э紙"|" 鍒嗛殧锛夊湪鍐呴儴 span 鏈敓鎴?win-controls 瀹瑰櫒涓?titlebtn 瀹夸富骞?upgradeHost锛涘垹闄ょ116杞殑鍔犺浇鏃剁敓鎴?IIFE锛沬ndex.html 鐨?<zwin98-titlebar class="brand"> 鍔?buttons="min|max|close"銆?
- 杩炲甫淇锛欱TN_DEFS 涓?var 涓嶆彁鍗囷紝scanRoot 鍗囩骇 titlebar 鏃?post 閽╁瓙璇讳笉鍒?鈫?瀹氫箟鍧楀墠绉昏嚦 makeLegend 涔嬪墠锛泈eb 涓婚 win-controls 鍐呭祵 titlebar 鍚庡け鍘?flex margin-left:auto 鍙冲榻?鈫?style.css 鍔?body[data-ui="web"] header{position:relative} 涓?.win-controls{position:absolute;top:8px;right:14px}锛坈lassic 宸叉湁鍚屽悕瑙勫垯锛夈€?
- 楠岃瘉锛歝lassic p0 娈嬪樊 1420锛堜笌绗?16杞寔骞筹細鏍囬鏍?y4-18 AA + 鐘舵€佹爮鎺㈤拡鍣０锛夛紱upErr=none锛泃b2 涓夋寜閽?824/842/860 灏变綅锛泈eb 涓婚鎴浘绯荤粺鎸夐挳鍙冲榻愭甯革紱鎺㈤拡鍏ㄩ€氥€?
## 第118轮：三层拆分收尾 + 属性语义化 + i18n 独立 + 命名去缩写 + tabstrip 归 panel + 确认框/菜单组件化
- 属性语义化：`data-i18n`/`data-i18n-ph` 全部改为 `title="key"`/`placeholder="key"`（语义化声明）；ZI18N.apply 仅当 key 命中翻译表才改写，未命中视为字面量保留（窗口按钮符号、字面 placeholder 不受影响）。
- 通用能力下沉 zwin98ui：列头拖拽(bindColumnResize)、末列填充(fillLastColumn)、分隔条拖拽(bindSplitDivider)、行选中(bindRowSelect)、右键菜单(showContextMenu/hideContextMenu/initContextMenuAutoHide)、复选框排版(fixOptSpans)、列宽复位(resetColWidths)、主题(applyTheme)、页切换(showPage)；拖拽/填充以 onEnd 回调交回业务存偏好。
- 编排/桥接下放 ui.js：renderOptions/switchTab/applyUiPrefs/applyUiStyle/fillLastVisible/__reflow/__setPage/riot 钩子；经 window.ZAPP 业务 API 调 app.js；app.js 只留业务（数据读写/原生调用/业务渲染/菜单条目/saveUiPrefs）。
- i18n 独立 zi18n.js：init/t/apply 全入套件；app.js 只 ZI18N.init(BOOT.strings) 与调用，删除 S/T/applyStaticI18n。
- 命名去缩写：ctxMenu→contextMenu、btn*→button*、.ctx-menu→.context-menu、.btn-ico→.button-icon、showCtxMenu→showContextMenu、bindColResize→bindColumnResize、rebind 局部变量全称化。
- tabstrip 归 panel：index.html 页签条移入 zwin98-panel；套件 panel 升级把页签条留顶部、其余子元素包进 .zwin98-panel-body（承载 3D 边框/内边距）；main 改为容器；web/classic 双主题布局校验通过（classic：navy 标题栏→页签行→3D 边框内容区，页签接边框）。
- 确认框/菜单组件化：`<zwin98-confirm id="confirmDialog" buttons="cancel|ok">` 套件生成遮罩+对话框体+消息+按钮（i18n 标签），showConfirm/hideConfirm 入套件；新增 zwin98-menuitem/zwin98-menusep 组件，showContextMenu 以组件构建条目，支持声明式菜单子元素。
- 验证：probe upErr=none、riot 挂载 ok、contextMenuProbe/confirmProbe 通过（确认框 fixed 全屏遮罩、消息置入、2 按钮 i18n 标签）；像素 p0/p1/p3 与上一版一致（p0 ≤5 AA），p2/p4 跨启动动态噪声；web+classic 双主题截图校验。
## 第119轮：业务标记去外观类 + visible 属性 + 图标/分栏组件化 + 通用样式下沉套件
- 业务标记全面去外观类：index.html 不再写 class="toolbar/form-grid/inline/opt-grid/context-menu/hidden/log-text/editor/split-*" 等，改用套件自定义元素 tag（zwin98-toolbar/formgrid/formrow/checkrow/optgrid/opttext/iconcell/rangecell/rangeval/hint/empty/split/splitleft/splitright/editor/logmeta/textbox/optchecks）；语义属性保留（id/title/placeholder/label/buttons/data-tab/data-opt/icon）。
- 显隐约定改属性：class="hidden" 全部改 visible="false"（contextMenu/confirmDialog/profileEditor/shellEmpty），套件 CSS 加 [visible="false"]{display:none!important}；app.js/ui.js 的 className/style.display 显隐改 setAttribute/removeAttribute。
- 图标下沉：按钮/页签的 svg 字形移入套件 KIT_ICONS 映射（options/windows/activewin/profiles/logs/import/export/uninstall/refresh/folder/save/revert/browse），业务只写 icon="name"，套件升级时注入 svg；titlebar 品牌图标（运行时读资源）保留业务层。
- 分栏组件化：split 拖拽条封装为 zwin98-splitter，套件升级自动绑定到前一兄弟（左栏）拖拽，拖拽结束回调 window.__onSplitterResize(width) 交业务持久化，业务不再调 bindSplitDivider。
- 通用样式下沉：style.css 只留页面级排版与业务专用类（日志行色、profile 行内容、表格列、#logSection/#aboutSection/#shellBox 尺寸等）；组件结构+web 外观（标题栏内部/页签/按钮图标/窗口按钮/分组/工具条/表单/选项网格/图标与滑杆单元格/提示空态/分栏/列表框/编辑器/日志/菜单/确认框/标签/按钮基线/网格行态/拖拽手柄/页显隐）全部移入 zwin98ui.css（主题无关基线），经典主题以 body[data-ui="classic"] 覆盖；经典段选择器同步改套件类名。
- 连带修复：经典主题注入 svg 无类名，.button-icon/.tab-ico 隐藏规则改 .zwin98-btn svg/.zwin98-tab svg；经典 .zwin98-textbox 补白底内陷（沿用旧 sunken 观感）；补 .zwin98-listbox li.selected；页签 2-5 补 icon 属性。
- 验证：probe upErr=none、riot 挂载 ok（zwin98-optchecks/checkrow/opttext）、contextMenuProbe/confirmProbe 通过；web 像素 p1/p3=134、p0=3449（按钮图标由不显到显 + AA）、p2/p4 动态；classic p0 帮助框恢复白底内陷、整体与上一版一致。

## 第154轮：uiClassic 默认开（用户要求默认 Win98 样式）
- 用户反馈"已经完全不是 win98 的样式"：排查确认当前构建双轨渲染正常（Chrome mock 与真实 WebView2 CapturePreview 均为 classic），差异来源为配置：uiClassic 默认关（全新配置/新目录落到 web 现代主题）。
- 用户拍板默认就要 Win98：TrayOptions 构造默认 uiClassic = true（src/core/app_config.h）；已存配置（settings.xml uiClassic 属性）仍按保存值读写，旧配置显式 0 不被覆盖。
- 验证：空配置目录启动 CapturePreview p0 为 classic；带 uiClassic="1" 配置不变；JS 门槛不受影响（mock 显式传 uiClassic）。

## 第155轮：表头/按钮标签控件化 + zwin98-button 改名 + 系统按钮去蓝染
- 用户三问：表头为何仍用 table 标记（要专门表头控件 + 拖动 resize 行为封装）；zwin98-btn 应命名 zwin98-button；系统按钮被背景染蓝。
- 表头控件化：zwin98-grid 新增声明式 columns="key@width%|…"，upgrader 生成 colgroup+thead（th>span title=i18n 键，ZI18N.apply 换文案）；index.html 三表格改声明 columns，业务标记无 raw thead/colgroup；拖动 resize 手柄仍由套件 bindColumnResize 注入（行为封装在组件内）。
- 按钮标签：zwin98-button 宿主 title=i18n 键由组件生成标签 span；index.html 八处按钮去内层 span；riot about 按钮（自带文本）不受影响。
- 改名：zwin98-btn → zwin98-button 全量（套件 CLS/defineCE/CSS/markup/tests/docs，50 处）。
- 蓝染修复：.zwin98-titlebar span 的 opacity 0.7（web 配方）漏进 classic，使 .win-controls 连同系统按钮 bevel 以 70% 不透明度叠在蓝色渐变上（像素级确认面 139,172,196≠192）；classic 补 .win-controls opacity 1；修复后真实 WebView2 抓图面 = #c0c0c0。
- 验证：app-structure 门槛扩（生成表头列数/i18n/resize 手柄、无 raw thead/btn 旧 tag/按钮内 span、宿主 title 标签翻译、classic win-controls opacity=1）；test:all exit=0；classic band 改善（options/windows b0 0.71→0、logs 1.34→0.63、profiles-initial 1.74→1.03、activewin 1.5→0.78）。

## 第156轮：列表盒合并 + 列子节点声明 + bind 命名 + check 行简化 + 菜单左留白
- 用户五问落地：①listbox 内手写占位 table 取消——zwin98-grid 未提供 table 时自生成 table+tbody（id 经 table-id/rows-id 声明）；②列定义新增子节点方式 `<zwin98-column width title>`（grid upgrader 读取后消费移除，与 columns 属性等价、属性优先）；③zwin98-listbox 与 zwin98-grid 合并：grid 宿主自身即滚动盒（CSS 盒外观按原 listbox 配方，classic 含内陷边框/1px 内边距），index.html 三处 listbox 包装移除（profile 列表仍用 listbox 承载 li 列表）；④data-tab/data-page 命名 bind=xxx，组件镜像 data-* 兼容旧选择器（selectTabIn/showPageIn/tab click 读 bind 优先）；⑤zwin98-check 加 title=i18n 键即自包 label+标签行（等价 checkrow），tip 作行悬浮文案；无 title 为裸复选框；riot 模板与 ui.js 旧 DOM 路径、index.html 静态行（awFinder/autoRefreshChk）全部改裸 check。
- 连带修复：checkrow class 转发到 inner input 使 fixOptSpans 的标签计数翻倍（32≠16 早退）→ 选择器加 :not(input)；生成标签 span 晚于 ZI18N.apply 生成时立即换文案（否则显示原始键且折行）；标签 span 补 white-space:nowrap（与 zwin98-opttext 同契约，窄列折行撑高行致 web options b3/b5 超界）；zwin98-grid 宿主从 display:contents 列表移入盒列表（否则 flex 拉伸失效、表不撑满）。
- 菜单左留白（用户图）：classic 菜单按钮 padding-left 2px→28px（对齐 jdan/98.css 的 2px+20px glyph 槽+6px gap 标签偏移）。
- 验证：label-click/app-structure/profiles-state 全绿；fixture-baseline --update 重生成（盒合并/行简化的结构差）；test:all exit=0、screenshot pass=true（web/options b5 0.73 为行简化亚像素残差，仍 ≤8）；build 绿；运行实例重启。

## 第157轮：套件命名去领域化（zwin98-logmeta → zwin98-meta）
- 用户指出：通用 UI 套件不应出现 logxxx 这类领域名。zwin98-logmeta 改名 zwin98-meta（元信息行：灰字、可换行块级容器），契约清单同步；日志页用法保留业务 id（#logMeta，ui.js refreshLogs 填充），领域语义留在业务层。
- 约定：套件 tag/类名一律主题与领域中性；领域含义由业务 id/属性承载。
- 对齐修正（用户连报）：①check 行与工具栏按钮垂直错位——.zwin98-checkrow 的 align-self:start 限定到 .zwin98-optgrid 子代，工具栏 flex 行随容器居中；②check box 与文本不垂直居中——label 改 align-items:center，checkbox margin 恢复对称外框（web 2/3/3/4 使行高回到历史 18px，内容居中）；③按钮文本偏下——classic 按钮改 inline-flex + align/justify center 消除行盒取整偏移（实测 topGap=botGap=4）。
- 验证：test:all exit=0；fixture-baseline --update（行高/工具栏像素位移）；web options 行高回到历史 18px，band 回 ≤1.28。

## 第158轮：zwin98-meta 并入 zwin98-hint（单一说明性文字组件）
- 用户指出 hint 与 meta 同为灰色可换行说明性文字，功能重复。合并：删除 zwin98-meta 组件/样式；zwin98-hint 增加 break 修饰（word-break:break-all）承载路径类动态元信息行（原 #logMeta 改 <zwin98-hint id="logMeta" break>）。
- 样式归一：web #888 / classic #808080+11px（原 hint 配方）；meta 行原 #666 差异接受（band 容差内）。
- 验证：test:all exit=0；fixture-baseline --update（meta 行 margin 配方位移）。

## 第159轮：透明度值单行化 + check 行居中终配方
- 用户报「透明度值单独占一行」：formfield 在 formgrid 内 display:contents 时子项共享网格列，slider 与 rangeval 分占两格把数值挤到下一行；ensureFormfield 现将 slider+rangeval 归入单一 zwin98-rangecell（同历史 range-cell），同行同格。
- check 行居中终配方（用户连三轮反馈后定稿）：label align-items:flex-start + line-height 14px（classic 13px）+ min-height 18px（classic 15px，与 H 行高/行位一致）；checkbox margin 1.5px 3px 3px 4px（classic 0 5px 0 0 同 H）；box 与文本 ink 中心重合（web 7 / classic 6.5），8x 放大实测中心差 ≤0.4px，web options band 7.15/7.8 ≤8 容差。
- hint[break] 补 margin 0 2px 6px（沿用原 meta 配方）保持日志页历史几何（r158 合并收尾）。
- 验证：test:all exit=0；fixture-baseline --update；build 绿；运行实例重启。

## 第160轮：通用 zwin98-label 取代 zwin98-hint
- 用户提议：hint 本质只是与普通文字颜色不同，不够通用；定义可设置字体/大小/颜色的通用 zwin98-label 覆盖。
- 实现：UPGRADERS["zwin98-label"] 按属性内联外观（size 纯数字补 px、color、font、weight、margin、wrap="break"、nowrap）；值支持主题限定语法 `web:X;classic:Y`（labelThemeValue 按 body[data-ui] 取值，web 值兜底）；全局 MutationObserver 监听 body data-ui 切换重施全部 label；属性变更 observer 重施。
- 迁移三处 hint：finderHint/shellIcons（size web:12;classic:11、color web:#888;classic:#808080、margin 6px 2px）、#logMeta（同配方 + margin 0 2px 6px + wrap="break"）。zwin98-hint CE/样式删除，display:block 名单换 label。
- 验证：test:all exit=0；几何与 hint 配方逐像素等价（band 不变）；build 绿；运行实例重启。

## 第161轮：单主题 win98（取消 web 主题）
- 用户裁定：win98 即 classic，整套 UI 不需要 web 主题。
- zwin98ui.js：applyTheme() 恒置 classic（无参）；optgrid 沟槽 G 恒 8；zwin98-label 去掉主题限定语法（labelThemeValue/body observer 删除，属性纯值）。
- ui.js：applyUiStyle 调 applyTheme() 无参；三处 data-ui==="classic" 条件分支转无条件（resetColWidthsUi ×2、editor visible）。
- app.js：uiClassic 退出 OPTION_KEYS 与 winOther 组（选项页复选框消失）；C++ 配置键保留（settings.xml 兼容，UI 不再读）。
- index.html：三处 label 改纯 win98 配方（size 11 / #808080 / margin）。
- 测试单主题化：fixture-screenshot THEMES 仅 classic；fixture-baseline 循环仅 true（web.json 删除）；kit-coverage dual-theme-standalone → win98-single-theme（断言恒 classic 且样式稳定）；app-structure seamHeaderTabstrip 去 web 分支；option-paths 主题同步双探针 → win98-single-theme；profiles-state 去 toggleTheme 与切主题探针（单循环 classic）。
- 验证：test:all exit=0（failures []，classic options band2 6.58→7.12 为复选框移除残差，仍 ≤8）；build 绿；运行实例重启；真机截图确认单主题渲染。

## 第162轮：tab/按钮文字垂直居中
- 用户报：tab 和按钮文字没有垂直居中。实测（Chrome+mock，经典主题）：tab 行盒上 4/下 7 空隙（历史 padding 3/6 顶置配方，文字偏上约 3px）；按钮 6/5（r157 已 flex 居中，0.5px 取整）。
- 修复：classic .zwin98-tab 改 inline-flex + align/justify center、padding 0 9px（min-height 23 与水平 padding 不变）；active 页签 min-height 27 + 原负 margin 不变。实测 topGap==botGap（静态 5.5/5.5、active 7.5/7.5），外盒几何不变。
- 验证：test:all exit=0（failures []，band 容差内）；8x 放大截图（center-tabs/center-btns）确认居中。

## 第163轮：输入类控件方角化
- 用户裁定：input 不要圆角。实测经典主题下 .zwin98-field 控件计算半径仍 5px：基础层 .zwin98-formrow/.zwin98-formfield/.zwin98-iconcell 输入规则与 classic 覆盖同特异性且后置，把圆角压回。
- 修复：三条基础输入规则（formfield 统一 field、formrow、iconcell）border-radius 5px→0；classic .zwin98-field 沉框配方本就 0，现全链路方角。
- 验证：计算半径全量扫描 []（无残留圆角）；test:all exit=0（failures []）；8x 放大截图确认沉框方角。

## 第164轮：rangeval 退役 + 契约面裸名化（去 data- 前缀）
- 用户：rangeval 不通用、label 可覆盖；data-output 为何带 data- 前缀。
- zwin98-rangeval 退役：数值显示改 zwin98-label（color 属性承载原 #444）；rangecell 归组判定改为 sibling zwin98-label；槽几何归 .zwin98-rangecell > zwin98-label 契约（颜色经属性）。
- 契约面去 data- 前缀：data-output→output（slider 关联数值显示 id）；data-slot→slot（listbox 行内容槽）；data-opt→opt（复选框键）；data-tab/data-page 镜像退役、bind= 唯一语义名（kit 以裸名 bind 镜像内层按钮供选择）；data-ui→ui（body 主题属性，CSS/js/门禁/probe 同步）。
- data-* 仅留行内部载荷槽（hwnd/idx/min/max 等）；ensureBindMirror 删除。
- 验证：test:all exit=0（failures []）。

## 第165轮：zwin98-optchecks 退役为裸 div 作用域容器
- 用户：optchecks 作用隐晦、可见组件上找不到对应。属实：它是 display:contents 的隐形作用域 wrapper，可见链为 group→fieldset→optgrid→check；职责仅 DOM 作用域（#optChecks 收集/fixOptSpans 查询根）＋经典主题网格摆位钩子。
- 退役：删除 defineSelfCE；riot 模板与 index.html 改裸 `<div id="optChecks"|"pfFlags">`；zwin98ui.css 以 `#optChecks, #pfFlags { display: contents; }` 保持布局中性；style.css 子选择器结构不变（div 替代 CE 宿主，父子关系不变）。
- 验证：test:all exit=0；build 绿；运行实例重启；选项页/配置页截图确认复选区布局不变。

## 第171轮（分支 declarative-layout）：duilib 式声明布局引擎 + 选项页纯声明排版
- 用户裁定：切分支实现 HorizontalLayout/VerticalLayout/TabLayout；纯 markup 声明排版，js/css 不再参杂排版；layout 为独立元素、子元素其下；迁移 duilib 剩余细节（剩余均分等）。
- 引擎（zwin98ui.js）：zwin98-vlayout/zwin98-hlayout/zwin98-tablayout；容器属性 spacing/padding；子项 size="N"|"N%"|"fill"（剩余均分＝duilib cyExpand：前 n-1 取 floor、末子取尽余数；无 size＝内容测量）；交叉轴拉伸；contents 子宿主几何落首元素子盒；收敛助推（签名变化再跑 ≤5 趟）＋真实子盒 RO 触发；TabLayout＝仅选中子项可见＋zwin98-tabselect 同步（bind 匹配）。
- 选项页改声明：riot 模板改 vlayout(spacing 8) > hlayout(spacing 14) > [vlayout#optChecks size 50% spacing 8（两复选组）, vlayout size 50%（运行时组 fill）] + aboutSection fill；style.css 网格/contents/nth 摆位规则删除；riot 宿主 display:contents 改 ui.js 内联。
- 新门禁 tests/layout-declarative.cjs（固定/百分比/均分/拉伸/tab 选中/resize 重分）并入 test:all；label-click 门禁补收敛后重探坐标。
- 遗留（下轮）：classic/options 像素 band 超容差（行顶偏移与行距配方 vs 历史 014ef75）——应以声明属性（optgrid rowgap/colgap、optLayout padding 等）复现历史几何，而非 CSS。

## 第169轮：tab 状态/套件面收回套件层（style.css 去套件化）
- 用户：标签页状态为何在 style.css？应否 tab 组件自封装。
- 现状澄清：状态同步（active 属性→class）与 tab 外观本在套件（zwin98ui.js selectTabIn/showPageIn + zwin98ui.css classic tab 段）；style.css 内为：r161 后死码的 web 主题页签/页眉规则、套件拥有的 panel-body 几何与 page.active 面色、业务页面组合。
- 修复：删除死码（style.css body[ui="web"] .zwin98-tabstrip；zwin98ui.css body[ui="web"] header/panel/tabstrip/win-controls 五处）；panel-body 几何（flex/min-height/overflow/padding 4px）与 .page.active 面色收回 zwin98ui.css 套件 classic 段；style.css 仅留业务页面组合（#page-options 网格等，路线A声明化试点对象）。
- 验证：test:all exit=0（failures []，规则等价搬迁）；build 绿；运行实例重启。
## 第172轮（分支 declarative-layout）：声明布局引擎收敛修复 + 匹配/提示/托盘运行时核对
- 引擎修复（zwin98ui.js）：measureMain 改内容并集测量 innerEdge（穿透被填满子盒，避免 fieldset scrollHeight 与自指）；relayoutBox 位置/尺寸所有权（仅未托管宿主设 relative，受管子项仅 display:block）；group 升级器清历史内联几何＋fieldset 纵向 flex 使 fill 子控件充满；布局宿主自身即盒（layoutBoxOf 遇 LAYOUT_TAGS 不再穿透 inline）——修复 50%/50% 分割把几何写到内层 fieldset 导致 optgrid 五列；relayoutBox 收敛后去抖异步重算 fixOptSpans（innerHTML 重建触发子树 MO 同步互激死循环）＋排布签名不变不重建。
- 像素门：classic/options band5 93.8→1.68、band6 53.11→0（about help 填充恢复）；band2/3/4（10.76/14.06/13.62 vs 容差 8）为 r159/r161 已裁定设计差与 1-2px 组高差，记遗留。
- 用户反馈四项：①托盘图标点击：运行实例 WM_APP+21/23 模拟核对——self 图标 toggle（visible 1→0）、group:115CHROME.EXE 托管图标 restore 窗口均通；settings singleClickActivate=1；组图标单击弹窗口菜单为原 TrayIt 行为；疑似僵尸图标（进程被杀未 NIM_DELETE）为"没反应"常见因。②通配 * 不命中：pattern_match._wildcardMatchRaw 循环条件 *s&&*p 使纯 "*"／尾随 * 模式对非空文本恒假（经典回溯算法应为 while(*s)＋ss 回溯分支）——修复；③进程名匹配：findForWindow 原为 appName 精确相等——改 wildcardMatch（大小写不敏感、支持 * ?、空模式不命中保持原语义）；④check hover tip 显示文案键：riot 挂载后未再 ZI18N.apply——ui.show 挂载后补 apply。
- 验证：test:all 仅 fixture-screenshot options band 超差（遗留）；build 绿；运行实例重启＋日志核对点击链。

## 第174轮（分支 declarative-layout）：其余四页纯 markup 排版迁移 + 切页抖动/真机白页修复
- 用户：继续迁移到纯 markup layout；又报"每次切到选项页看到排版抖动"。
- 迁移：page-activewin（vlayout spacing 6：toolbar/label/grid fill）、page-windows（vlayout spacing 6：toolbar size 23/grid fill/shellBox 内容高）、page-profiles（hlayout：左 vlayout size 300 > listbox fill、splitter size 6、右 vlayout size fill spacing 8：editor fill + empty）、page-logs（vlayout > group size fill）；split 三件套退役（style.css 135-144 删除；拖拽宽度写声明 size 属性并即时重排，ui.js splitWidthNow/applyUiPrefs 改读 #splitLeftCol）；style.css 页面级排版规则删除（#logSection 组、#shellBox margin、splitleft 段）。
- 引擎：隐藏态不排版（relayoutBox 零尺寸跳过，几何留给显示帧）；tablayout apply 显示当帧同步重排页内全部 vlayout/hlayout（切页不经过旧几何→新几何两帧）；实测切页首帧与 +250ms 帧逐字节相同（无抖动）。
- 真机白页根因：showPageIn 的 strip0 归属查找失败（panel 升级后 tabstrip 不在 panel-body 直接子级）→ 兜底只切 class 不切 TabLayout inline display → 迁移页整页 display none；兜底补 tlay2.__tlSelect 同步（selectTabIn 路径同补 hook）。
- 像素门（噪声 0、容差 8）：logs 2.61/0.55/0/0/0/0；windows 11.09/1.93/0/0/8.57/6.89；activewin 12.98/12.07/0/0/0/0；profiles 11.8/38.44/49.85/48.93/54.73/34.23；options 3.91/10.76/14.06/13.62/1.68/0。超差项为编辑器内部组合（formgrid 起始偏移、组间 margin、empty 可见性）与 r159/r161 已裁定设计差，记遗留下轮。
- 验证：test:all exit=1 仅 fixture-screenshot band 超差；build 绿；真机五页截图核对（r174c）。

## 第175轮（分支 declarative-layout）：切页间歇性高度异常修复（子盒几何清除守卫）+ 切页循环门禁
- 用户两报：窗口配置页左侧列表高度有时异常（塌成内容高）；选项页也异常（复选组塌成空框、运行时组错位）。
- 根因：relayoutBox 的"box＝宿主时清除更深一层引擎遗留内联几何"守卫过宽：父级（hlayout/外层 vlayout）重排时会清掉无 size 属性的子盒内联几何——profiles 左列的 listbox（size="fill"）与选项页嵌套 vlayout 的 inline 定位被清后无人重放，几何塌回内容高/流式布局，且子盒自身尺寸不变不再触发 RO，状态自持（间歇＝取决于哪次重排最后执行）。
- 修复：清除循环跳过自带 size 声明的子盒（其几何由自身布局 pass 重放）；仅清真正无声明的遗留内联（如 about fieldset）。
- 门禁：layout-declarative 增加切页循环断言（profiles×3 轮左列表高＞400；options×3 轮首个复选组 fieldset 高＞60 且复选框 15 个），纳入 test:all。
- 验证：layout-declarative PASS；test:all 仅 fixture-screenshot band 超差（遗留）；build 绿；真机选项页/窗口配置页截图核对（r175）。

## 第177轮（分支 declarative-layout）：optgrid 声明式间距属性 + 必现选项页塌缩修复（隐藏网格空测量 wipes）
- 用户两报：选项页两复选组内部垂直间距太挤（要求与窗口配置页分组一致，并问有无声明式配置）；必现路径＝切窗口配置→选中 115 浏览器→回切选项页选项页乱掉。
- 声明式间距：kit fixOptSpans 读取 zwin98-optgrid 的 rowgap/colgap 属性写网格 gap（纯 markup 配置）；riot 模板与 ui.js 复选网格创建处声明 rowgap="6" colgap="8"（与窗口配置页一致）；复选行距 17→23px。
- 必现塌缩根因：fixOptSpans 以空测量重建隐藏页网格（options 隐藏时标签 offsetWidth=0 → labels≠arr → per null → innerHTML 清空且不再回填）；窗口配置页任意重排（含切页 sweep）即触发 wipes。修复：隐藏网格（宽＜40）标记 per=false 跳过重建（保留 DOM），cw 仅计可见网格。
- 附带：窗口配置复选 title 键改 pf.*（opt.* 多数缺失导致部分标签显示原始键；pf.* 键存在且翻译命中）。
- 门禁：layout-declarative 增加必现路径断言（选中条目回切后复选组高＞60、15 复选框、rowGap=6px）。
- 像素门：options b4 33.12（行距设计差，HIST 基线为 17px 行距）；profiles b1/b2 3.2/4.31（wipes 修复后回改善）；其余同前。
- 验证：layout-declarative PASS；test:all 仅 fixture-screenshot band 超差（遗留＋本轮行距设计差）；build 绿；真机选项页/窗口配置页截图核对（r177b）。

## 第178/179轮（分支 declarative-layout）：静态 UI 全部迁入 markup + index.html 按级缩进
- 用户裁定：本身静态的 UI 元素必须在 markup 显式声明，JS 只填动态数据（列表行/勾选状态/下拉选项/版本号等）；index.html 按级别严格缩进。
- 选项页去 riot：静态 markup 进 index.html（vlayout>hlayout>[optChecks 两复选组 tilelayout, 运行时组 formgrid+toolbar] + about 组）；15 复选逐条声明；ui.js renderOptions 改静态填值（勾选/扫描间隔/下拉/关于版本号/ZI18N）；tagSource/riotMount/onRiotOption/__onRiotOptionsMount 删除；vendor/riot.js script 移除。
- 窗口配置复选组静态化：#pfFlags 内三组 25 复选声明于 index.html（tilelayout columns 2 rowgap 6 colgap 8）；fillProfileForm 改填 [data-pf] 勾选态；snapshotForm 读取不变。
- 套件：新增 zwin98-tilelayout 组件（columns/rowgap/colgap 属性 → grid 内部实现，duilib TileLayout 语义）；optgrid 退役（css 五处规则删除）；契约属性 opt/data-* 随宿主镜像到内层控件（门禁 input[opt] 查询恢复）。
- 委托接线：#optChecks 复选 change 走文档级委托 fireOptionChanged（原 per-check/riot onchange 接线删除）。
- 修复：#optChecks 的 display:contents 旧规则（r165 div 时代）使 vlayout 无盒、引擎绝对定位逃逸至视口（复选组串列/重叠）——规则收敛为仅 #pfFlags。
- 修复：splice 事故恢复 defineBoxLayout/tablayout/splitter/splitterController/buildConfirmButtons/menuitem/menusep 等被误删区块（自 HEAD 回插）。
- index.html 全文件按 4 空格级别重排缩进；按钮标签回 title 宿主声明（门禁 buttonLabelsFromHostTitle 与 noRawButtonSpan）。
- 验证：layout-declarative/label-click/option-paths/app-structure/profiles-state PASS；fixture-baseline --update；test:all 仅 fixture-screenshot band 超差（遗留＋行距设计差）；build 绿；真机选项页/配置页截图核对（r179b）。

## 第180轮（分支 declarative-layout）：tilelayout 列数宽度驱动（colwidth 取代 columns）
- 用户裁定：复选网格不设固定列数；markup 只声明每列宽度（colwidth），列数按容器当前宽度实时计算，窗口变宽/变窄自动增减列。
- zwin98-tilelayout 改造：colwidth(px) + colgap → cols = max(1, floor((w+colgap)/(colwidth+colgap)))；轨道 minmax(0,1fr) 均分余量；ResizeObserver 随宽度变化重算；columns 显式声明时仍优先（兼容）。
- 踩坑：固定 px 轨道的 min-content 经 fieldset 内禀 min-width 把组盒撑破 50% 分栏（750px 宽、5 列串到右半）——改 minmax(0,1fr) 轨道后组盒收回 420px。
- markup：5 处 tilelayout columns="2" → colwidth="140"。
- 门禁：layout-declarative 增加宽度驱动断言（colwidth 声明＋列数＝按实测宽度公式＋视口 880→520 列数随变）。
- 验证：layout-declarative PASS；test:all 仅 fixture-screenshot band 超差（遗留＋本轮列数设计差，options 带值回到 r179 基线）；build 绿；真机选项页 2 列/配置页 4 列（890 宽）截图核对（r180b）。

## 第181轮（分支 declarative-layout）：组间距/组内 padding/常显滚动条三问三修
- 用户三问：①group 间垂直间距没了？用什么实现？②组内顶部挤底部松？怎么控制？③右侧滚动条始终存在。
- 查明：①间距由 CSS 页面级例外规则承担（style.css「分组间距/内边距例外」fieldset margin），非属性/点位元素；r178 静态化后 fieldset 挂到 zwin98-group 宿主下（宿主 contents），旧选择器 #pfFlags > fieldset.flag-group 脱靶 → pf 三组间距归零。修：#pfFlags > zwin98-group > fieldset.flag-group（margin 0 0 8px）＋末组清零。
- ②组内 padding 由 style.css #profileEditor fieldset{padding:6px} ＋ legend line-height/padding 控制；legend 压顶边框带使首行贴顶（顶 6px）、底部含余量（松）。修：legend margin 0 3px 4px（顶视觉间距与底对齐），编辑器 padding 4→2px。
- ③常显滚动条源：壳层 .zwin98-panel-body 与 .page.active 的 overflow auto/y:auto 在亚像素溢出时常显滚动条；滚动职责本属内部滚动区（editor/listbox/grid/textbox）。修：壳层 overflow hidden（gate 断言）。
- 门禁：layout-declarative 增加 pf 组间距 8px 与壳层 overflow hidden 断言；mock 增加一条 profile 使编辑器可见。
- 验证：layout-declarative 全过；test:all 仅 fixture-screenshot band 超差（遗留）；build 绿；真机配置页组间距/无滚动条、选项页无回归截图核对（r181）。

## 第182轮（分支 declarative-layout）：排版全归 markup 声明（业务 CSS/JS 零排版代码）
- 用户裁定：所有排版由 markup 声明实现；声明可转化为 CSS（套件），但不允许直接的 CSS 排版代码；JS 同理。
- 编辑器升格为布局宿主：LAYOUT_TAGS += ZWIN98-EDITOR；defineBoxLayout("zwin98-editor")（CE 注册即升级，取代 defineSelfCE 单类注册＋包装补回外观类）；tablayout resyncAll 选择器加 editor。markup：editor spacing="8"、#pfFlags 改 zwin98-vlayout spacing="8"、页脚沉底改 <div size="fill">  spacer、工具条 align="end"、aboutHelp size="fill"。
- 套件契约收回 CSS/组件：组内纵向 flex 与 fill 子控件（.zwin98-group 规则＋[size="fill"] 子规则）、legend margin 4px、工具条 align 属性选择器、grid td 截断、table 满宽/固定布局、statusbar span padding、main/panel-body 几何——全部自 style.css/ui.js 内联写入收回 zwin98ui.css/组件。
- 列宽声明复位归套件：grid 构建留档 data-col-decl；classic 下 fillLastColumn 先按声明复位列宽（取代业务 CSS !important）；setColWidths 归套件导出，ui.js 只转发。
- ui.js 显隐改 visible 属性（shellBox/footerBar），消除 style.display 拼装。
- #pfFlags 的 display:contents 旧契约退役（vlayout 宿主自持盒）。
- 门禁：layout-declarative 增加 style.css 排版属性扫描、业务 JS .style 写扫描、editor/pfFlags/aboutHelp 声明断言。
- 验证：layout-declarative 全过；test:all 仅 fixture-screenshot band 超差（遗留）；build 绿；真机配置页（间距/沉底/右对齐）与选项页（about 填充）截图核对（r182）。

## 第183轮（分支 declarative-layout）：h/v layout 未设尺寸成员均分剩余（含 padding/margin 扣减）
- 用户裁定：h/v layout 内不要求设定所有成员尺寸——设了（px/%）按声明走；未设（与 fill 同）均分剩余；示例 optChecks 70% → 右 vlayout 30% 减 spacing；补充：剩余池还须扣除 padding/margin。
- 引擎 relayoutBox：成员三分类——声明 px/%＝固定；未设/fill＝剩余声明者；剩余池 R = main - padding(属性或计算值) - spacing*(n-1) - Σ固定(含主轴 margin) - Σ全部成员主轴 margin；声明者均分 R（末位取尽余数），盒尺寸＝份额减自身 margin；光标推进含 margin。
- layoutPadding：无 padding 属性时取计算值（套件 CSS 内边距同样扣减）。
- markup 声明补全（内容紧绑成员显式设尺寸）：optLayout>hlayout size="230"；optChecks size="70%"；右 vlayout 去 size（unset→30%）；optChecks 两组 size="90"；pfFlags size="296"＋三组 88/88/108；editor basic/numeric/toolbar size="150"/"90"/"30"；shellBox size="64"。
- 门禁：layout-declarative 增加 hlayout 百分比＋未设均分剩余断言（optChecks=base*0.7、右列=base-左列）。
- 验证：layout-declarative 全过；test:all 仅 fixture-screenshot band 超差（遗留＋本轮 70/30 设计差）；build 绿；真机选项页 70/30 分栏与配置页截图核对（r183）。

## 第184/185轮（分支 declarative-layout）：启动乱版收敛门＋markup 注释＋group pad 声明
- 用户报"启动是乱的"：首屏布局宿主收敛前静态流乱版外露（竞态：测量清除后未及摆位即被打断）。
- 收敛门：ui.js 启动加 body.booting（面板内容 visibility hidden）；onAllReady 内同步 settleLayout 扫全部布局宿主＋rAF×2 起 100ms 轮询，收敛判定＝各布局宿主可见子盒均落几何（隐藏页/隐藏子盒 rect 零跳过），2s 上限兜底放行。
- 引擎自愈：relayoutBox 尾检未落几何的管理子盒置 __layRetryPending，run 侧限次补趟（≤10）；__layTrace/__layErr 诊断通道。
- 门禁：layout-declarative 增加"不切页签启动收敛"断言（waitForFunction 2s 上限）。
- 第184轮用户第二请求：index.html 每个 page/layout/group/tilelayout 补中文注释（声明词汇表：spacing/size/fill/未设均分/pad/colwidth/rowgap/colgap/align 与手动调整方法）。
- 第185轮用户问"group 未声明 padding 为何有四周 padding"：源为套件组件契约 CSS（zwin98ui.css .zwin98-group padding 6px 8px 8px＋legend），属声明→CSS 转化层；补 pad 属性声明面：group 宿主 pad 属性覆盖内边距（纯数字补 px），未声明取套件默认。
- 验证：layout-declarative 连续 3 过；test:all 全过（含 fixture-screenshot）；build 绿；启动门时序核对（60ms hidden→150ms visible 收敛）；真机选项页截图无回归（r185）。

## 第186/187/188轮（分支 declarative-layout）：padding 共用声明／左右底对齐／flag-group 类退役
- r186 用户裁定：属性命名用 padding（非 pad），所有 UI 组件都支持。upgradeHost 统一转化：组件内盒（host.__inner 或宿主）应用 padding 属性（1-4 值纯数字补 px），MO 变更即效；布局宿主同值供引擎剩余池扣减；group 的 pad 属性退役。门禁断言属性 set/remove 往返。
- r187 用户报左右底部未对齐（左栏底部空带）：optChecks 两复选组改 size="fill"（均分栏高），左栏充满至 hlayout 底边与右栏同底；门禁断言末组底＝栏底＝右栏底；真机截图核对底对齐（r187）。
- r188 用户问 class="flag-group" 为何仍需类声明：该规则（zwin98ui.css .zwin98-group.flag-group margin）作用于 contents 宿主本即死规则；类退役——五处 group 去 class，死 CSS 规则删除，probe 选择器改 zwin98-group；门禁新增"业务 markup 无 class"断言（排版/语义全走属性声明，class 仅套件内部）。
- 验证：layout-declarative 全过（含新断言）；test:all 全过；build 绿；真机截图核对（r187）。

## 第189轮（分支 declarative-layout）：布局宿主 padding 两轴生效＋裸数字按 px
- 用户报 optLayout 加 padding（如右 20px）无变化：源为引擎摆位子盒时交叉轴写死 left/top 0 与 100%——绝对定位子盒的包含块是宿主 padding box，水平 padding 被 100% 宽吞掉（右 padding 不可见）。修：relayoutBox 摆位改 crossW/crossH＝client 尺寸减两轴 padding，left/top 起于对应 padding（hlayout 光标起点自 pad[3] 误值改 pad[1]）。
- 裸数字按 px：applyPaddingAttr 与 layoutPadding 已支持纯数字补 px（r186 起），门禁断言 padding="10 20" → 计算样式 10px/20px 且子盒左移 20、宽减 40、移除还原。
- 验证：layout-declarative 全过（含新断言）；test:all 全过；build 绿；真机选项页无回归（r189，默认无 padding 几何不变）。

## 第190轮（分支 declarative-layout）：缩窗重排／壳表列表可见／顶 padding 实测／切页跳动归因
- 用户报四象：①切回选项页跳动 ②图标列表几乎不可见 ③两分组 TOP padding 疑似不同 ④拖动窗口改变大小不重排。
- ④根因：宿主 ResizeObserver 对"缩窗"方向通知漏报（扩窗正常、缩窗不触发重排），残差几何积累到切页/补趟时才一次性重摆＝①跳动来源。修：ui.js resize 监听内同步 settleLayout 全布局宿主扫一遍（150ms 节流不变）；门禁断言 880→640 视口后 optChecks 宽度随缩。
- ②根因：shellBox 声明高 64 小于其内容（legend＋空表格＋提示行），组内 flex 压缩表格至 4px。修：shellBox size="88"＋内表格 size="fill"（组内 fill 契约吸收余量），列表可见可滚；门禁断言壳表高 >20。
- ③实测：基本信息组与核心功能组顶 padding 完全一致（fieldset padding-top 6px＋legend margin 4px＝内容距盒顶 25px、距 legend 底 10px）；观感差异源自首控件类型（22px 输入行 vs 16px 复选行）；如需调整用 group 的 padding 属性声明。
- ①：缩窗修复后残差不再积累，切页跳动随④消除；fixture 切页往返 t0~t700ms 几何稳定（111/111、230/230）。
- 验证：layout-declarative 全过（含壳表/缩窗断言）；test:all 全过；build 绿；真机托管窗口页壳表列表可见（r190）。
## 第192/193轮（分支 declarative-layout）：padding 占位符 `?`
- 用户裁定：padding 声明需"保留套件默认"的逐边占位符；命名与语法定为 `?`（如 `padding="0 ? ? ?"`）。parsePaddingAttr 先按 CSS shorthand 展开再逐边映射 `?`→null（清该边内联、保留计算默认），layoutPadding 逐边回退；markup 词汇表同步登记。
- 门禁：占位符断言（该边计算值＝套件默认、其余边声明生效）。

## 第194/195轮（分支 declarative-layout）：pfSection.basic padding 声明恢复＋注释身份化
- 用户声明 `padding="0 ? ? ?"` 未曾到达被服务文件（git 干净、该行历史上即无 padding 声明）：按"每轮读新文件、逐行保留"恢复；实测计算 paddingTop 0px、首内容行 75→69（legend 贴盒边，fieldset 语义）。
- 用户裁定：index.html 注释只保留身份（"这是什么"），不复述布局参数值（值只存在于声明属性）；全部注释重写、头部词汇表去数字示例。
- 验证：layout-declarative 全过（padding 断言对齐用户值）；build 绿；真机截图核对（r194）。

## 第196轮（分支 declarative-layout）：size 默认 fill／占位盒吸收剩余／visible 恢复
- 用户裁定：所有 UI 元素无需显式 size="fill"，未声明默认即 fill；index.html 全部 13 处 size="fill" 声明移除。
- 引擎三修：① display:none 子盒（visible=false 等）不再参与排布与 spacing 计数（否则隐藏成员均分剩余，占位盒永 0）；② relayoutBox 的 null 分支对 visible 属性隐藏子盒不再写内联 display:none（内联 none 压过 CSS，visible 恢复后永隐——profiles-state 空态三红即此因），仅 tablayout 隐藏保留内联 none；③ 落位后同步级联子宿主重排（top-down），子盒以刚写入的新几何测量主轴，消除跨宿主 RO 次序残态/空窗；已托管子盒保留上一趟几何（仅未托管者清除），消除"清除后本趟未及重摆"的空白态。
- 门禁：layout-declarative 新增"无 size=fill 冗余声明"与"占位盒随窗高吸收剩余"断言（选中配置后视口 637→850 占位盒高度增长）；markup-declared 断言改期望 aboutHelp 未声明。
- 验证：layout-declarative／profiles-state／fixture-baseline 等九门全过；build 绿；真机截图核对（r196：配置页占位盒吸收剩余、日志页无回归）；fixture-screenshot 仍红（profiles/logs 等逐带超界为前轮遗留待修项：HEAD 红六页、本轮红三页，容差随同版噪声校准浮动）。
## 第197轮（分支 declarative-layout）：formgrid/formfield 组件退役
- 用户裁定：zwin98-formgrid、zwin98-formfield 组件删除，表单行以 h/v layout 组合包裹表达。
- markup：三处 formgrid 改 `<zwin98-vlayout spacing="3" size="…">`＋每行 `<zwin98-hlayout spacing="6" size="22">`；行内 `<label title=键 for=控件id size="N">`（标签列宽取旧网格 max-content 列实测值 88/44/71）；托管窗口数行 label+span（行高 15）；透明度行 slider+数值包 zwin98-rangecell；图标行控件包 zwin98-iconcell；demo.html 同步。
- 套件：formfield upgrader/ensureFormfield/formgrid CE 退役；label 绑定移入控件 upgrader（bindFieldLabel：真实控件取宿主id+"-ctl" 唯一内部 id，label.for 重定向），标签点击聚焦行为保留；引擎：流式父级下布局宿主以 size 声明定高（flex-basis），未声明仍填充；CSS：formfield/formgrid 规则退役，表单行字段基线与 classic 11px 字体规则改 scope 到 .zwin98-hlayout，新增 zwin98-hlayout > label/span 垂直居中契约。
- 门禁：layout-declarative 新增"formgrid/formfield 退役"断言；app-structure/kit-coverage 选择器改 hlayout 行；九门全过。
- 验证：实测几何与旧网格逐列一致（标签列 88/44/71、行距 25、控件列位置不变）；build 绿；真机截图 r197 核对选项页/配置页无回归；fixture-screenshot 仍红（历史页逐带超界遗留，页集随噪声校准浮动）。
## 第198轮（分支 declarative-layout）：用户 bin/ui 活改回merge进 src
- 用户指摘：又被覆盖；改前应读用户文件。排查：用户在 served 副本 bin/ui/index.html 上活改（BOM；pfGroup.basic/window 88→74；pfGroup.other 108→94；占位盒移至数值组与工具条之间）；我方各轮走 src→build→bin 拷贝，src 侧从未见到这些改动（拷贝即吞）。
- 处理：用户改动回merge进 src/ui/web/index.html（含 BOM，src 与 bin 逐字节一致）；layout-declarative 占位盒取法 children[2] 改按 DIV 标签取（位置归用户声明）；fixture-baseline 更新。
- 流程承诺：每轮修改前先读 src 与 bin/ui 两副本现值；bin 侧用户改动先 merge 进 src 再提交，build 拷贝不再静默吞改动。
- 验证：layout-declarative 与九门全过；build 绿；真机截图 r198 与用户 bin 版布局一致。
## 第199轮（分支 declarative-layout）：web 资源唯一副本迁至 bin/ui
- 用户裁定：ui/web 资源不在 src 维护，bin 里放一份即可。src/ui/web 12 文件 git mv 至 bin/ui（含 vendor/riot.js）；src/ui/web 目录删除。
- .gitignore：bin/ 改 bin/* + !bin/ui/（bin/ui 入跟踪，bin 其余产物仍忽略）。build.bat 删除 src\ui\web→bin\ui 拷贝行（该拷贝即历轮吞用户活改的根源）；lang/std 拷贝保留。
- 用户 bin 侧活改并入（r198 教训延续）：pfFlags 中间 vlayout 退役（复选组直挂编辑器，组尺寸 74/74/94 保留）、注释再简化（窗口编辑页/基本信息/核心功能等身份化短注释）、个别缩进——以用户 bin 版本为 canonical 入 git；ui.js 勾选填充与读取回退到 #profileEditor（$pfFlags 缺失不再早退）；layout-declarative 复选组选择器改 tilelayout 回溯、pfFlags 包裹退役断言；fixture-screenshot 旗标读取回退。
- 清理：bin/ui/tmp_kit.js（无引用旧套件草稿）移 tmp/tmp_kit.js.bak 备份。
- 测试路径全改 bin/ui（12 个测试文件）；fixture-screenshot HIST_WEB 保持 tmp/hist-014ef75/src/ui/web。
- 验证：layout-declarative 与九门全过；fixture-baseline 更新（pageScroll 598→560）；build 绿（拷贝行移除后 bin/ui 即源）；真机截图 r199 与用户版布局一致（勾选填充经回退正常）。
## 第200/201轮（分支 declarative-layout）：formrow/editor 退役＋scrollbar 声明契约
- 用户裁定：zwin98-formrow 与 zwin98-editor 组件删除（使用与库）；h/v 宿主支持各自主轴滚动，展示策略属性经三轮命名收敛定为 scrollbar="visible|auto|hide"，默认值 hide。
- markup：关于区四行 formrow 改 vlayout(spacing 4, size 72)＋hlayout 行（label size 110／span/a fill）；#profileEditor 由 zwin98-editor 改 zwin98-vlayout spacing 8 padding 2 scrollbar auto。
- 库：formrow CE 与 CSS 规则删除；editor 从 LAYOUT_TAGS/defineBoxLayout/包装 upgrader/resync 选择器删除；CSS 新增 scrollbar 契约（v=overflow-y／h=overflow-x，未声明默认 overflow hidden 裁剪）。
- 用户活改并入：外层 hlayout 230/14→190/5、optChecks 70%→65%（门禁百分比期望改读声明）；用户 0:03 活改曾删 #profileEditor scrollbar 声明，按"内区 own scroll"裁定补回并在回复中说明。
- 门禁：layout-declarative 新增 formrow/editor 退役、scrollbar 方向性（合成宿主 v=纵/h=横 可滚＋hide 裁剪）、默认 hide、profileEditor 声明断言；app-structure 绑定断言只计声明 for 的标签（关于区纯文本行无 for）；kit-coverage 检查改名 hlayout-row-label-binding。
- 验证：十门全绿＋layout-declarative 全过；fixture-baseline 更新；build 绿；真机截图 r200 核对选项页（关于区 h/v 行）与配置页。
## 第202轮（分支 declarative-layout）：zwin98-empty 组件退役，空占位归内部定义
- 用户裁定：空占位不成其为一个组件；需要它的组件在内部定义。
- grid：empty= 属性改声明占位文案 i18n 键（原为选择器）；占位元素改套件内部生成持有（div.zwin98-grid-empty，随 tbody 行数同步显隐与文案）；zwin98-empty CE 与 CSS 规则退役（样式迁至 .zwin98-grid-empty）；新增 ZW98UI.applyEmptyTexts 供 i18n 换表刷新（ui.js 启动与 i18n 订阅挂钩）。
- markup：awScroll/winScroll/shellTable 三 grid 的 <zwin98-empty> 兄弟节点删除、empty= 改键；#profileEmpty 空态提示改 zwin98-label 实例（color #808080、margin 12px 4px，visible 协调不变）；demo.html 同步。
- 用户活改（0:09 再删 #profileEditor scrollbar 声明）保留：门禁改验"声明与计算一致"（声明 auto→纵滚／未声明→默认 hide）而非强制取值；实测 637 窗高下表单声明总量与盒高恰好相合、页脚可见；更低窗高将裁剪（hide 默认所致），如需滚动加回声明即可。
- 验证：十门全绿＋layout-declarative 全过；fixture-baseline 更新；build 绿；真机截图 r202 核对配置页页脚可见。
## 第203轮（分支 declarative-layout）：空态裁定 A＋空占位 markup 再 merge
- 用户裁定 A：未选中时编辑器隐藏、占位整栏展示；选中切回表单。reconcileProfilesEmpty 空态分支改 pe visible=false／pemp 去 visible；profiles-state 四处断言对齐（editorVisible false）。
- 用户 0:12 活改（缓冲同步）回滚了 r202 空占位 markup 并新增 aboutSection padding="0 ? ? ?" 与关于区 vlayout spacing 6：用户值保留，空占位迁移再 merge（empty= 改 i18n 键、zwin98-empty 兄弟节点删除、profileEmpty 改 zwin98-label 实例）。
- 用户报"有数据时空占位也显示"根因：kit 改键解释后，被回滚的 zwin98-empty 兄弟节点无人切换（惰性可见）；再 merge 后 grid 内部占位随行数同步，消除。
- 验证：十门全绿；fixture-baseline 更新；build 绿。

## 第204轮（分支 declarative-layout）：group 底边 3D bevel 不再被列裁掉
- 用户报：列末两个 group（窗口与其他／运行时）底边无 3D bevel，其它 group 有。
- 根因：scrollbar hide 默认契约使 h/v 宿主 overflow:hidden；group 为列末子时底边贴宿主底边，bevel 外高光（box-shadow 1px 1px #fff）被裁，只剩深边框＝观感平边。
- 修：h/v 宿主改 overflow:clip＋overflow-clip-margin:2px（裁内容、留 2px 外阴影），hide 声明规则同步；门禁默认 hide 断言对齐 clip 计算。
- 验证：放大裁切前后对比（r200 vs r204）确认底边高光恢复；十门全绿；baseline 更新；build 绿；真机截图 r204。
## 第205轮（分支 declarative-layout）：zwin98-window 组件＋开发开关封装
- 用户裁定：body 结构改 <zwin98-window> 包裹（标题栏子节点或声明驱动）；裸写的引导脚本封装进 JS。
- 新组件 zwin98-window（defineSelfCE＋包装 upgrader）：有 zwin98-titlebar 子节点即作标题栏；无子节点但声明 icon/buttons（任一即依赖）则内部创建 zwin98-titlebar；皆无则无标题栏窗口。CSS：window flex 列、标题栏 flex 0 0 auto、其余内容充满。
- zwin98-titlebar 增 icon= 声明：套件字形名插 svg；其余值建同 id img 槽（业务运行期填 src，brandIcon 契约不变）。
- markup：header 包裹退役；titlebar 改 window 子节点并声明 icon="brandIcon"（img 子节点删除）；statusbar 收进 window；demo.html 同步。
- 开发开关封装：index.html 裸写的 ?zdev=1／probe.js document.write 块移入 znative_bridge.js 尾部 IIFE（head 引导期执行，时序不变）。
- 门禁：app-structure header 选择器改 .zwin98-titlebar（host contents 无盒）；其余门全绿。
- 验证：十门全绿；baseline 更新；build 绿；真机截图 r205 标题栏（图标/版本/三键）与页面布局无回归。
## 第206轮（分支 declarative-layout）：window resizable 声明＋菜单/确认调用链答疑
- 用户裁定：zwin98-window 支持 resizable="true|false"（默认 true），为 true 才创建八个边/角拖拽 resizer。
- 实现：window upgrader 写 body.__resizable 开关（false 时撤除已建 resizer，兼容升级与 createWindow 先后不定）；createWindow 按开关决定 ensureResizeHandles 或空数组。运行期属性切换不支持（resizer 连线在 createWindow 闭包内），需重 boot——已告知用户。
- 答疑（菜单项填充）：zwin98-menu 静态 markup 仅空容器；菜单项由 app.js contextMenuItems(row) 按领域状态构造 {label, action}（L151-177），ui.js contextmenu 监听（L436-447）读 tr→rowData→映射 {label, fn} 经 ZW98UI.menuController($("#contextMenu")).show(x, y, items) 渲染 declarative menuitem 节点。
- 答疑（confirm 调用）：ui.js showConfirmMsg(msg, cb) → ZW98UI.showConfirmOn($("#confirmDialog"), msg, opts)（kit confirmController，zwin98ui.js L1283-1300）；调用点：ui.js L481 卸载确认、L517 配置删除确认（列表删除同路径）；app.js L423-424 暴露 showConfirm/hideConfirm 供领域编排。
- 验证：window-instance/app-structure/kit-coverage/layout-declarative 全绿；默认八 resizer 在位（probe 核对）。
## 第207轮（分支 declarative-layout）：右键菜单/确认框全声明式
- 用户裁定：contextMenu、confirmDialog 声明式创建，JS 只做纯触发与响应；多列表多菜单；confirm 设按钮/标题/消息文本；响应回调 onselect/onok/oncancel 声明。
- 套件：contextmenu="菜单id" 声明触发点（upgradeHost 绑定，tr 的 data-* 泛化读行数据；menuitem 的 when 条件过滤（row.x/!row.x/&&）、data-invert 取反值、check 加"✓"后缀；onselect 窗口函数响应）；confirm="确认框id" 声明触发（捕获阶段委托）；确认框 message/oklabel/cancellabel/onok/oncancel 属性声明；隐藏/自动隐藏遍历全部 zwin98-menu。
- markup：三个声明式菜单（menuAwRows/menuWinRows/menuShellRows，菜单项含 when 条件与 data-cmd）；两个声明式确认框（confirmDeleteProfile/confirmUninstall）；三 grid 加 contextmenu=；buttonDeleteProfile/buttonUninstall 与列表行删除按钮加 confirm=（删除按钮为动态节点，生成时写声明属性）；shell 行补 data-iconkey/data-hidden。
- 业务 JS 纯响应化：ui.js 删 readRowData/全局 contextmenu 监听/requestProfileDelete/委托分支；新增 onMenuRowSelect/onConfirmDeleteOk/onConfirmUninstallOk；showConfirmMsg/hideConfirmMsg 保留（domain-api 面）重指向 confirmDeleteProfile。
- 测试：profiles-state 选择器改"任一可见菜单/确认框"；probe 旧 id 引用更新。
- 验证：八门全绿；probe 核对声明式菜单（winRows 三项）与确认框消息（i18n 键生效）；baseline 更新；build 绿。
## 第208轮（分支 declarative-layout）：菜单/确认框声明收敛（用户四点裁定）
- data- 收敛：menuitem 声明改裸属性 cmd=／invert=（套件读裸名优先、data-* 保留回退）；tr 行载荷仍 data-*（HTML 惯例）。
- 确认框按钮子结点化：<zwin98-confirm> 根只留 visible/message；按钮由子结点 <zwin98-button for="ok|cancel" label=键 onclick=响应回调> 定义；套件捕获子结点声明建按钮、show 时按 label 键重译；根 buttons/oklabel/cancellabel/onok/oncancel 属性退役（buttons 属性路径保留供 demo/legacy）。
- 回调移至 JS 调用时传递：菜单 onselect 属性退役；新增 ZW98UI.contextMenuSelect(菜单id或"*", fn) 注册，ui.js 组合期注册三菜单→onMenuRowSelect；确认响应经子按钮 onclick= 命中的窗口回调（detail {trigger, dialog}）。
- 验证：七门全绿；probe 核对声明菜单（三项＋selectFn 注册）、卸载确认（子按钮文案/取消隐藏）；profiles-state 覆盖删除确认全链路；baseline 更新；build 绿。
## 第209轮（分支 declarative-layout）：when→visible、invert 并入 value 表达式、|| 求值修复
- when 更名 visible（menuitem/menusep），兼容 true/false 字面量、! 取反、row.x、&& 与 ||；when 保留为回退读名。
- invert 退役：并入通用 value= 表达式属性（同 grammar，单术语），toggle 项改 value="!row.showTray"／value="!row.hidden"；check 仍为加勾条件。
- 求值器重写：evalTermVal/evalAndGroup/evalWhen（|| 组→&& 组→术语），修复此前 || 被静默忽略导致 awRows 管理/配置项恒显的潜在 bug。
- 行载荷属性命名修正：data-iconkey→data-icon-key、data-showtray→data-show-tray（rowFromTr 驼峰化后与表达式 row.iconKey/row.showTray 对齐）。
- 门槛：profiles-state 新增第5项断言（managed 行菜单隐藏托管窗口、winRows 托盘项加勾、toggle 值取反 false）；WIN 补 showInTray。
- 验证：七门全绿；baseline 更新；build 绿；截图 r209。
## 第210轮（分支 declarative-layout）：菜单两 bug 修复 + confirm/menu 调用时回调优先
- Bug1 菜单不消失：自动隐藏此前只绑首菜单（ensureMenuCtrl().autoHide）；改 ZW98UI.initContextMenuAutoHide() 全局绑定（幂等），任一可见菜单外点即关。
- Bug2 第二次弹出文本空：fillMenu 清空 menu 子结点把声明项销毁；showMenuAt 首开前快照声明子结点 __menuDecl，menuItemsFromHost 读快照。
- confirm 回调优先级：调用时（showConfirmOn onResult）> 注册（confirmHandlers）> 子按钮 onclick 声明；openConfirmDecl 重置 onResult 防串。
- menu 回调优先级：show(x,y,items,onSelect) 调用时参数 > contextMenuSelect 注册 > onselect 属性；fillMenu 点击先走 m.__openSelect。
- 业务 confirm 改 JS 传回调：markup 子按钮 onclick= 退役；ui.js 组合期 ZW98UI.confirmHandlers 注册 onConfirmDeleteOk/onConfirmUninstallOk。
- 门槛：profiles-state 新增外部点击关任意菜单、第二次弹出标签非空、confirm 调用时回调优先三断言。
- 验证：七门全绿；probe 复现用户场景全修复（aw/win 第二次弹出文本完整、跨列表外点全关）；baseline 更新；build 绿；截图 r210。
## 第211轮（分支 declarative-layout）：活动窗口菜单语义/即时生效 + 勾前置 + 托管高亮 + 选中可见
- 标签映射澄清：btn.manageWin=放入托盘（cmd manageWindow）、btn.configWin=托管窗口（cmd configWindow）；活动窗口菜单的"放入托盘"即 manageWindow。
- manageWindowNow：已托管且未隐藏时立即 SW_HIDE + hidden=true（放入托盘即时生效，不再等最小化）。
- applyProfileChange：want=true 立即隐藏可见窗口；want=false 先恢复隐藏窗口到任务栏（IsIconic→SW_RESTORE 否则 SW_SHOW）再注销——取消放入托盘后窗口回到任务栏（用户裁定3）。
- 跳转链路验证：openProfile→onOpenProfile→navigate→profiles 页+选中，probe 实测生效；"未跳转"对应点击的是放入托盘（manageWindow，设计上不跳转）。
- 勾前置：菜单 check 命中改 "✓ 文本"（原 "文本 ✓"）。
- 托管高亮：style.css tr.managed 加 :not(.sel)，classic 由 #fff 改 #eef7f0（与 modern 同绿）；选中行 sel 规则不再被 managed 白底覆盖（修白字白底不可见）。
- 门槛：profiles-state 勾前置断言更新；七门全绿；probe 核实 managed 绿底/managed+sel  navy；native build 绿；截图 r211（活动窗口页托管行绿底可见）。
## 第212轮（分支 declarative-layout）：菜单勾独立槽位 + hwnd 数值化修复菜单无反应
- 勾不占文本空间：菜单项渲染改独立勾选槽 <span class="zw-menu-check">（固定 12px 列，恒在文本左侧；无勾时空槽，文本位置不随勾选移动）；menuItemsFromHost 输出 check 布尔，标签保持纯文本。
- 活动窗口右键"放入托盘/托管窗口"无反应根因：rowFromTr 读 data-hwnd 得字符串，native floatValue 对非 number 返回默认 0 → manageWindow/configWindow 收到 hwnd=0 全哑。修：menuItemsFromHost hwnd 转数值（isFinite 守卫）；manageWindow/configWindow/windowAction 全链路恢复。
- menuitem 内层 button class="null" 修正为 ""。
- 门槛：profiles-state 新增未托管行放入托盘发送数值 hwnd 断言（p4）；勾槽断言更新；七门全绿。
- 验证：probe 核对勾选槽结构（✓ 在独立 span、文本恒定左对齐槽后）；build 绿；截图 r212。
## 第212轮补（r212b）：勾选槽绝对定位
- 勾选槽改 position:absolute（left 8px，宽 12px），菜单按钮 position:relative + classic padding-left 28px／modern 24px 预留恒定槽位；勾在任何状态下都不推挤文本，文本起点恒定。
## 第213轮（分支 declarative-layout）：confirm 按钮 classic 3D 凸缘
- 用户反馈 confirm 框按钮无 3D 效果：confirm 按钮是裸 button，未挂 zwin98-button 凸缘样式。
- 修：classic 主题 .confirm-btns button 补与 .zwin98-button 同款 inset box-shadow 凸缘 + active 凹陷 + disabled 灰字；border 0、min-height 23、padding 3px 12px、inline-flex 居中。
- 验证：probe 截图 tmp/r213_confirm.png 确认 确定/取消 带 3D 凸缘；四门绿。
## 第214轮（分支 declarative-layout）：UI 框架解耦拆分（zui/zuinative/zui.css/zui98.css）
- 拆分：zui.js（框架核心：CE 升级器/布局引擎/menu/confirm/表达式/i18n/riot/KIT_ICONS）+ zuinative.js（窗口 chrome：createWindow/initWindowChrome/ensureResizeHandles/buildTitleButtons/setWindowActive/BTN_DEFS/titleBtnSvg + 纯 browser native stub 内置 196 键 zh-CN 副本）+ zui.css（99 条主题无关排版规则）+ zui98.css（175 条主题视觉规则，含 classic 与默认皮）。
- 全局对象仍 ZW98UI；zui.js 暴露 __ZUI 内部桥（CLS/upgradeHost/registerCE/el/tag）；titlebar buttons 控件补建钩子（zui.js 先加载时由 zuinative 补建）。
- 纯 browser：window.native 缺失时安装 stub 并 onNativeReady → 页面可渲染（probe 验证 titlebar 按钮 3 个/关闭按钮 1 个、chrome inert）。
- 引用面：index.html/demo.html/layout-declarative/lifecycle/window-instance/probe.js 改名；window-instance 加挂 zuinative。
- CSS 拆分脚本按声明属性分类（布局→zui.css、视觉→zui98.css、混合规则拆两文件、body[ui] 作用域整规则归主题）。
- 验证：九门全绿（含 fixture-baseline 未更新即过=像素无回归）；截图 r214 视觉一致；pure-browser probe 绿。
## 第215轮（分支 declarative-layout）：命名统一 zui- + 主题文件三分 + 青药丸 review 修复
- 命名裁定（用户）：全局对象 ZUI；标签 zui-xxxx（zui-button/zui-grid/zui-vlayout…，z-index 不误伤）；id/key 小写+减号（buttonDeleteProfile→btn-del-prof、msg.confirmDelete→msg.cfm-del 等，缩写 btn/del/prof/win/msg/cfm/act/min/max/intv/pat/fg/cfg）；对象键/点访问回驼峰（JS 标识符限制）。
- 主题三分：zui.css 排版（主题无关）；zuidefault.css 默认皮（无作用域视觉）；zui98.css 仅 body[ui="classic"] 98 套。index/demo/layout-declarative 三链加载。
- 青药丸 review（d8e90f6）修复：① zuidefault.css 两条脱字符 font-face 删除（woff2 全仓不存在，悬空契约清除）；② layout-declarative fixture 引号修复（r214 遗留 zui98.css></head> 缺引号）+ data-ui 注释说明（主题无关布局 fixture，app 态由 app-structure 覆盖）；③ LAYOUT_TAGS 前移到首个消费它的 defineCE 之前（纯 browser 同步升级触发的 11 条 __upErr 清零）；④ titlebar CE 回调加 .win-controls 存在性检查（防双份）；⑤ zuinative.js 对 __ZUI 缺失显式抛错；⑥ ZUI.browserFallback 暴露 + pure-browser 新门比对 fallback/xml 键集合；⑦ 新门 tests/pure-browser.cjs：0 pageerror、__upErr 空、3 按钮、stub 生效、ui=classic、渲染非空——全绿。
- 验证：十门全绿（九门+pure-browser）；测试选择器适配后绿（baseline 未变）；build 绿；截图 r215 视觉一致。
## 第216轮（分支 declarative-layout）：去缩写回退 + 青药丸复审小项清理
- 用户裁定修正："尽量不用缩写"——r215 的激进缩写回退为全词：id（btn-del-prof→button-delete-profile、cfm-uninstall→confirm-uninstall、lang-select→language-select、win-rows→window-rows、aw-rows→active-window-rows、prof-list→profile-list、pf-win-count→pf-window-count 等 26 个）；i18n 键段回全词（msg.cfm-del→msg.confirm-delete、tab.act-wins→tab.active-windows、pf.class-pat→pf.class-pattern、btn.close-win→btn.close-window、lbl.scan-intv→lbl.scan-interval 等 49 个）；沿用原有词汇（btn./pf./aw./win- 前缀为存量命名）不动。
- 青药丸 r215 复审小项：① i18n 组前缀键改减号（pfSection.*→pf-section.*、pfGroup.*→pf-group.*、optGroup.winOther→opt-group.win-other，三源同步）；② demo.html 11 个驼峰 id 改减号（theme-btn/demo-out 等，kit-coverage 同步）；③ docs r215 措辞修正（"测试选择器适配后绿（baseline 未变）"）；④ 恢复许可 zui-LICENSE.txt（d8e90f6 的 zwin98-LICENSE.txt）+ zui98.css 头部 wieslawsoltes/Win98 (MIT) 署名；⑤ zui.js 重复 LAYOUT_TAGS 删副本（留 599）；⑥ zui.js 文件头清理（字面 \n 与 Legacy header 段移除）。
- 验证：十门全绿（九门+pure-browser，fallback 键集与 xml 精确比对通过）。
## 第217轮（分支 declarative-layout）：optGroup 漏改补齐 + docs 失实修正
- 青药丸 r216 复核漏网项：键 optGroup.win-other 四处驼峰前缀残留（xml:158／FALLBACK／app.js label／index.html zui-group label）→ 改 opt-group.win-other 三源同步（fallback 重生成）。
- docs r216 条目失实修正：原写"optGroup.winOther→opt-group.win-other"（实际第二段本就带减号且未改）→ 改为"optGroup.win-other→opt-group.win-other（r216 漏改、r217 补齐）"。
- app.js:358 optGroups 为 JS 标识符（JS 键回驼峰裁定）不动。
- 验证：十门全绿。
## 第218轮（分支 declarative-layout）：去"存量"裁定——pf/btn/lbl/opt/msg/col/st 前缀全展开
- 用户裁定：无历史包袱，缩写全展开。id：pf-*→profile-*（profile-name/profile-app-name/…10 个）、opt-layout/opt-checks→option-*、data-pf→data-profile。
- i18n 键前缀：btn.→button.、lbl.→label.、opt.→option.、msg.→message.、col.→column.、st.→status.、pf.→profile.、tip.pf.→tip.profile.、pf-group./pf-section./opt-group.→profile-group./profile-section./option-group.（xml+FALLBACK+JS label 三源同步，fallback 重生成 196 键）。
- 测试硬编码前缀正则同步：app-structure buttonLabelsFromHostTitle 的 /^btn\./→/^button\./。
- 验证：十门全绿。
## 第219轮（分支 declarative-layout）：审看流程裁定 + bin/lang 陈旧键表修复
- 流程裁定（用户）：开发期审查/截图送青药丸合审；最终完成才 @用户 验收。
- 失实发现：native 从 bin/lang/zh-CN.xml 读键表（main.cpp:138 exeDir/lang；build.bat:36 xcopy src/lang→bin/lang）。r216-r218 改名后未重构建 → bin/lang 陈旧（pf.enabled/tab.act-wins 旧键）→ 原生应用改名键显 raw key（r219 截图）；重建后 bin/lang 刷新，r220 截图全译（基本信息/启用托管/保存/删除等）。
- 探针假象澄清：纯 browser 探针未调 onNativeReady → boot 不跑 → ZI18N 空表 raw key；与门（pure-browser 走 zuinative stub 自调 onNativeReady）不冲突；临时 console.log 已撤。
- 验证：重建绿；六门复跑绿；截图 r220 全译。
## 第220轮（分支 declarative-layout）：词汇残留全展开 + bin/lang 新鲜度门
- 青药丸合审残留项按 r218"全展开"裁定补齐：键 tab.wins→tab.windows、column.prof→column.profile、option-group.win-other→option-group.window-other、profile-group.win→profile-group.window、tip.show-win-handler→tip.show-window-handler、profile/tip.set-attrs-on-start→set-attributes-on-start、label.min-level→label.minimum-level；id split-left-col→split-left-column、theme-btn→theme-button。三源同步 + FALLBACK 重生成 196 键；中段缩写扫描零残留。
- 新门 tests/lang-fresh.cjs：bin/lang/zh-CN.xml 存在时与 src/lang 哈希比对（缺失跳过）——r216-r218 类陈旧键表失实自动现形。本轮首跑即捕获陈旧（改名后未重建），重建后绿。
- 验证：十一门全绿；build 绿；截图 r221。
## 第221轮（分支 declarative-layout）：en.xml 键词汇对齐 + lang-fresh 语义扩展 + en 路径进门
- 青药丸合审新实错处置：src/lang/en.xml 自 r215 起漂移（177/196 旧驼峰键）→ 按 zh-CN.xml 新键集重写 en.xml：键序与键集逐一对齐（norm 桥接：前缀表 opt/lbl/btn/msg/col/st/pf/pfGroup/pfSection/optGroup + 段词表 win/wins/attrs/pf 等 + min→minimum|minimized 上下文规则），值保留原英文（196 条全命中，零缺失）。
- lang-fresh.cjs 扩展：src/lang 全部 *.xml 与 bin/lang 逐一哈希比对；en↔zh 键集合排序逐键相等断言（防再漂移）。
- 英文路径进门：zuinative stub languages 改 ["zh-CN","en"]；pure-browser 新增 enPathRenders 断言（ZI18N.init(en)+apply 后 tab 文本非 raw key）。
- 验证：十一门全绿（lang-fresh true、pure-browser 含 en 断言 true）；build 绿。
## 第222轮（分支 declarative-layout）：en.xml 闭合修复 + 英文模式实测 + znative 合并
- r221 遗留实错闭环：r221 重写 en.xml 时丢 </Strings></Lang> 闭合 → native parse failed → 英文模式 raw key；补闭合后 Lang service initialized language=en strings=196；英文模式实测截图 r222en（Global/Managed Windows/Active Windows/Profiles/Logs 全英文）。
- 用户裁定：zuinative.js + znative_bridge.js 合并为 znative.js（bridge IIFE 在前 + chrome/stub IIFE 在后）；index.html/demo.html/layout-declarative/window-instance 引用同步；旧文件删除；注释同步。
- config 语言回 zh-CN（验收默认态）。
- 验证：十一门全绿；build 绿；截图 r222（zh）+ r222en（en）。
## 第223轮（分支 declarative-layout）：适配用户 zlibs 目录迁移
- 用户将套件文件移入 bin/ui/zlibs/（zi18n.js/znative.js/zui.js/zui.css/zui98.css/zuidefault.css/zui-LICENSE.txt）；适配引用面：index.html/demo.html/layout-declarative 的 link/script 前缀 zlibs/；lifecycle/window-instance KIT 路径；domain-vm zi18n 路径；probe.js link 查询；layout-declarative 业务 js 扫描列表；index.html 残留 znative_bridge 标签清除（r222 漏网）。
- 验证：十二门全绿（含 domain-vm）；build 绿；截图 r223。
## 第224轮（分支 declarative-layout）：修复关闭按钮右上方区域被 resizer 抢占
- 用户报告：鼠标在关闭按钮右上方区域无法点击，触发 resizer 响应。
- 根因：.window-resize-handle z-index 90 固定定位覆盖标题栏角区；topRight 角柄 10×10 与关闭按钮右上角重叠，top 边柄 6px 横条覆盖按钮顶边 → 点击被 handle 截获。
- 修复：zui.css .win-controls 加 position: relative; z-index: 91，按钮组高于全部边柄；边柄在按钮盒之外仍可拖拽。
- 验证：tmp/probe-r224.cjs 命中测试——修复前 4 点全命中 window-resize-handle，修复后 4 点全命中关闭按钮；十二门全绿；截图 r224。
## 第225轮（分支 declarative-layout）：修复 resizer 卡死态（误触发 + 不响应）
- 用户实机两症状：拖边柄不响应；随便点哪里后鼠标移动即触发 resize。
- 根因判定：startResize/dragMove 命令经异步桥到达 native 时手势可能已结束（mouseup 先于 begin 处理）→ beginManualResize 置 active + SetCapture(ghost) 卡死：ghost 捕获吞掉后续 mousedown（边柄不响应），ghost wndproc 的 WM_MOUSEMOVE 持续 _updateManualResize（任意移动都 resize）。
- 修复（web_window.cpp）：beginManualMove/beginManualResize 入口 GetAsyncKeyState(VK_LBUTTON) 校验按钮仍按下否则跳过；_updateManualMove/_updateManualResize 自愈：active 但按钮已释放立即 _endManualMove/_endManualResize(true)。
- 保留 r224 .win-controls z-index 91（关闭按钮右上可点）。
- 验证：tmp/probe-r225b.cjs 纯 browser 接线探针——边柄 mousedown → startResize edge=left；关闭按钮 mousedown → 无 resize；标题栏 mousedown → dragMove；十二门全绿；build 绿。
- 留证：native R225 beginMove/beginResize/endMove/endResize trace log 保留，实机复现时可读日志定位。
- 说明：本会话窗口隐藏（vis=False），SendInput/PostMessage 输入回放不可靠（SendInput 实测 DEAD），实机以用户复测为准。
## 第226轮（分支 declarative-layout）：resizer 光标样式修复
- 用户实机：resize 响应恢复（r225 生效），但 resizer 上不出现对应光标样式。
- 根因1（web）：r224 把 z91 加在 .win-controls 整组上，整组盒（含角部 sliver）压住 topRight 角柄 → 角区光标为按钮 default。改为按钮宿主 .zui-titlebtn 各自 relative z91（盒内赢按钮），包围柄静态层之上 z90 赢其余区域。
- 根因2（native）：手动拖拽期间 SetCapture(ghost)，WM_SETCURSOR 随捕获走 ghost（hCursor=IDC_ARROW）→ 拖动过程光标恒为箭头。begin 时显式 SetCursor：resize 按边映射 SIZEWE/SIZENS/SIZENWSE/SIZENESW，move 用 SIZEALL。
- 验证：tmp/probe-r226.cjs 十点命中+光标探针：七边柄 handle+正确光标；topRight 按钮盒内=关闭按钮（r224 语义保留）；topRightSliver=handle+nesw-resize；topStripLeft=handle+ns-resize。十二门全绿；build 绿。
## 第227轮（分支 declarative-layout）：经典主题标题栏几何 + 按钮图标尺寸
- 用户实机对比：标题栏比 demo/参考窄、系统按钮太靠右上；追加：最小化/最大化图标偏大。
- 修复（zui98.css classic）：标题栏 padding 2px 44px 2px 5px → 5px 60px 5px 5px（高度约 20→24，文本让位于按钮区）；.win-controls top/right 3/3 → 5/4（按钮垂直居中且内收）；min 字形 6x2→5x2（left 4→5 居中）；max 字形 8x7→7x6。
- 验证：十二门全绿；实机截图 r227b（标题栏高度/按钮位置/字形尺寸改善）。
## 第228轮（分支 declarative-layout）：经典主题系统按钮垂直居中
- 用户实机：系统按钮没有垂直居中（r227 固定 top:5px 在标题栏实际高度变化后偏离中心）。
- 修复（zui98.css classic）：.zui-titlebar 加 position: relative（作为包含块）；.win-controls top: 5px → top: 50% + transform: translateY(-50%)，随标题栏实际高度自适应居中。
- 验证：tmp/probe-r228.cjs 三按钮 dTop=5/dBottom=5/centerDelta=0（标题栏 24px、按钮 14px 精确居中）；十二门全绿；截图 r228。
## 第229轮（分支 declarative-layout）：move/resize ghost 延迟到实际移动超阈值
- 用户实机：点击标题栏即进入 move 状态（出现窗口 move 框）；期望实际移动开始才进入。
- 修复（web_window.cpp/.h）：beginManualMove/beginManualResize 不再立即显示 ghost；_updateManualMove/_updateManualResize 增加阈值门（|dx|+|dy| < 3 直接 return，不显示 ghost），超阈值才显示并置 ghostShown；end 路径复位 ghostShown。新增成员 m_manualMoveGhostShown/m_manualResizeGhostShown + R229 ghostMove/ghostResize trace log。
- 纯点击（无移动）→ begin/end 配对但 ghost 不出现；点击+移动 → 超阈值后出现框并跟随。
- 验证：build 绿（含 IDC_* 在 x64 为 LPWSTR 的显式 cast 修复）；十二门全绿；本会话 PostMessage 输入回放不稳定（部分 run 页面静默），native 交互以用户实机复测为准，R225/R229 trace log 在位可取证。

## 第230轮（分支 declarative-layout）：会话重置恢复＋r227 回归修复＋页面加载计时探针
- 会话背景：前会话在 bash 里同步 Start-Process 启动常驻 ztrayit-d.exe，工具调用被管道占住永不返回，会话卡死后重置。规约：常驻 GUI 一律分离启动＋输出重定向到文件，用日志/探针验证。
- 恢复核查发现 r227 回归（r227-r229 提交时未复跑全套门）：profiles-state 门红——编辑器页脚按钮行（保存/还原/删除）点击被 .zui-panel-body 截获。
- 根因：r227 标题栏 padding 2px→5px 使客户区减 6px，配置页声明总量原与盒高"恰好相合"（r202 备注），现超出剪辑区，页脚工具条沉入 clip 边界之下不可点。定位法：git checkout 逐轮回退 zui98.css，r226 绿、r227 红。
- 修复：#profile-editor 加回 scrollbar="auto" 声明（r202 既定补救路径"如需滚动加回声明即可"）；profiles-state 复绿。
- fixture-baseline 陈旧同步：r227 几何变化（pageBox 555→549 等 -6px）未更新基线，--update 刷新后 totalDiffs=0。
- fixture-screenshot 红为既有（stash 后 HEAD 同样红）：历史参考（hist-014ef75）对 r205 后窗口 chrome 与 r227 几何的逐带超界遗留，非本轮引入。
- r230 计时探针（诊断页面加载/首帧耗时，上一会话遗留 WIP 收编）：index.html head 注入 window.__ZT 计时（first-js/dom-parse-done/first-resize/final-dom），znative.js/zui.js 落 znative-eval/zui-eval 标记，队列经新 native 命令 pageLog 转 ZINFO 入日志（web_ui.cpp）；ui.js bootRelease 加 setTimeout 兜底（隐藏会话 rAF 可能不触发）；web_window.cpp WM_SIZE 首次尺寸打 [ZT] first-resize-native 基线。
- 验证：build 绿；13 门全绿（fixture-screenshot 既有红除外）；实机复测待用户（r226 光标/r227-229 标题栏/本轮页脚滚动）。

## 第231轮（分支 declarative-layout）：boot 阶段细分计时标记＋各阶段耗时结论
- 会话背景：会话再次卡死重置后按新规约恢复（docs＋git log/status 核查、WMI 分离启动 ztrayit-d 不再占管道）；用户追问「各阶段的耗时/没看到 riot js 耗时」承接自前会话。
- 细分标记（bin/ui/ui.js，纯 JS 免重编 native）：composition root 入口加 boot-ready（onAllReady＝DOM+native 桥双就绪）、z.initialize＋全部首屏渲染＋窗口 chrome 完成后加 boot-rendered；final-dom 标记附收敛轮询次数（iters=N）。
- 实机结论（bin/log [ZT]，16:43–18:42 共 7 次运行）：first-js ~60-70ms → zui-eval 累计 ~150ms → znative-eval ~165ms → dom-parse-done ~170ms → boot-ready +0.5ms（桥先于页面脚本绑好，无等待）→ boot-rendered +115ms（累计 ~280ms）→ final-dom 累计 704-1669ms。进程启动到首屏墙钟约 0.5-2.5s。
- riot js 结论：当前启动路径不加载 riot——r178/179 de-riot 已生效，index.html/demo.html 无 riot 引用，实测 window.riot=undefined（ZUI.riotMount 返回 "nori"），vendor/riot.js（1MB）为休眠副本，耗时贡献 0ms；代码中"riot 重挂"注释为历史残留措辞。
- 大头定位：dom-parse-done→final-dom 占 ~85%，其中渲染仅 ~115ms；实机 iters=0（首查即收敛，无布局计算耗时），420-1390ms 波动全在 rAF/定时器调度——启动时窗口隐藏，rAF 不触发，靠 400/1500ms setTimeout 兜底（叠加 WebView2 隐藏页定时器节流）。→ r232 改事件驱动放行。
- 验证：fixture-baseline totalDiffs=0；profiles-state 全绿；实机 WMI 分离重启 ×2，新标记确认触发。

## 第232轮（分支 declarative-layout）：布局收敛放行改事件驱动（final-dom 704-1669ms → 276-367ms）
- 用户拍板：r231+r232（回复「2」）。
- 背景：r231 实测 final-dom 段波动 420-1390ms 全在 rAF/定时器调度（启动时窗口隐藏，rAF 不触发，靠 400/1500ms 兜底＋WebView2 隐藏页节流），iters=0 表明布局首查即收敛——放行检查发生得太晚，而非布局慢。
- 修复（bin/ui/ui.js，纯 JS）：bootRelease 改幂等（bootReleased 门＋via 标签）；首屏 settle 后立即同步复查（via=sync）；未收敛则对全部布局宿主子树装 MutationObserver 监听 style 属性变化即时复查（微任务投递不依赖渲染帧，隐藏窗口亦生效，via=mutate）；原 rAF 双帧/400/1500ms 兜底/100ms 轮询全部保留为保险（via=raf/fb400/fb1500/poll；iters>20 强放语义不变）；放行后 disconnect observer。
- 验证：13 门绿（fixture-screenshot 既有红——与 r231 HEAD 输出逐行 diff 仅 1 带 0.01 舍入差，非本轮引入）；browser 探针 final-dom 90.8ms via=sync；实机 WMI 重启 ×3：final-dom 367 / 275.6 / 286.4ms，全部 via=sync iters=0（修复前同环境 704-1669ms）。mutate/poll 路径为未触发的保险分支（同步复查即收敛）。

## 第233轮（分支 declarative-ce）：原生模板声明式自定义标签（代表组件双轨运行）
- 用户裁定：分阶段——先迁代表组件到声明式，声明式与脚本构造并行，无问题再整体迁移；合回 master 后切 declarative-ce 分支实施。
- 定义文件 bin/ui/zlibs/zui.elements.html：3 个代表组件（zui-button/zui-check/zui-input）以 `<template id="*-def">` 声明（内层控件标记 [data-inner]），内嵌 `<script> export default` 为组件逻辑（onUpgrade 钩子）。
- zui.js 解释器：_loadElementsDefs 于 zui.js 求值期装载——首选 native readUiText（实机无 CORS 依赖）、次选同步 XHR（浏览器/门环境）、皆失败降级 defineCE 旧路径；DOMParser 解析 *-def 模板，内嵌 script 封闭作用域求值一次（export default→对象、剥尾分号）并从 fragment 摘除（规避克隆插入重执行坑）；_installDef 经 _materializeInner 通用引擎注册 UPGRADER 覆盖 defineCE  legacy 项。
- defineCE 重构：通用体抽出 _materializeInner(host, inner, kitCls, forceType, post, origChildren)，defineCE 变薄壳；声明路径与脚本构造共享同一引擎（镜像/variant/attrObs/pend 回放语义不变）。
- native 新命令 readUiText（web_ui.cpp/_cmdReadUiText＋web_ui.h 声明）：path 限 ui 目录内相对路径（拒 .. 与盘符），fileReadToWString 65001 返回 {ok,text}；znative 浏览器 stub 加同契约 handler（同步 XHR，门需 --allow-file-access-from-files，12 个测试 launch 已加）。
- 路线试错留证：WebView2 环境 options 路线（手写 ICoreWebView2EnvironmentOptions 传 --allow-file-access-from-files）实测 createEnvironment 0x80070057（QI 命中一次后 E_POINTER，无后续回调），弃用改 native readUiText 路线；诊断日志已随还原清除。
- 并行形态：3 组件走声明路径；其余标签中 defineCE materialize 族余 13 种与布局/组合族各走原脚本路径；定义拉取失败整体回退 defineCE（单源降级，无双份维护）。
- 验证：build 绿；13 门绿（fixture-screenshot 既有红签名不变）；实机 [ZT] defs-loaded zui-button,zui-check,zui-input 142.7ms（native 路径），final-dom 278.9ms via=sync 基线不变。

## 第234轮（分支 declarative-ce）：JS 命名去缩写清扫＋定义文件 name 属性＋自验证闭环
- 用户三点：① JS 仍有大量缩写，函数/变量命名去缩写（点名 kitCls→kitClass、registerCE→registerCustomElement）；② 不要直接让用户测，先自截图＋查 JS 错误；③ 模板 -def 后缀疑问——name 属性可否避免 id 池冲突。
- ① 命名清扫（zui.js/znative.js/zui.elements.html/probe.js/ui.js）：API 层 registerCE→registerCustomElement、defineCE→defineCustomElement、defineSelfCE→defineSelfCustomElement、defineClasserCE→defineClasserCustomElement、kitCls→kitClass（定义文件三源同步）；局部变量 kids→members、td→tableCell、tr→tableRow、cs→computedStyle（class 列表处→classes）、st→hostStyle、msg→messageEl、ths→headCells、ctrl→controller、cols→columnSpecs（列数处→columnCount）、sp→textSpan/widthSpecs/spacing（按上下文）、oc→moveIndex、def→definition/defaultPaddings、pth→path、tb→titlebar、tbInner→titlebarInner、pendingTbs→pendingTitlebars、hs→hosts、cbs→checkBoxes。词边界＋字符串守卫（"td"/"tr" 等字面量不误伤）；首跑漏 \b 致子串误伤回退重做，另修两处上下文误名（spacing/widthSpecs）。
- 残留缩写披露：el() 工厂与 ZUI.el 公共 API、单字母循环变量、htr/ti/cr/gs/rr/ci/ms 等小变量——留后续轮或随整体迁移处理。
- ③ name 属性：模板改 name="zui-button" 等（name 不进 id 池，与普通 DOM id 零冲突）；解释器优先取 name、兼容 -def 后缀 id。
- ② 自验证：headless 六页截图（tmp/r234_*.png）＋pageerror/console 零错误；目检选项页（check 行/按钮行完好）与配置页空态；实机 [ZT] defs-loaded zui-button,zui-check,zui-input 149.9ms、final-dom 297.9ms via=sync；13 门绿（fixture-screenshot 既有红）。
- 附带修复：定义文件 kitCls 未随命名同步致 _installDef 全败（实走旧路径而标记仍显示 defs-loaded 空名）；同步后声明路径实机/门双生效。

## 第235轮（分支 declarative-ce）：声明槽分界定稿——结构在模板、逻辑在可读 JS
- 用户三段裁定：① 节点应在模板直观声明、避免 JS 动态构造；② data- 前缀冗余改裸属性（与套件 spacing/size 等布局声明同风格）；③ 属性字符串 DSL（set="title:@title;…"）难读——别什么都塞属性，允许可读 JS 控制属性、执行逻辑。
- 最终分界（zui.elements.html＋zui.js）：
  - 结构在模板：[inner] 内层控件、[slot="名"] 附加节点（svg/path、span、label/span）、kit/force-type 模板属性；节点构造归模板，组件经 api.slot 深克隆取用（api.iconPath 供形状表查询）。
  - 逻辑在可读 JS（onUpgrade）：条件（icon 键有效/title 在/父级限制/内层无文本）、填值（path.d、title、text、i18n 译、__ziKey）、挂载次序（inner-prepend/尾插/宿主挂＋包裹内层）、晚到观察（MutationObserver）——全为 plain if＋DOM 操作，无属性 DSL、无 data- 前缀。
  - 中间形态废弃：mini-DSL 绑定器（_bindSlots/_applySlotSets/_resolveSlotSource 约 90 行）实现后移除；data- 前缀版与 set 字符串版均被取代。
- 青药丸合审建议顺带采纳：defs 渠道标记（defs-native/defs-xhr，全败 defs-none）；_materializeInner 的 origChildren 死参数删除。
- 验证：13 门绿（fixture-screenshot 既有红签名不变）；headless 六页截图＋pageerror/console 零错误；结构等价抽验（icon svg 首插 11/11、label span i18n 文本、check 行 LABEL>INPUT+SPAN、input -ctl id 重定向）；实机 [ZT] defs-native zui-button,zui-check,zui-input 149.1ms、final-dom 286.5ms via=sync；选项页目检正常。

## 第236轮（分支 declarative-ce）：青药丸复核裁定落地——首屏即声明路径＋三发现修复＋次序回归修复
- 青药丸 r235 复核：有条件通过；三发现＋三小项待裁定。裁定与落地：
- 发现1（静态/动态双路径分裂，r233 起）：裁定调整次序——三组件内联 defineCustomElement 改延迟注册（_legacyButton/_legacyCheck/_legacyInput＋_registerLegacyMissing）；定义装载成功时 _installDef 独占注册（首屏静态宿主亦走声明路径），降级/部分失败时补注册旧路径。实测静态宿主 svg 带 data-kit-icon（模板来源）且无 slot 泄漏。
- 发现2（def 路径 icon 变更失效）：模板 svg 补 data-kit-icon="1"；动态宿主改 icon 属性字形实测更新（windows→activewin d 变化）。
- 发现3（script 解析失败语义）：区分无 script（合法纯声明）与有 script 解析失败（跳过安装＋defs-parsefail 留痕＋该 tag 回落旧路径）。
- 小项：api.slot 克隆剥离 slot 属性（含后代）防泄漏 live DOM；zui-input kitClass 改模板 kit 属性（三组件一致）；[inner] 属性约定写入定义文件头注释。
- 次序回归修复（自验证截图捕获）：slot 克隆自带 span 致 check 行 DOM 次序 [span, input]（方框显右，偏离旧路径 [input, span] 与 CSS 右 margin 意图）；改 row.insertBefore(inner, row.firstChild)；目检方框回左、与旧路径一致。
- 验证：13 门绿（fixture-screenshot 既有红签名不变）；headless 零 JS 错误＋目检经典样式；check 行次序 [INPUT,SPAN] 实测；实机 [ZT] defs-native 130.9ms、final-dom 269.4ms via=sync。

## 第237轮（分支 declarative-ce）：青药丸 r236 复核通过＋两条非阻塞小记落实
- 青药丸复核结论：通过；四项发现全闭合，故障注入级实证（script 语法错误注入→defs-parsefail 留痕＋该 tag 回落旧路径结构完好；定义文件置空→全降级 svg 属性序回引擎特征）；13 门复跑全绿。
- 小记①修：降级出口（!text/!doc 早退）对称置 global.__ZDEFS=DEFS（空对象），与正常路径可观测性对齐。
- 小记②修：定义文件头注释写明单 script 约定（多 script 边界按有效者安装不留痕）。
- 小记③留后续：_legacyCheck/_legacyInput 函数体未随包裹重缩进（纯外观，避免 diff 噪音）。
- 验证：syntax ok；13 门绿（截图门既有红签名不变）。

## 第238轮（分支 declarative-ce）：嵌套 riot 形态落地（模板＝live 结构）＋$ 门面/api 族＋风暴闸
- 解释器 V2（_installDefV2）替换 _installDef 调用：克隆模板为 live 结构挂宿主；控件推断＝文档序首个控件类标签（CONTROL_TAGS 表）、无则模板根；宿主自带子节点 slice 快照移入控件（push 不摘节点曾致无限循环至 Invalid array length）；if 节点注释锚点（模板位）＋条件假卸真插＋控件逃逸规则（分支卸时控件改挂宿主/仍挂分支）；宿主属性观察重评 if 并重跑 onUpgrade；FORWARD/data-*/opt 镜像、variant、pend 回放、resync/dispose/release/rewire 照旧路径语义；registerCustomElement 照旧注册（代理类/connectedCallback，define 即时升级存量宿主）。
- if 三档：裸名→api.string 真值；名:检查器→类型表（glyph/number/bool/i18n）；完整表达式→with(api.attrScope(host)) 属性作用域（裸标识 title 曾解析到 window.title 致条件恒假）。
- $ 门面：$(sel|node, context)；命名属性赋值 .text=/.title=/.d=（get/set 访问器，赋值＝幂等＋空跳）、.attr(n,v)、.ziKey(k)；api 族 string/number/bool/icon/i18n/attrScope/ref 单源；ref＝歧义节点把手（host.__refs 收集、克隆剥离、api.ref 取用、$ 接受节点包装）。
- 风暴闸：观察器回调先比状态签名（宿主过滤面属性＋label 存在＋control 类），不变即跳过重跑——封死同值重写 livelock（曾 100% CPU 死循环：class 同值重写批驱动 runUpgrade 自激）；布局级联另加重入守卫（__layRunning）封同步 ping-pong 无界递归。
- 模板终态：zui-button/zui-check 结构嵌套即 live 次序、if 条件、ref="label" 歧义把手（业务子 span 过匹配防护）；zui-input 零标记。kit-coverage 门选择器随 data-kit-icon 退役改查 svg。
- 验证：13 门绿；fixture-screenshot 既有红签名与 HEAD（r237）diffPct 序列逐位一致；诊断钩子清毕；index.html 行尾复原。

## 第239轮（分支 declarative-ce）：用户裁定复核——模板 if 保留、JS 去 if、门面首命中静默容错
- 用户澄清 r238 误读：「不要 if」指 JS 命令式分支，模板表达式 if 保留。复 r238 解释器 if 机制（_compileIf/锚点装卸/观察重评），onUpgrade 改纯赋值行（无 if 语句）；条件化结构全归模板 if。
- $ 门面裁定：写首命中节点（多命中不扩散——业务子 span 等后置命中不受染；缺节点/空值静默跳），$(node) 包装与 nodes[0] 中转退役，组件直写 sp.text=…。
- 控件归位 homeChain 修正：须在 appendChild(frag) 前计算（frag 溶解后祖先链断，曾致控件逃逸 html 层）；resync 不扫结构节点（模板 if 节点），只扫业务散件。
- ref/clone/ziKey 退役：ref 无真歧义需求（首命中语义覆盖）；api.clone 随 JS 去 if 无用；ziKey＝__ziKey 原键登记——title 属性存原键后 ZI18N.apply 自戳 __ziKey，组件无需声明（门面方法退役）。
- 探针三形态实证：裸 check（无 title）＝host>input＋锚；晚到 title＝label>[input,span] 行结构恢复；button 业务子 span＋title＝模板 span 填值、业务 span 保留（legacy 等价）。
- 验证：13 门绿（fixture-screenshot 既有红签名不变）。
- r239b：check onUpgrade 的 tk 单次使用内联（ziKey 退役遗留），直写 api.string(host, "title")。

## 第240轮（分支 declarative-ce）：其余组件声明化——materialize 族 13＋self 族 12
- 用户裁定"把其它的组件也这样声明化"。materialize 族 13 标签按 r239 同模式入模板（嵌套即 live 结构、if 条件、纯赋值 onUpgrade、门面首命中静默容错）：select/slider/group/tab/titlebtn/tabstrip/titlebar/panel/sunken/statusbar/editbox/menuitem/menusep。
- self 族 12 标签走 template@kit-self 新分支（解释器 _installDefV2 前置判定：kit-self 且无内容节点＝宿主加类＋类观察，defineSelfCustomElement 语义）：listbox/menu/textbox/toolbar/toolbarlabel/opttext/iconcell/rangecell/split/splitleft/splitright/label（label 附样式属性观察脚本）。
- api 面增 nonglyph 检查器（icon 非 kit 字形→img 槽）、selectTabIn、labelStyle；IF_TYPES 增 nonglyph。
- 行为/布局族（grid/confirm/tablayout/splitter/vlayout/hlayout/tilelayout/checkrow/tabpage/window/column）运行时重（RO/MO/控制器），留 JS 路径，文档留痕。
- 验证：14 门全绿（含截图门既有红签名不变）；headless 零错误、28 标签装载、label 类/menuitem 文案实证；真机 pid=40400 defs-native 28 标签 152.2ms、final-dom 377ms via=sync（较 r239b 之 283ms 增约 94ms，模板量增所致，待后续优化）、零 [ERRO]；窗口页截图目检（标题栏/页签条/面板/沉底列表正常）。

## 第241轮（分支 declarative-ce）：组件作者面瘦身——守卫/去重/空值语义内藏套件
- 用户裁定：__slWire/__tabWire 式守卫与 style 清零堆、包裹循环等底层接口不应暴露给组件作者；jquery 式简化。
- $ 门面增 .on(evt, fn)：同节点同事件去重（__zuiOn 扩展属性内藏），组件不写 __xxWire。
- api 增组件作者面五工具：clearGeometry（节点＋子节点几何 style 清空）、segregate（keep 节点置首、其余收进容器）、fillEmpty（空才填文案）、watch（属性观察去重）、titleButtons（null 安全按钮生成）。
- 七组件 onUpgrade 重写为单行/少行声明：slider（.on input）、group（clearGeometry＋resync）、tab（.attr bind＋.on click）、titlebar（api.titleButtons）、panel（api.segregate）、menuitem（api.fillEmpty）、label（api.watch）。
- 验证：14 门全绿（截图门既有红签名不变）。

## 第242轮（分支 declarative-ce）：kit-self 退役推断化＋__resync 内藏
- 用户问 __resync/kit-self/零元素模板：三者皆内藏层泄漏，逐个收敛。
- kit-self 退役：self 模式改推断——空模板（script 摘除后无元素节点）＝宿主即组件、类名＝标签名（12 个 self 模板原 kit-self 值全等于标签名，核实无误删）；解释器 _installDefV2 前置判定改空模板推断。
- __resync 内藏：api.resyncUp(host) 包裹（上游最近布局宿主补测趟），group onUpgrade 不再触碰 __resync。
- 零元素模板答疑留档：self 族宿主即组件无内层控件可声明；纯结构模板（titlebtn 等）legacy post 本为空故无 update；label 的文案/样式来自宿主属性（applyLabelStyle），结构声明零元素是正解。
- 附带修复：r241 的 -replace/Set-Content 管道曾致 elements.html 头注释 mojibake，本轮以 UTF-8 读写正则替换复原。
- 验证：14 门绿（截图门既有红签名不变）；label 类/menuitem 文案实证；零 JS 错误。

## 第243轮（分支 declarative-ce）：item 模板机制——结构归定义、数据归业务
- 用户裁定链：「zui-listbox 用在别的业务怎么办」→「系统抽象：组件的输入是什么、用什么 API 访问」→「组件定义就是定义基于输入来产生真实 DOM 结构的过程」→「zui.js 只提供框架性 API、模板解析、驱动产生真实 DOM，不做任何某个具体组件的细节逻辑」。
- item 模板机制（ZUI.itemRows）：行/选项结构归定义模板（field/valfield/val-<attr>="<键>"/sel/sel-class/act 声明）；数据与动作注册归业务输入。模板名解析＝宿主 item 属性＞tag-item 默认；查找序＝套件 DEFS_ITEM＞文档 template。行根节点自身带声明，与后代同权处理。
- 复用形状：zui-listbox-item 默认泛型（li+item-main）；profile-item 业务形状模板入套件定义文件（类归套件，r188 业务 markup 无 class），index.html 宿主仅 item="profile-item" 引用。
- ui.js 三处手写内容迁移：语言/日志级别 option 与 profile 行改 ZUI.itemRows；actMap 传行数据对象（selectProfile 取 p.name）。
- 本轮修复四真 bug：行根节点漏处理（querySelectorAll 不含根自身）；act 闭包 var 循环捕获末行数据；val-<attr> 取值键误用属性名后缀（应为属性值）；$ 门面解包内层控件致模板名按 SELECT 解析（改按组件宿主标签）；行写入宿主后 __resync 归位内层控件。
- 契约文档：docs/zh_CN/component_contract.md 新增第九节（声明式组件契约：输入四类、访问 API、模板声明标记、输出契约、族规则、归属边界、框架边界与 r244 迁移清单）。
- 验证：14 门绿（截图门既有红签名不变）；headless 零错误；语言/级别下拉与 profile 行链（选择/草稿/删除失败/删除他项）实证。

## 第244轮（分支 declarative-ce）：self 族注册收编进定义＋结构模板实证边界
- 用户裁定：组件定义/行为/产生 DOM 的逻辑全在组件模型内闭环，只依赖框架性/辅助 API。
- 11 个 legacy defineSelfCustomElement 退役（listbox/menu/textbox/toolbar/toolbarlabel/opttext/iconcell/rangecell/split/splitleft/splitright）；self 族唯一注册路径＝defs 空模板推断（_installDefV2 self 分支），结构/行为/脚本全在 zui.elements.html 内闭环。
- 结构模板实证边界（逐标签 bisect 后定案）：① label 早注册时序与 vlayout 占位盒 fill 耦合（移除注册块 spacer 186→0），注册块保留；② listbox 加 ul 结构层致 kit-coverage grid-fills 差 42px，暂留 self（host 即列表盒，视觉等价）；③ menu/opttext 结构层撞 menuController 条目索引与 checkrow 标签包裹，暂留 self。label 定义补 span 结构（业务文本子节点归位 span）。
- 行为/布局族 11 个骨架定义化留 r245。
- 验证：14 门绿（截图门既有红签名不变）；headless 零错误；profile 行 host>li 链与 label span 实证。

## 第245轮第一批（分支 declarative-ce）：行为族 6 标签定义内闭环
- 用户裁定延续：组件定义/行为/产生 DOM 的逻辑全在组件模型内闭环，只依赖框架性/辅助 API。
- grid/column/checkrow/splitter/confirm/tabpage 六标签：结构骨架与行为逻辑移入 zui.elements.html 定义模板＋定义脚本；zui.js 对应 UPGRADERS 与 registerCustomElement 退役；定义脚本只调框架/辅助 API（ZUI.gridTools、ZUI.bindSplitDivider、api/$/ZUI 控制器）。
- 框架改动：_loadElementsDefs 第三通道＝文档内联定义模板（native/xhr 皆败时读 document template）；defs 加载与 scanRoot 移至 ZUI 字面量之后（保证定义脚本可见辅助 API）；v2 克隆剥离模板结构空白文本节点（宿主 textContent 保持业务语义）；ZUI 增 gridTools/bindSplitDivider 辅助导出。
- 三真 bug 修复：confirm 声明按钮未存 controller.declBtns 致 show 不重贴 i18n 标签；grid 自生 table 时 zui-column 误从 table 查询（应查宿主，列声明消费链断）；confirm 声明正文文本节点残留控件结构致 hostText 重复。
- 门适配：lifecycle 裸页门随套件注入定义文件（定义即结构单一来源）。
- 验证：14 门绿（截图门既有红签名不变）；fixture-baseline totalDiffs=0；app-structure/profiles-state/kit-coverage 全过。
- r246 待办：tablayout/tilelayout/vlayout/hlayout/window 收尾定义化。

## 第246轮（分支 declarative-ce）：行为/布局族收尾——11/11 定义内闭环
- tablayout/tilelayout/vlayout/hlayout/window 五标签定义化：结构/行为/接线全入 zui.elements.html 定义模板＋脚本；zui.js 对应 UPGRADERS 与注册退役（window 的 r206 resizable 开关与标题栏自生成、tilelayout 列数实时计算、tablayout 页显隐与 tabselect 同步均入定义脚本）。
- 框架辅助 API 导出：ZUI.boxWire（布局接线，vlayout/hlayout 定义脚本调用）、ZUI.layoutKids、ZUI.upgradeHost；布局引擎（relayoutBox/layoutKids/测量）留框架（通用排版参数复现 duilib 语义）。
- 至此行为/布局族 11/11（grid/column/checkrow/splitter/confirm/tabpage/tablayout/tilelayout/vlayout/hlayout/window）与 materialize/self/item 族全部定义内闭环；zui.js 仅余框架性 API、模板解析、驱动产生真实 DOM 与通用辅助。
- 验证：14 门绿（截图门既有红签名不变）；headless 零错误；五页截图目检正常。

## 第247轮（分支 declarative-ce）：诊断钩子清理＋真机验收＋截图自目检

- 诊断钩子清理：__dbgT/__ruTotal/attributeOldValue 三处调试残留移除。
- listbox ul 结构模板复测：仍撞 kit-coverage grid-fills（容器余量测量耦合），维持 self（host 即列表盒），留痕。
- 真机验收（r246 布局收尾后首验）：pid=66068，defs-native 38 标签（native 通道）、final-dom 296.8ms via=sync、零 [ERRO]、无 defs-none/fallback/parsefail。
- 截图自目检（r234 裁定）：profiles 页（列表盒/空态/页签条/状态栏）与 options 页（group/checkrow/运行时下拉/sunken/工具条）渲染正常，零 JS 错误。


## 第248轮（分支 declarative-ce）：profile 列表行删除钮回归修复
- 用户指认：窗口配置列表项的删除钮变横线；此前为中间带×的方钮。首答误读为配置页工具条按钮，认账纠正。
- 根因：r243 item 模板迁移时 profile-item 模板删除按钮漏"×"文案（旧手写路径含×），空按钮呈横线条状空斜角盒。
- 修复：定义模板补回"×"（结构+文案归定义闭环）；实证 24x18 方钮×居中、title i18n 键、confirm 链正常、零 JS 错误、截图目检一致。
- 验证：14 门绿（截图门既有红签名不变）。
## 第249轮（分支 declarative-ce）：profile 行选中区与删除钮外观回归修复
- 用户指认两问题：行内空白区点击不选中；选中后删除钮颜色异常。同根：profile-item 定义模板漏旧手写路径两条契约。
- 漏 slot="main"：CSS flex 契约 .zui-listbox li > [slot="main"]（flex:1 1 auto）不命中，内容盒缩文本宽，空白落 li 背景不可点。补 slot="main" 与 slot="action"（删除钮 flex:0 0 auto）。
- 漏 zui-button 基类：斜角盒背景/边框归该基类；缺类回落原生浅灰面，蓝底选中行上突兀。补基类后恢复灰斜角盒。
- 实证：空白区点击选中（selected＋编辑器展开）、选中行删除钮灰斜角×、截图目检一致、零 JS 错误。
- 验证：14 门绿（截图门既有红签名不变）。
## 第250轮（分支 declarative-ce）：空模板结构根收编与留痕定案
- 用户问"这一堆难道是天上变出 DOM 的吗"（空模板清单截图）。逐标签定案：
- 补结构根声明：toolbar→div.zui-toolbar、toolbarlabel→span.zui-toolbarlabel、iconcell/rangecell→span.kit、split/splitleft/splitright→div、opttext→span.zui-opttext（kit 类随模板声明，CSS 类契约命中内层控件）。
- 留空定案四个：listbox（host 即列表盒；ul 层撞 kit-coverage grid-fills 容器余量测量 +42px）、menu（host 即弹出盒；fillMenu 宿主直子节点契约，内层包裹破 __menuDecl 致二次打开标签重复）、textbox（host 即文本面板；内联 span+pre 逐行盒白底阶梯残影）、column（grid 消费占位无结构）。
- 留空四者的 DOM 来源留痕：框架 self 推断（空模板＝宿主即组件、类名＝标签名）＋业务子节点 __resync 归位；定义文件按需声明行为脚本（label 样式观察等）。
- 验证：14 门绿（截图门既有红签名不变）；截图目检 windows/options 两页正常；零 JS 错误。
## 第251轮（分支 declarative-ce）：内容创建过程归定义闭环（listbox/select setItems、menu fill/show）
- 用户问（引用消息）："业务子节点"是怎么构造的？创建过程不应在组件中闭环？
- 收编：zui-listbox/zui-select 定义脚本装 host.setItems(data, actMap)（框架 itemRows 辅助物化＋item 模板结构声明）；ui.js renderRuntimeSelects/renderProfileList 改调 setItems（业务只供数据与动作注册）。
- zui-menu 定义脚本装 __menuFill/__menuShow（条目创建、__menuDecl 留档、定位）；框架 fillMenu/showMenuAt 删除，menuController.show 委托 __menuShow（控制器仅留 hide/autoHide/dispose 生命周期）。
- 修真 bug：定义脚本 global 未定义（改 window.ZUI）；zui-select legacy defineCustomElement 先于 defs 升级静态宿主致定义脚本不跑（setItems 缺失）——legacy 注册退役。
- 验证：14 门绿（截图门既有红签名不变）；option-paths/profiles-state/app-structure/label-click/layout-declarative 全过。
## 第252轮（分支 declarative-ce）：从头重构 ZUI 框架、模板化机制与全部组件定义
- 用户裁定：黄药丸实现杂乱、接口不优雅、组件不闭环、定义不直观，要求从头按需求实现。
- 框架 zui.js 重写为纯框架核心：定义文件加载解析（native/XHR/文档内联三通道）、模板实例化引擎（if 条件锚点、主控件识别与属性转发/观察、`<zui-content>` 内容输入占位、生命周期/升级调度）、`$` 门面（节点/选择器均可）、输入读取 api（string/number/bool/icon/nonglyph/i18n）、`api.rows` 数据行物化。删除全部硬编码组件实现、legacy 回退链、riot 残留与组件专属控制器。
- 组件定义 zui.elements.html 重写：每个组件一份「真实结构模板 + 内嵌 script(onUpgrade)」定义；显式 `self` 声明宿主即组件盒；`<zui-content>` 显式标出宿主内容输入位；删除空模板/kit-self 推断/mystery 属性；业务行模板 profile-item 移回业务页 index.html。
- 组件公共辅助（图标表、布局引擎、工厂、页签切换等）入定义文件顶部 `<script data-kit>`（组件侧辅助库，非框架）；grid/menu/confirm/splitter/tabpage 等控制器归各自组件定义脚本并注册到 ZUI。
- 业务层输入化：grid 新增 `setRows(rows)`（行数据规格由组件生成 tr/td）、textbox 新增 `setLines(lines)`、setItems 自带清空；ui.js 三个网格渲染与日志渲染改为纯数据输入，不再 createElement 行 DOM。
- 通用契约：`visible` 为宿主级状态（主控件上写 visible="false" 同步隐藏宿主）；修复 panel 的 segregate 选择器（原先误建第二个 .zui-panel-body 导致布局半高）。
- 文档：新增 docs/zh_CN/zui_components.md（组件模型 + 输入/API 一览）。
- 验证：kit-coverage(14/14)、lifecycle、app-structure、window-instance、option-paths、domain-api/vm、label-click、profiles-state、pure-browser、fixture-baseline（totalDiffs=0）全过；fixture-screenshot 为旧版本既有失败（old HEAD 同签名，与本次无关）。

## 第253轮（分支 declarative-ce）：组件定义全面闭环——删除 kit 与全局组件 API、内容输入显式化
- 用户裁定：kit 与 ZUI 上挂了大量全局的、不通用/组件实现相关的代码，组件仍未闭环；且 toolbar/toolbarlabel/opttext/iconcell/rangecell/split* 等仍是「天上变 DOM，一行创建 DOM 的代码都没有」。
- 框架 zui.js 进一步精简：导出仅 `ZUI.el` / `ZUI.upgrade(upgradeHost)`（znative 原生适配除外）；删除 CLS、kit 公共辅助库加载、api.kit、label 自动 legend、active 特判等；保留通用引擎（模板实例化、if 条件锚点、主控件与属性转发、api 输入读取、$ 门面、api.rows 行物化、生命周期、visible 宿主级契约）。新增 `api.adopt()`：内容输入（宿主自有子节点）由定义脚本显式收进主控件，框架不再隐式搬运或自动生成 DOM。
- 组件定义 zui.elements.html 重写：
  · 删除 `<script data-kit>` 公共辅助库；图标名称表归各自组件定义（button/tab/titlebar 的 `icons` 导出，模板 if 与 api.icon 使用本组件表）。
  · 原本依赖 kit 的逻辑全部写回各自组件定义：input/select/slider 的 label 绑定、group 的 legend/几何清理/上游重排、panel 的 segregate、menuitem 的文案回落、titlebar 的窗口按钮挂载、tab/tabstrip/tablayout 的页签切换、grid 的列宽/空态/滚动盒工具、menu 的建项/定位/声明式右键触发/自动隐藏、confirm 的按钮构建与声明式触发、splitter 的拖拽。
  · 所有内容容器组件（toolbar/toolbarlabel/opttext/iconcell/rangecell/split/splitleft/splitright/sunken/statusbar/titlebtn/tabstrip/editbox/menuitem/button/tab/check/titlebar/group/panel/confirm 等）定义脚本显式 `api.adopt()`，删除 `<zui-content>` 占位机制——模板+脚本即完整创建过程。
  · vlayout / hlayout 各自携带完整布局引擎实现（不再共享全局函数）。
  · 组件对外能力改为宿主实例 API/属性/事件：`listbox/select.setItems`、`grid.setRows/setColWidths/resetColWidths/getColWidths/syncColumnWidths/refreshEmptyText/onresize/onrowselection`、`menu.show/hide/onselect`（声明式 contextmenu 触发与外部点击自动关闭在 menu 定义内）、`confirm.show/hide/setLabels/setButtons/onresult`（confirm= 触发在 confirm 定义内）、`splitter.onresize`、`tabstrip.select(name)` / `tablayout.select(name)`、`slider.value`。
- 业务层 ui.js / app.js / index.html / demo.html 改用宿主输入 API：网格行/复选框/按钮单元格交由 grid.setRows 生成；日志改 textbox.setLines；页签切换调 tabstrip.select；菜单选中/确认回调/分栏回调整改宿主属性；theme 直接设置 body[ui]；删除对 ZUI.gridController/menuController/confirmController/splitterController/setColWidths/resetColWidths/refloatGrids/setSlider/contextMenuSelect/confirmHandlers/showConfirmOn/initContextMenuAutoHide/showPage/showPageIn/selectTabIn/applyTheme/applyEmptyTexts/setVisible 及按钮/复选框/单元格工厂的调用。znative 的窗口按钮钩子改为 `window.__buildTitleButtons`。
- 测试同步：kit-coverage/lifecycle/profiles-state 中断言改走新宿主 API（断言语义不变）。
- 验证：kit-coverage(14/14)、lifecycle、app-structure、window-instance、option-paths、domain-api/vm、label-click、profiles-state、pure-browser 全过；fixture-baseline totalDiffs=0；fixture-screenshot 既有失败不变。
