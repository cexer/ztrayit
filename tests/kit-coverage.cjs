const { chromium } = require('F:/Develop/project/tools/botmux/node_modules/playwright');
const path = 'F:/Develop/project/tools/ztrayit/src/ui/web/demo.html';
(async () => {
    const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
    const page = await browser.newPage();
    const out = [];
    const push = (name, pass, extra) => out.push({ probe: name, pass: !!pass, extra: extra || null });
    await page.goto('file:///' + path);
    await page.waitForTimeout(150);

    const form = await page.evaluate(() => {
        const f = document.querySelector('zwin98-formfield');
        const label = f.querySelector('label');
        const input = f.querySelector('input');
        if (label) label.click();
        // unique ids for two anonymous fields
        const a = document.createElement('zwin98-formfield'); a.innerHTML = '<input>';
        const b = document.createElement('zwin98-formfield'); b.innerHTML = '<input>';
        document.body.appendChild(a); document.body.appendChild(b);
        ZW98UI.upgrade(a); ZW98UI.upgrade(b);
        const ids = [a.querySelector('input').id, b.querySelector('input').id];
        a.remove(); b.remove();
        return {
            initialLabel: !!label,
            labelControl: label && label.control ? label.control.tagName : null,
            focused: document.activeElement === input,
            hostId: f.querySelector('zwin98-input').id,
            controlId: input.id,
            anonIds: ids,
            anonUnique: ids[0] && ids[1] && ids[0] !== ids[1] && ids[0].indexOf('ff0') !== 0
        };
    });
    push('formfield-label-association', form.initialLabel && form.labelControl === 'INPUT' && form.focused && form.anonUnique, form);

    const confirm = await page.evaluate(() => window.__demo.confirm());
    push('confirm-declarative', confirm.title === 'Declared title' && confirm.msg === 'Declared body'
        && (confirm.hostText.split('Declared body').length - 1) === 1, confirm);

    const tabs = await page.evaluate(() => {
        window.__demo.selectB('b2');
        const b = [...document.querySelectorAll('#tabsB .page')].map(x => ({ p: x.getAttribute('data-page'), a: x.hasAttribute('active'), c: x.classList.contains('active') }));
        const main = [...document.querySelectorAll('#page-grid, #page-form')].map(x => ({ p: x.getAttribute('data-page'), a: x.hasAttribute('active'), c: x.classList.contains('active') }));
        window.__demo.selectA('form');
        const main2 = [...document.querySelectorAll('#page-grid, #page-form')].map(x => ({ p: x.getAttribute('data-page'), a: x.hasAttribute('active'), c: x.classList.contains('active') }));
        const b2 = [...document.querySelectorAll('#tabsB .page')].map(x => ({ p: x.getAttribute('data-page'), a: x.hasAttribute('active'), c: x.classList.contains('active') }));
        return { b, main, main2, b2 };
    });
    const bOk = tabs.b[1].a && tabs.b[1].c && !tabs.b[0].a && !tabs.b[0].c;
    const mainUntouched = tabs.main[0].a && tabs.main[0].c && !tabs.main[1].a;
    const main2Ok = tabs.main2[1].a && tabs.main2[1].c && !tabs.main2[0].a;
    const bStillOk = tabs.b2[1].a && !tabs.b2[0].a;
    push('tab-instances-independent', bOk && mainUntouched && main2Ok && bStillOk, tabs);

    const chk = await page.evaluate(() => {
        const c = document.getElementById('chk1').__inner;
        let n = 0;
        c.addEventListener('change', () => n++);
        const t = document.querySelector('zwin98-checkrow .zwin98-opttext');
        const before = c.checked;
        t.click();
        return { toggled: c.checked !== before, changes: n };
    });
    push('checkbox-text-click-single-change', chk.toggled && chk.changes === 1, chk);

    const slider = await page.evaluate(() => {
        window.__demo.setSlider(5);
        const v1 = document.getElementById('demoOut').textContent;
        const s = document.getElementById('demoSlider').__inner;
        s.value = 3;
        s.dispatchEvent(new Event('input', { bubbles: true }));
        return { programmatic: v1, userInput: document.getElementById('demoOut').textContent, value: s.value };
    });
    push('slider-two-assignment-paths', slider.programmatic === '5' && slider.userInput === '3', slider);

    const grid = await page.evaluate(() => {
        const t = document.getElementById('demoTable'), e = document.getElementById('demoEmpty');
        const btn = document.getElementById('toggleEmpty');
        btn.click(); // -> empty
        const s1 = { tableVis: !t.hasAttribute('visible'), emptyVis: !e.hasAttribute('visible') };
        btn.click(); // -> rows
        const s2 = { tableVis: !t.hasAttribute('visible'), emptyVis: !e.hasAttribute('visible') };
        const r0 = document.querySelector('#demoRows tr');
        r0.click();
        const rowState = { sel: r0.classList.contains('sel'), managed: r0.classList.contains('managed') };
        const hd = t.querySelector('.th-resize');
        let cb = window.__resizeCb || 0;
        hd.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 100 }));
        document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 120 }));
        document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        return { s1, s2, rowState, resizeCb: (window.__resizeCb || 0) > cb || (window.__resizeCb || 0) >= 1 };
    });
    push('grid-empty-visible-rowstate-colresize', grid.s1.tableVis === false && grid.s1.emptyVis === true
        && grid.s2.tableVis === true && grid.s2.emptyVis === false
        && grid.rowState.sel && grid.rowState.managed && grid.resizeCb, grid);

    const themes = await page.evaluate(() => {
        const tb = document.querySelector('.zwin98-titlebar');
        const web = getComputedStyle(tb).backgroundImage || getComputedStyle(tb).backgroundColor;
        document.getElementById('themeBtn').click();
        const cls = document.body.getAttribute('data-ui');
        const classic = getComputedStyle(tb).backgroundImage || getComputedStyle(tb).backgroundColor;
        document.getElementById('themeBtn').click();
        return { cls, changed: web !== classic };
    });
    push('dual-theme-standalone', themes.cls === 'classic' && themes.changed, themes);

    console.log(JSON.stringify(out, null, 2));
    const allPass = out.every(o => o.pass);
    console.log('ALL_PASS=' + allPass);
    await browser.close();
    process.exitCode = allPass ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 1; });