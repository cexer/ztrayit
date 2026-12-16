/* Native bridge, readiness handshake and queued callbacks. */
(function (global) {
    "use strict";

    // Both hosts use the same JSON protocol. WKE binds the function before parsing the document.
    var embedded = typeof global.wkeCallNative === "function";
    if (embedded) {
        global.native = { callNative: function (raw) { return global.wkeCallNative(raw); } };
    }
    var readyCbs = [];
    var readyCalled = false;
    var docReady = false;
    var nativeReady = embedded;
    var documentNavigationId = null; // supplied by native DCL for this document, never a JS counter
    var appReady = true;
    var deferredNativeCalls = [];

    function perfMark(name) {
        if (typeof global.__ztPerfMark === "function") global.__ztPerfMark(name);
    }

    global.onAllReady = function (cb) {
        if (readyCalled) setTimeout(cb, 0);
        else readyCbs.push(cb);
    };

    function tryReady() {
        if (!docReady || !nativeReady || readyCalled) return;
        readyCalled = true;
        perfMark("all_ready");
        for (var i = 0; i < readyCbs.length; i++) {
            try { readyCbs[i](); } catch (e) { console.error(e); }
        }
    }

    if (typeof document !== "undefined" && document.addEventListener) {
        document.addEventListener("DOMContentLoaded", function () {
            docReady = true;
            perfMark("dom_content_loaded");
            tryReady();
        });
    } else {
        docReady = true;
    }

    global.onNativeReady = function (navigationId) {
        if (nativeReady) return true;
        var formalHost = !!(global.chrome && global.chrome.webview);
        if (formalHost && (typeof navigationId !== "string" || !/^[0-9]{1,20}$/.test(navigationId) || !global.native)) return false;
        if (typeof navigationId === "string") documentNavigationId = navigationId;
        nativeReady = true;
        perfMark("native_ready");
        tryReady();
        return true;
    };

    global.callNative = function (name, args) {
        if (!global.native) {
            console.error("native object not ready");
            return {};
        }
        var resultString = global.native.callNative(JSON.stringify({ name: name, args: args || {}, navigationId: documentNavigationId }));
        try {
            var r = JSON.parse(resultString);
            return (r === null || r === undefined) ? {} : r;
        } catch (e) {
            console.error(e);
            return {};
        }
    };

    global.defineJsCall = function (name, cb) {
        global[name] = function (jsonString) {
            var arg = null;
            if (jsonString) {
                try { arg = JSON.parse(jsonString); } catch (e) { arg = jsonString; }
            }
            if (!appReady) {
                deferredNativeCalls.push({ name: name, cb: cb, arg: arg });
                perfMark("native_call_deferred");
                return;
            }
            try { cb(arg); } catch (e) { console.error(e); }
        };
    };

    global.__ztSetAppReady = function (ready) {
        appReady = !!ready;
        if (!appReady) return;
        perfMark("app_ready_flush");
        var list = deferredNativeCalls.splice(0);
        for (var i = 0; i < list.length; i++) {
            try { list[i].cb(list[i].arg); } catch (e) { console.error(e); }
        }
    };

    global.__ztNativePendingCount = function () { return deferredNativeCalls.length; };

})(typeof window !== "undefined" ? window : this);
