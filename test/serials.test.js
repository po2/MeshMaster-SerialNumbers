"use strict";
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');

const DETAILS = 0x00100000;
const NODES = [
    { _id: 'node//dell', name: 'PC-Accounting', icon: 2, meshid: 'mesh//office', osdesc: 'Windows 11 Pro' },
    { _id: 'node//oem', name: 'pc-warehouse', meshid: 'mesh//office', osdesc: 'Windows 10 Pro' },
    { _id: 'node//lin', name: 'server1', meshid: 'mesh//srv', osdesc: 'Ubuntu 24.04' },
    { _id: 'node//new', name: 'New', meshid: 'mesh//office', osdesc: 'Windows 11' },
    { _id: 'node//gone', name: 'Deleted group', meshid: 'mesh//deleted' }
];
const SYSINFO = [
    { _id: 'sinode//dell', time: 1764800000000, hardware: { identifiers: { bios_serial: 'TEST001', board_serial: '/TEST001/BOARD001/', chassis_serial: 'TEST001', chassis_manufacturer: 'Dell Inc.', product_name: 'OptiPlex 7090', product_uuid: '00000000-0000-0000-0000-000000000001' } } },
    { _id: 'sinode//oem', time: 1764700000000, hardware: { identifiers: { bios_serial: 'To be filled by O.E.M.', board_serial: 'MB-1234 5678', chassis_serial: 'Default string', board_vendor: 'ASUSTeK COMPUTER INC.', board_name: 'PRIME B460M-A', product_name: 'System Product Name' } } },
    { _id: 'sinode//lin', time: 1764600000000, hardware: { linux: { product_serial: 'CZJ1234ABC', sys_vendor: 'HP', product_name: 'ProLiant DL380 Gen10' }, identifiers: {} } }
];

function env(rightsFor) {
    const datapath = fs.mkdtempSync(path.join(os.tmpdir(), 'mmserials-'));
    const webserver = {
        wsagents: { 'node//dell': {} },
        meshes: { 'mesh//office': { name: 'Office' }, 'mesh//srv': { name: 'Servers' }, 'mesh//deleted': { name: 'X', deleted: true } },
        users: {},
        GetNodeRights: (user, meshid, nodeid) => rightsFor(user, meshid, nodeid)
    };
    const meshServer = { datapath, debug() { }, webserver, db: { GetAllTypeNoTypeField: (t, d, f) => f(null, t === 'node' ? NODES.map((n) => Object.assign({}, n)) : t === 'sysinfo' ? SYSINFO : []) } };
    const plugin = require('../meshmasterserials.js').meshmasterserials({ parent: meshServer });
    return plugin;
}
function fakeRes() {
    const r = { status: 200, headers: {}, body: null };
    r.set = (k, v) => { r.headers[k] = v; return r; };
    r.status = (c) => { r.code = c; return r; };
    r.sendStatus = (c) => { r.code = c; r.body = String(c); };
    r.send = (b) => { r.body = b; };
    return r;
}
const get = (plugin, query, user) => { const res = fakeRes(); plugin.handleAdminReq({ query: Object.assign({ pin: 'meshmasterserials' }, query) }, res, user); return res; };

