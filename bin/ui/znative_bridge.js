// 原生桥接（沿用 ztkhack 协议，去 jQuery 依赖）
// 页面 → 原生：window.callNative(name, args) 同步返回对象
// 原生 → 页面：window.onXxx(jsonString)，页面函数自行 JSON.parse
(function () {
    "use strict";

    var readyCbs = [];
    var readyCalled = false;
    var docReady = false;
    var nativeReady = false;

    window.onAllReady = function (cb) {
        if (readyCalled) {
            setTimeout(cb, 0);
        } else {
            readyCbs.push(cb);
        }
    };

    function tryReady() {
        if (!docReady || !nativeReady || readyCalled) return;
        readyCalled = true;
        for (var i = 0; i < readyCbs.length; i++) {
            try { readyCbs[i](); } catch (e) { console.error(e); }
        }
    }

    document.addEventListener("DOMContentLoaded", function () {
        docReady = true;
        tryReady();
    });

    window.onNativeReady = function () {
        nativeReady = true;
        tryReady();
    };

    window.callNative = function (name, args) {
        if (!window.native) {
            console.error("native object not ready");
            return {};
        }
        var packed = { name: name, args: args || {} };
        var resultString = window.native.callNative(JSON.stringify(packed));
        try {
            var r = JSON.parse(resultString);
            return (r === null || r === undefined) ? {} : r;
        } catch (e) {
            console.error(e);
            return {};
        }
    };

    window.defineJsCall = function (name, cb) {
        window[name] = function (jsonString) {
            var arg = null;
            if (jsonString) {
                try { arg = JSON.parse(jsonString); } catch (e) { arg = jsonString; }
            }
            try { cb(arg); } catch (e) { console.error(e); }
        };
    };
})();

/* r205：开发开关封装进套件引导（业务 markup 不再裸写）：?zdev=1 置位 __ZTRAYIT_DEV，
   开发态 document.write 加载 probe.js（与 _DEBUG 引导脚本一致）。 */
(function () {
    if (/[?&]zdev=1/.test(location.search)) window.__ZTRAYIT_DEV = true;
    if (window.__ZTRAYIT_DEV) document.write('<script src="probe.js"><\/script>');
})();
