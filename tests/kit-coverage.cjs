/* ZTrayIt kit browser coverage. Reproducible: relative paths, configurable
   browser (ZTRAYIT_CHROME), playwright resolved from project node_modules or
   ZTRAYIT_PLAYWRIGHT. try/finally always closes the browser. */
const path = require('path');
function loadPW() {
    const cands = [
        path.join(__dirname, '..', 'node_modules', 'playwright-core'),
        path.join(__dirname, '..', 'node_modules', 'playwright'),
        process.env.ZTRAYIT_PLAYWRIGHT
    ];
    for (const c of cands) { if (!c) continue; try { return require(c); } catch (e) { } }
    return require('playwright-core');
}
const CHROME = process.env.ZTRAYIT_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const DEMO = path.join(__dirname, '..', 'bin', 'ui', 'demo.html');

(async () => {
    const { chromium } = loadPW();
    const browser = await chromium.launch({ executablePath: CHROME, headless: true });
    const out = [];
    const push = (name, pass, extra) => out.push({ probe: name, pass: !!pass, extra: extra || null });
    try {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(String((e && e.message) || e)));
        // 资源加载失败（如缺失的 woff2 字形回退）不计入组件错误门槛。
        page.on('console', m => {
            if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(m.text()))
                errors.push('console:' + m.text());
        });
        await page.goto('file:///' + DEMO.replace(/\\/g, '/'));
        await page.waitForTimeout(150);

        const form = await page.evaluate(() => {
            /* r197：formfield 退役——h/v layout 组合行 + markup label[for] 绑定 */
            const mk = (id, tag) => {
                const row = document.createElement('zwin98-hlayout');
                row.innerHTML = '<label for="' + id + '">L' + id + '</label>'
                    + '<zwin98-' + tag + ' id="' + id + '"></zwin98-' + tag + '>';
                document.body.appendChild(row);
                ZW98UI.upgrade(row);
                ZW98UI.upgrade(row.querySelector('zwin98-' + tag));
                return row;
            };
            const a = mk('ta', 'input'), b = mk('tb', 'select');
            const res = [a, b].map(row => {
                const l = row.querySelector('label');
                const host = row.querySelector('zwin98-input, zwin98-select');
                const ctl = host.__inner;
                l.click();
                return { for: l.htmlFor, control: l.control ? l.control.tagName : null, focused: document.activeElement === ctl, dup: host.id === ctl.id };
            });
            a.remove(); b.remove();
            return res;
        });
        push('hlayout-row-label-binding', form[0].control === 'INPUT' && form[0].focused && !form[0].dup
            && form[1].control === 'SELECT' && form[1].focused && !form[1].dup, form);

        const nested = await page.evaluate(() => {
            const host = document.createElement('div');
            host.innerHTML = '<zwin98-tabstrip><zwin98-tab bind="a" active>A</zwin98-tab><zwin98-tab bind="b">B</zwin98-tab></zwin98-tabstrip>'
                + '<zwin98-tabpage bind="a" active>OA</zwin98-tabpage>'
                + '<zwin98-tabpage bind="b">OB<div id="innerN"><zwin98-tabstrip><zwin98-tab bind="a" active>NA</zwin98-tab><zwin98-tab bind="b">NB</zwin98-tab></zwin98-tabstrip>'
                + '<zwin98-tabpage bind="a" active>NA</zwin98-tabpage><zwin98-tabpage bind="b">NB</zwin98-tabpage></div></zwin98-tabpage>';
            document.body.appendChild(host);
            const ups = host.querySelectorAll('zwin98-tabstrip, zwin98-tab, zwin98-tabpage');
            for (let u = 0; u < ups.length; u++) ZW98UI.upgrade(ups[u]);
            ZW98UI.showPageIn(host, 'b');
            const outer = [...host.querySelectorAll(':scope > .page')].map(p => p.getAttribute('bind') + (p.hasAttribute('active') ? '+a' : '-a') + (p.classList.contains('active') ? '+c' : '-c'));
            const inner = [...host.querySelectorAll('#innerN .page')].map(p => p.getAttribute('bind') + (p.hasAttribute('active') ? '+a' : '-a'));
            host.remove();
            return { outer, inner };
        });
        push('nested-same-name-independent', nested.outer[1].indexOf('+a') >= 0 && nested.outer[0].indexOf('-a') >= 0
            && nested.inner[0].indexOf('+a') >= 0 && nested.inner[1].indexOf('-a') >= 0, nested);

        const chk = await page.evaluate(() => {
            const c = document.getElementById('chk1').__inner;
            let n = 0; c.addEventListener('change', () => n++);
            const t = document.querySelector('zwin98-checkrow .zwin98-opttext');
            const before = c.checked; t.click();
            return { toggled: c.checked !== before, changes: n };
        });
        push('checkbox-text-click-single-change', chk.toggled && chk.changes === 1, chk);

        const slider = await page.evaluate(() => {
            window.__demo.setSlider(5);
            const v1 = document.getElementById('demoOut').textContent;
            const s = document.getElementById('demoSlider').__inner;
            s.value = 3; s.dispatchEvent(new Event('input', { bubbles: true }));
            return { programmatic: v1, userInput: document.getElementById('demoOut').textContent };
        });
        push('slider-two-assignment-paths', slider.programmatic === '5' && slider.userInput === '3', slider);

        const grid = await page.evaluate(async () => {
            const tick = () => new Promise(r => setTimeout(r, 60));
            const btn = document.getElementById('toggleEmpty').__inner;
            btn.click(); await tick();
            const emptyEl = document.querySelector('zwin98-grid[empty] .zwin98-grid-empty');
            const s1 = { tableHidden: document.getElementById('demoTable').hasAttribute('visible'), emptyShown: emptyEl && !emptyEl.hasAttribute('visible') };
            btn.click(); await tick();
            const s2 = { tableShown: !document.getElementById('demoTable').hasAttribute('visible'), emptyHidden: emptyEl && emptyEl.hasAttribute('visible') };
            const r0 = document.querySelector('#demoRows tr');
            r0.click();
            return { s1, s2, rowState: { sel: r0.classList.contains('sel'), managed: r0.classList.contains('managed') } };
        });
        push('grid-auto-empty-and-row-delegation', grid.s1.tableHidden && grid.s1.emptyShown && grid.s2.tableShown && grid.s2.emptyHidden
            && grid.rowState.sel && grid.rowState.managed, grid);

        const fill = await page.evaluate(async () => {
            const tick = () => new Promise(r => setTimeout(r, 60));
            const list = document.getElementById('demoList');
            const table = document.getElementById('demoTable');
            const read = () => ({ t: Math.round(table.getBoundingClientRect().width), c: list.clientWidth });
            /* 等布局稳定：连续两次读数一致才算 settle。 */
            const settle = async () => {
                let prev = null, cur = read(), n = 0;
                while (n++ < 20) {
                    await tick();
                    cur = read();
                    if (prev !== null && Math.abs(cur.t - prev.t) <= 1) return cur;
                    prev = cur.t;
                }
                return cur;
            };
            const web = await settle();
            document.getElementById('themeBtn').click(); await tick();
            const classic = await settle();
            document.getElementById('themeBtn').click(); await tick();
            return { web, classic };
        });
        const okFill = (r) => Math.abs(r.t - r.c) <= 8;
        push('grid-fills-container-web', okFill(fill.web), fill.web);
        push('grid-fills-container-classic', okFill(fill.classic), fill.classic);

        const beforeW = await page.evaluate(() => document.getElementById('demoList').clientWidth);
        await page.setViewportSize({ width: 1400, height: 800 });
        await page.waitForTimeout(160);
        const afterW = await page.evaluate(() => ({
            c: document.getElementById('demoList').clientWidth,
            t: Math.round(document.getElementById('demoTable').getBoundingClientRect().width)
        }));
        push('grid-refills-on-container-widen', afterW.c > beforeW && Math.abs(afterW.t - afterW.c) <= 8, { beforeW, afterW });

        const geom = await page.evaluate(() => {
            const tb = document.querySelector('#demoTable');
            const th = tb.querySelector('thead th');
            const h = tb.querySelector('.th-resize');
            const tr = th.getBoundingClientRect(), hr = h.getBoundingClientRect();
            return { thPos: getComputedStyle(th).position, th: { x: tr.x, y: tr.y, w: tr.width, h: tr.height }, handle: { x: hr.x, y: hr.y, h: hr.height } };
        });
        const drag = await (async () => {
            const edge = await page.evaluate(() => {
                const th = document.querySelector('#demoTable thead th');
                const r = th.getBoundingClientRect();
                return { x: r.x + r.width, y: r.y + r.height / 2, w: r.width };
            });
            await page.mouse.move(edge.x - 3, edge.y);
            await page.mouse.down();
            await page.mouse.move(edge.x + 40, edge.y, { steps: 4 });
            await page.mouse.up();
            const post = await page.evaluate(() => ({
                widths: [...document.querySelectorAll('#demoTable thead th')].map(t => t.getBoundingClientRect().width),
                cb: window.__resizeCb || 0
            }));
            return {
                beforeW: Math.round(edge.w), afterW: Math.round(post.widths[0]),
                widened: post.widths[0] > edge.w + 10,
                minOk: post.widths.every(w => w >= 59),
                cb: post.cb
            };
        })();
        push('resizer-geometry-and-mouse-drag', geom.thPos === 'relative' && geom.handle.h <= geom.th.h + 2
            && drag.widened && drag.minOk && drag.cb === 1, { geom, drag });

        const themes = await page.evaluate(() => {
            const tb = document.querySelector('.zwin98-titlebar');
            const web = getComputedStyle(tb).backgroundImage || getComputedStyle(tb).backgroundColor;
            document.getElementById('themeBtn').click();
            const cls = document.body.getAttribute('ui');
            const classic = getComputedStyle(tb).backgroundImage || getComputedStyle(tb).backgroundColor;
            return { cls, changed: web !== classic };
        });
        push('win98-single-theme', themes.cls === 'classic' && !themes.changed, themes);

        const confirm = await page.evaluate(() => window.__demo.confirm());
        push('confirm-declarative', confirm.title === 'Declared title' && confirm.msg === 'Declared body'
            && (confirm.hostText.split('Declared body').length - 1) === 1, confirm);

        /* 声明/工厂 variant 一致性 + 属性更新（组件内部维护 modifier class）。 */
        const variant = await page.evaluate(() => new Promise(res => {
            const d = document.createElement('zwin98-button');
            d.setAttribute('variant', 'icon'); d.textContent = '×';
            document.body.appendChild(d);
            setTimeout(() => {
                const declCls = d.__inner ? d.__inner.className : null;
                d.setAttribute('variant', 'primary');
                setTimeout(() => {
                    const declCls2 = d.__inner ? d.__inner.className : null;
                    const facCls = ZW98UI.button('×', { variant: 'icon' }).className;
                    res({ declCls, declCls2, facCls });
                }, 40);
            }, 40);
        }));
        push('variant-declaration-factory-consistency',
            variant.declCls === variant.facCls && /(^| )zwin98-button--icon( |$)/.test(variant.declCls)
            && /(^| )zwin98-button--primary( |$)/.test(variant.declCls2)
            && !/zwin98-button--icon/.test(variant.declCls2), variant);

        /* 套件图标注入（插入后补写 icon，模拟 Riot 时序）：每按钮恰一个正确图标。 */
        const icons = await page.evaluate(() => new Promise(res => {
            const want = { import: "M7 2h2v5h2.5L8 10.5 4.5 7H7zM3 12h10v2H3z", export: "M8 4l3.5 3.5h-7zM7 7.5h2v4H7zM3 13h10v1.5H3z", uninstall: "M6 2h4v1.5h3.5V6h-11V3.5H6zM4.5 7.5h7L10.5 14h-5z" };
            const out = {};
            Object.keys(want).forEach(k => {
                const h = document.createElement('zwin98-button'); h.textContent = k; document.body.appendChild(h);
                h.setAttribute('icon', k);
            });
            setTimeout(() => {
                Object.keys(want).forEach((k, i) => {
                    const h = document.body.querySelectorAll('zwin98-button')[document.body.querySelectorAll('zwin98-button').length - 3 + i];
                    const svgs = h && h.__inner ? h.__inner.querySelectorAll('svg[data-kit-icon]') : [];
                    out[k] = { count: svgs.length, d: svgs[0] && svgs[0].querySelector('path') ? svgs[0].querySelector('path').getAttribute('d') : null };
                    out[k].ok = out[k].count === 1 && out[k].d === want[k];
                });
                res(out);
            }, 80);
        }));
        push('kit-icon-injection-after-insert', Object.keys(icons).every(k => icons[k].ok), icons);

        push('no-pageerror-or-console-error', errors.length === 0, { count: errors.length, sample: errors.slice(0, 4) });

        console.log(JSON.stringify(out, null, 2));
        const allPass = out.every(o => o.pass);
        out.filter(o => !o.pass).forEach(o => console.log('FAILPROBE ' + o.probe + ' ' + JSON.stringify(o.extra)));
        console.log('OUTLEN=' + out.length);
        console.log('ALL_PASS=' + allPass);
        process.exitCode = allPass ? 0 : 1;
    } finally {
        await browser.close();
    }
})().catch(e => { console.error(e); process.exitCode = 1; });