test('rows: serials, placeholders, fallbacks', () => {
    const plugin = env(() => 0xFFFFFFFF);
    const res = get(plugin, { api: 'serials' }, { _id: 'user//admin', domain: '', siteadmin: 0xFFFFFFFF });
    const rows = JSON.parse(res.body).rows;
    assert.deepStrictEqual(rows.map((r) => r.name), ['New', 'PC-Accounting', 'pc-warehouse', 'server1'], 'deleted group left out, sorted by name');
    const dell = rows[1];
    assert.strictEqual(dell.serial, 'TEST001');
    assert.strictEqual(dell.manufacturer, 'Dell Inc.');
    assert.strictEqual(dell.model, 'OptiPlex 7090');
    assert.strictEqual(dell.online, true);
    assert.strictEqual(dell.group, 'Office');
    assert.strictEqual(dell.icon, 2);
    assert.strictEqual(rows[2].icon, 1, 'default icon');
    const oem = rows[2];
    assert.strictEqual(oem.serial, '', 'O.E.M. placeholder is not a serial');
    assert.strictEqual(oem.chassisSerial, '');
    assert.strictEqual(oem.boardSerial, 'MB-1234 5678');
    assert.strictEqual(oem.manufacturer, 'ASUSTeK COMPUTER INC.');
    assert.strictEqual(oem.model, 'PRIME B460M-A', '"System Product Name" placeholder -> board name');
    assert.strictEqual(rows[3].serial, 'CZJ1234ABC');
    assert.strictEqual(rows[3].manufacturer, 'HP');
    assert.strictEqual(rows[0].noInfo, true);
    assert.strictEqual(rows[0].online, false);
});

test('rights: every user sees only devices with the Device Details right', () => {
    const plugin = env((user, meshid) => {
        if (user._id === 'user//ana') return meshid === 'mesh//office' ? (DETAILS | 8) : 0;        // details on "Office" only
        if (user._id === 'user//ivo') return meshid === 'mesh//office' ? 8 : 0;                    // remote control without details
        return 0;
    });
    const ana = JSON.parse(get(plugin, { api: 'serials' }, { _id: 'user//ana', domain: '', siteadmin: 0 }).body).rows;
    assert.deepStrictEqual(ana.map((r) => r.id).sort(), ['node//dell', 'node//new', 'node//oem']);
    const ivo = JSON.parse(get(plugin, { api: 'serials' }, { _id: 'user//ivo', domain: '', siteadmin: 0 }).body).rows;
    assert.deepStrictEqual(ivo, []);
});

test('database: read once for many requests, rights still checked for each one', (t) => {
    let now = 1000000;
    t.mock.method(Date, 'now', () => now);
    let allowed = true, reads = 0;
    const plugin = env((user) => (allowed && user._id === 'user//ana') ? DETAILS : 0);
    const db = plugin.meshServer.db, orig = db.GetAllTypeNoTypeField, pending = [];
    db.GetAllTypeNoTypeField = (type, d, f) => { reads++; pending.push(() => orig(type, d, f)); };
    const flush = () => { while (pending.length) pending.shift()(); };
    const ana = { _id: 'user//ana', domain: '' }, ivo = { _id: 'user//ivo', domain: '' };
    const rows = (res) => JSON.parse(res.body).rows.length;

    const a = get(plugin, { api: 'serials' }, ana), b = get(plugin, { api: 'serials' }, ivo);   // at the same time
    flush();
    assert.strictEqual(reads, 2, 'one read of the devices and one of sysinfo');
    assert.deepStrictEqual([rows(a), rows(b)], [4, 0], "another user's rows are never shared");

    allowed = false;
    assert.strictEqual(rows(get(plugin, { api: 'serials' }, ana)), 0, 'rights taken away: applies to kept data too');
    assert.strictEqual(reads, 2);

    get(plugin, { api: 'serials' }, { _id: 'user/other/x', domain: 'other' }); flush();
    assert.strictEqual(reads, 4, 'another domain has its own data');

    now += 10000;
    get(plugin, { api: 'serials' }, ana); flush();
    assert.strictEqual(reads, 6, 'read again after 10 seconds');
});

