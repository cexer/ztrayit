solution("ztrayit", function()
	configurations { "lib-debug", "lib-release" }
	platforms { "x64" }

	project("ztrayit", function()
		category("WindowedApp")
		directory("src")
		sourcedirs({ "src" })
		files { "3rdparty/pugixml/pugixml.cpp", "src/resource.rc" }

		includedirs {
			"src",
			"src/base",
			"src/core",
			"src/ui",
			"src/app",
			"3rdparty/pugixml",
			"3rdparty/webview2", "3rdparty/zionjs/include"
		}

		defines {
			"_CRT_SECURE_NO_WARNINGS",
			"PUGIXML_WCHAR_MODE",
			"ZTAI5_DISABLE_OPENCC",
			"NOMINMAX"
		}

		cppdialect("C++17")

		libdirs { "3rdparty/zionjs/lib" }
		links {
			"zionjs", "Comctl32",
			"Shell32",
			"Ole32",
			"Version",
			"Psapi",
			"Shlwapi",
			"Mpr",
			"Comdlg32",
			"Dwmapi",
			"Advapi32"
		}

		linkoptions {
			"/MANIFESTUAC:\"level='requireAdministrator' uiAccess='false'\"",
			"/MAP"
		}

		targetname("ztrayit")
		targetsuffix("{-d}")
	end)
end)