test('database error: general message for the user, details only on the server, not kept', (t) => {
    const log = t.mock.method(console, 'error', () => { });
    const plugin = env(() => DETAILS);
    const db = plugin.meshServer.db, orig = db.GetAllTypeNoTypeField;
    const user = { _id: 'user//ana', domain: '' };
    for (const failing of ['node', 'sysinfo']) {
        db.GetAllTypeNoTypeField = (type, d, f) => (type === failing) ? f(new Error('connect db-host:27017')) : orig(type, d, f);
        const res = get(plugin, { api: 'serials' }, user);
        assert.strictEqual(res.code, 500);
        assert.ok(JSON.parse(res.body).error && !res.body.includes('db-host'));
    }
    assert.strictEqual(log.mock.callCount(), 2);
    assert.ok(String(log.mock.calls[0].arguments[1]).includes('db-host'));
    db.GetAllTypeNoTypeField = orig;
    assert.strictEqual(JSON.parse(get(plugin, { api: 'serials' }, user).body).rows.length, 4);
});

test('routing: the page for every logged-in user, no tabs', () => {
    const plugin = env(() => 0);
    const user = { _id: 'user//ana', domain: '', siteadmin: 0 };
    for (const u of [user, { _id: 'user//admin', domain: '', siteadmin: 0xFFFFFFFF }]) {
        const page = get(plugin, {}, u);
        assert.ok(/Computer serial numbers/.test(page.body));
        assert.ok(!page.body.includes('class="tabs"') && !page.body.includes('Speedtest'), 'no links to other pages');
        assert.ok(page.body.includes("pin=meshmasterserials"));
    }
    assert.strictEqual(get(plugin, {}, null).code, 401);
    const res = fakeRes(); plugin.handleAdminPostReq({}, res, user); assert.strictEqual(res.code, 404);
});

// Minimal DOM for the left menu code
function fakeDom(modern) {
    const els = {};
    const mk = (tag) => {
        const cls = new Set();
        const e = { tagName: tag, children: [], style: {}, innerHTML: '', classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) } };
        Object.defineProperty(e, 'className', { get: () => [...cls].join(' '), set: (v) => { cls.clear(); v.split(' ').filter(Boolean).forEach((c) => cls.add(c)); } });
        Object.defineProperty(e, 'id', { get: () => e._id, set: (v) => { e._id = v; els[v] = e; } });
        e.appendChild = (c) => { e.children.push(c); };
        e.setAttribute = (k, v) => { e['attr_' + k] = v; };
        e.getAttribute = (k) => (k === 'src') ? (e.src || null) : (e['attr_' + k] || null);
        return e;
    };
    const nav = mk('nav'), bar = mk('div'), server = mk('a'), h1 = mk('h1'), back = mk('div'), sub = mk('span'), frame = mk('iframe'), title = mk('span');
    bar.querySelector = (q) => (q === 'nav' && modern) ? nav : null;
    server.className = 'nav-link active lbbuttonsel';
    h1.firstChild = { nodeType: 3, nodeValue: 'My Server Plugins - ' };
    Object.assign(els, { page_leftbar: bar, LeftMenuMyServer: server, p43BackButton: back, ServerSubMenuSpan: sub, p43iframe: frame, p43title: title });
    const document = {
        getElementById: (id) => els[id] || null,
        createElement: mk,
        querySelector: (q) => (q === '#p43 h1') ? h1 : null,
        querySelectorAll: () => [server].filter((x) => x.classList.contains('lbbuttonsel') || x.classList.contains('lbbuttonsel2') || x.classList.contains('active'))
    };
    return { document, els, nav, bar, server, h1, back, sub, frame, title };
}

test('browser: left menu item + panel, next to another plugin', () => {
    const plugin = require('../meshmasterserials.js').meshmasterserials({ parent: { debug() { } } });
    assert.deepStrictEqual(plugin.exports, ['onWebUIStartupEnd', 'openMain', 'restore', 'goPageEnd']);
    const load = (dom, extra) => {
        const ctx = vm.createContext(Object.assign({ document: dom.document, window: {}, setInterval: () => 1, clearInterval: () => { }, setTimeout: () => { } }, extra || {}));
        ctx.window = ctx;
        let src = 'var pluginHandler = { meshmasterserials: {} };\n';
        for (const f of plugin.exports) src += 'pluginHandler.meshmasterserials.' + f + ' = ' + plugin[f].toString() + ';\n';
        vm.runInContext(src, ctx);
        return ctx;
    };

    // newer UI: Font Awesome barcode in the <nav>, added once
    const d = fakeDom(true), pages = [];
    const ctx = load(d, { go: (x) => { pages.push(x); vm.runInContext('pluginHandler.meshmasterserials.goPageEnd(' + x + ')', ctx); } });
    vm.runInContext('pluginHandler.meshmasterserials.onWebUIStartupEnd(); pluginHandler.meshmasterserials.onWebUIStartupEnd();', ctx);
    assert.strictEqual(d.nav.children.length, 2, 'separator + item');
    const item = d.nav.children[1];
    assert.strictEqual(item.id, 'LeftMenuMeshMasterSerials');
    assert.ok(item.innerHTML.includes('fa-barcode'));

    // click: the search, panel without "My Server Plugins" / back button / server sub-menu
    item.onclick();
    assert.deepStrictEqual(pages, [43]);
    assert.strictEqual(d.frame.src, '/pluginadmin.ashx?pin=%6Deshmasterserials');
    assert.ok(!d.frame.src.includes('pin=meshmaster'), 'another plugin does not take the panel for its own');
    assert.strictEqual(d.title.innerHTML, 'Computer serial numbers');
    assert.strictEqual(d.h1.firstChild.nodeValue, '');
    assert.ok(d.h1.classList.contains('fs-4') && d.h1.classList.contains('fw-bold'), 'title as in My Devices');
    assert.strictEqual(d.back.style.display, 'none');
    assert.strictEqual(d.sub.style.display, 'none');
    assert.ok(item.classList.contains('lbbuttonsel') && !d.server.classList.contains('lbbuttonsel'));
    assert.ok(item.classList.contains('active') && !d.server.classList.contains('active'), 'no other item marked "active" (newer UI)');

    // elsewhere, then MeshCentral's plugin list: its own panel again
    vm.runInContext('pluginHandler.meshmasterserials.goPageEnd(42);', ctx);
    assert.strictEqual(d.h1.firstChild.nodeValue, 'My Server Plugins - ');
    assert.ok(!d.h1.classList.contains('fs-4') && d.h1.style.cssText === '', "MeshCentral's own title look is back");
    assert.strictEqual(d.back.style.display, '');
    assert.ok(!item.classList.contains('lbbuttonsel'));

    // another plugin's page in panel 43: left alone
    d.frame.src = '/pluginadmin.ashx?pin=meshmaster';
    d.h1.firstChild.nodeValue = ''; d.back.style.display = 'none';      // as that plugin leaves them
    vm.runInContext('pluginHandler.meshmasterserials.goPageEnd(43);', ctx);
    assert.strictEqual(d.h1.firstChild.nodeValue, '', 'its title not touched');
    assert.strictEqual(d.back.style.display, 'none');
    assert.ok(!item.classList.contains('lbbuttonsel'));

    // with another plugin's item already there: no second separator
    const dm = fakeDom(true);
    const mmSep = dm.document.createElement('div'); mmSep.id = 'LeftMenuMeshMasterSep';
    vm.runInContext('pluginHandler.meshmasterserials.onWebUIStartupEnd();', load(dm));
    assert.strictEqual(dm.nav.children.length, 1);

    // page reload with ?viewmode=43: empty iframe -> reopened
    const store = {};
    const session = { getItem: (k) => (k in store) ? store[k] : null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
    const d4 = fakeDom(true), timers = [];
    const ctx4 = load(d4, { sessionStorage: session, setTimeout: (f) => timers.push(f), go: (x) => { vm.runInContext('pluginHandler.meshmasterserials.goPageEnd(' + x + ')', ctx4); } });
    vm.runInContext('pluginHandler.meshmasterserials.onWebUIStartupEnd(); pluginHandler.meshmasterserials.openMain();', ctx4);
    assert.strictEqual(store.meshmasterserialsMode, 'menu');
    assert.strictEqual(store.meshmasterMode, undefined, 'own session keys');
    timers.length = 0;
    d4.frame.src = '';
    vm.runInContext('window.meshmasterSerialsPanel = false; pluginHandler.meshmasterserials.goPageEnd(43);', ctx4);
    assert.strictEqual(timers.length, 1);
    timers.shift()();
    assert.strictEqual(d4.frame.src, '/pluginadmin.ashx?pin=%6Deshmasterserials');
    // another plugin's page forgets it
    d4.frame.src = '/pluginadmin.ashx?pin=meshmaster&page=speedtest';
    vm.runInContext('pluginHandler.meshmasterserials.goPageEnd(42); pluginHandler.meshmasterserials.goPageEnd(43);', ctx4);
    assert.strictEqual(store.meshmasterserialsMode, undefined);

    // reload without the page-change hook: the watch started at startup reopens it
    const store5 = { meshmasterserialsMode: 'menu' }, ticks = [];
    const session5 = { getItem: (k) => (k in store5) ? store5[k] : null, setItem: (k, v) => { store5[k] = String(v); }, removeItem: (k) => { delete store5[k]; } };
    const d5 = fakeDom(true);
    let stopped = false;
    const ctx5 = load(d5, { sessionStorage: session5, xxcurrentView: -1, setInterval: (f) => { ticks.push(f); return 7; }, clearInterval: (id) => { stopped = (id === 7); }, go: (x) => { vm.runInContext('xxcurrentView = ' + x, ctx5); } });
    vm.runInContext('pluginHandler.meshmasterserials.onWebUIStartupEnd();', ctx5);
    ticks[0]();
    assert.ok(!d5.frame.src && !stopped);
    vm.runInContext('xxcurrentView = 43;', ctx5);
    ticks[0]();
    assert.strictEqual(d5.frame.src, '/pluginadmin.ashx?pin=%6Deshmasterserials');
    assert.ok(stopped);

    // panel 43 already showing another plugin: every plugin is told (go() reports nothing then)
    const d7 = fakeDom(true), hooks = [];
    const ctx7 = load(d7, { xxcurrentView: 43, go: () => { } });
    vm.runInContext('window.meshmasterPanel = true; pluginHandler.callHook = function (h, x) { pluginHandler.called = h + " " + x; };', ctx7);
    vm.runInContext('pluginHandler.meshmasterserials.openMain();', ctx7);
    assert.strictEqual(vm.runInContext('pluginHandler.called', ctx7), 'goPageEnd 43');
    assert.strictEqual(vm.runInContext('window.meshmasterPanel', ctx7), false, "the other plugin's page is gone");

    // classic UI: SVG tile
    const d3 = fakeDom(false);
    vm.runInContext('pluginHandler.meshmasterserials.onWebUIStartupEnd();', load(d3));
    assert.strictEqual(d3.bar.children.length, 2);
    assert.strictEqual(d3.bar.children[1].className, 'lbbutton');
    assert.ok(d3.bar.children[1].innerHTML.includes('<svg viewBox="0 0 512 512"'));
});

test('browser: serial number search page logic', () => {
    // search + highlight in views/serials.html: matching ignores spaces/dashes
    const html = fs.readFileSync(path.join(__dirname, '..', 'views', 'serials.html'), 'utf8');
    const script = /<body>[\s\S]*<script>([\s\S]*)<\/script>/.exec(html)[1].replace(/\nload\(\);\s*$/, '\n');
    const c2 = vm.createContext({ document: { body: { className: '' }, addEventListener() { } }, window: { addEventListener() { } } });
    vm.runInContext(script, c2);
    const r = { name: 'PC-1', serial: 'MB-1234 5678', model: 'X' };
    assert.ok(vm.runInContext('matches', c2)(r, vm.runInContext('norm', c2)('12345 678')));
    assert.ok(!vm.runInContext('matches', c2)(r, 'zzz'));
    assert.strictEqual(vm.runInContext('hl', c2)('MB-1234 5678', '345'), 'MB-12<mark>34 5</mark>678');
    assert.strictEqual(vm.runInContext('hl', c2)('<b>', 'b'), '&lt;<mark>b</mark>&gt;');
    assert.strictEqual(vm.runInContext('cell', c2)('=cmd'), "'=cmd");
});

test('browser: choice of columns', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'views', 'serials.html'), 'utf8');
    const script = /<body>[\s\S]*<script>([\s\S]*)<\/script>/.exec(html)[1].replace(/\nload\(\);\s*$/, '\n');
    const store = {};
    const open = () => {
        const els = {};
        const document = { getElementById: (id) => els[id] || (els[id] = { value: '', focus() { }, setAttribute() { } }), documentElement: { hasAttribute: () => true }, body: { classList: { add() { } } }, addEventListener() { } };
        const c = vm.createContext({ document, localStorage: { getItem: (k) => (k in store) ? store[k] : null, setItem: (k, v) => { store[k] = v; } } });
        c.window = { top: null, addEventListener() { } }; c.window.top = c.window;
        vm.runInContext(script, c);
        vm.runInContext('rows = [{ id: "n", name: "PC-1", group: "G", serial: "S1", uuid: "U-1", assetTag: "A1" }]; render();', c);
        return { run: (s) => vm.runInContext(s, c), heads: () => [...els.out.innerHTML.matchAll(/<th [^>]*>([^<]*)/g)].map((m) => m[1].replace(/ [▲▼]/, '')), cells: () => els.out.innerHTML.split('<td').length - 1, els };
    };
    let p = open();
    assert.deepStrictEqual(p.heads(), ['Computer', 'OS', 'Group', 'Manufacturer', 'Model', 'Serial number', 'Chassis serial number', 'Motherboard serial number', 'Data from']);
    assert.ok(p.els.out.innerHTML.includes('class="pcicon j1 gray"'), 'offline icon');
    p.run('rows[0].online = true; rows[0].icon = 3; render();');
    assert.ok(p.els.out.innerHTML.includes('class="pcicon j3"'), 'online icon');
    p.run('rows = [{ id: "a", name: "A", os: "Ubuntu 24.04" }, { id: "b", name: "B", os: "Microsoft Windows 11 Pro" }, { id: "c", name: "C", os: "Debian" }]; sortBy("os");');
    assert.deepStrictEqual([...p.els.out.innerHTML.matchAll(/<td class="os" title="([^"]*)">([^<]*)/g)].map((m) => m[2]), ['Debian', 'Ubuntu 24.04', 'Windows 11 Pro'], 'sorted as shown');
    assert.ok(p.els.out.innerHTML.includes('title="Microsoft Windows 11 Pro"'));
    p.run('rows = rows.slice(0, 1); setColumn("uuid", true); sortBy("group"); setColumn("group", false); setColumn("name", false);');
    const want = ['Computer', 'OS', 'Manufacturer', 'Model', 'Serial number', 'Chassis serial number', 'Motherboard serial number', 'UUID', 'Data from'];
    assert.deepStrictEqual(p.heads(), want, 'the name always stays');
    assert.strictEqual(p.cells(), want.length);
    assert.strictEqual(p.run('sortKey'), 'name', 'not sorted by a hidden column');
    p = open();
    assert.deepStrictEqual(p.heads(), want, 'remembered');
    p.run('resetColumns()');
    assert.strictEqual(p.heads().length, 9);
    for (const bad of ['{broken', 'null', '5']) { store.meshmasterserialsColumns = bad; assert.strictEqual(open().heads().length, 9, bad); }
});
