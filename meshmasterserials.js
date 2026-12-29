/**
 * Mesh Master - Serial Numbers - MeshCentral plugin
 *
 * Search for the computers' serial numbers (BIOS, motherboard, chassis), manufacturer and model, for every
 * user, from the system information MeshCentral already keeps (lib/serials.js). Nothing runs on the agents.
 *
 * Opened from its own item in MeshCentral's left menu, in the plugin panel (43).
 * It can be installed next to other plugins: its own ids and its own session keys.
 */
"use strict";

module.exports.meshmasterserials = function (parent) {
    const obj = {};
    obj.parent = parent;                 // pluginHandler
    obj.meshServer = parent.parent;      // MeshCentral server

    // Functions sent to the browser (serialized with toString(), so nothing from this file's scope)
    obj.exports = ['onWebUIStartupEnd', 'openMain', 'restore', 'goPageEnd'];

    function getSerials() {
        if (obj.serials == null) obj.serials = require('./lib/serials.js')(obj);
        return obj.serials;
    }

    obj.server_startup = function () { getSerials(); };

    // pluginadmin.ashx?pin=meshmasterserials: the page, &api=serials: the data. Open to every logged-in user,
    // each one sees only the devices with the "Device Details" right (lib/serials.js).
    obj.handleAdminReq = function (req, res, user) {
        if (user == null) { res.sendStatus(401); return; }
        getSerials().handleGet(req, res, user);
    };
    obj.handleAdminPostReq = function (req, res) { res.sendStatus(404); };

    // ------------------------------------------------------------------ browser
    // Everything below runs in the MeshCentral web UI (default.handlebars).

    // "Serial numbers" item in MeshCentral's left menu (for every user). Both web UIs have #page_leftbar:
    // the newer one (default3) a <nav> of Font Awesome links, the classic one 74px image tiles.
    obj.onWebUIStartupEnd = function () {
        var bar = document.getElementById('page_leftbar');
        if ((bar == null) || (document.getElementById('LeftMenuMeshMasterSerials') != null)) return;
        var nav = bar.querySelector('nav');
        // some space between MeshCentral's own menu and the plugin items (another plugin may already have added one)
        var sep = null;
        if (document.getElementById('LeftMenuMeshMasterSep') == null) {
            sep = document.createElement('div');
            sep.id = 'LeftMenuMeshMasterSerialsSep';
            sep.setAttribute('style', 'height:24px');
        }
        var item;
        if (nav != null) {
            item = document.createElement('a');
            item.className = 'nav-link text-center text-white';
            item.href = '#';
            item.innerHTML = '<i class="fa-solid fa-barcode me-2"></i>';
            if (sep) nav.appendChild(sep);
            nav.appendChild(item);
        } else {
            // Classic UI: no Font Awesome there, so the same icon as inline SVG on the white tile
            item = document.createElement('div');
            item.className = 'lbbutton';
            item.innerHTML = '<div class="lbtg" style="display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 512 512" width="40" height="40" fill="#1b4b9a"><path d="M24 32C10.7 32 0 42.7 0 56L0 456c0 13.3 10.7 24 24 24l16 0c13.3 0 24-10.7 24-24L64 56c0-13.3-10.7-24-24-24L24 32zm88 0c-8.8 0-16 7.2-16 16l0 416c0 8.8 7.2 16 16 16s16-7.2 16-16l0-416c0-8.8-7.2-16-16-16zm72 0c-13.3 0-24 10.7-24 24l0 400c0 13.3 10.7 24 24 24l16 0c13.3 0 24-10.7 24-24l0-400c0-13.3-10.7-24-24-24l-16 0zm96 0c-13.3 0-24 10.7-24 24l0 400c0 13.3 10.7 24 24 24l16 0c13.3 0 24-10.7 24-24l0-400c0-13.3-10.7-24-24-24l-16 0zM448 56l0 400c0 13.3 10.7 24 24 24l16 0c13.3 0 24-10.7 24-24l0-400c0-13.3-10.7-24-24-24l-16 0c-13.3 0-24 10.7-24 24zm-64-24c-8.8 0-16 7.2-16 16l0 416c0 8.8 7.2 16 16 16s16-7.2 16-16l0-416c0-8.8-7.2-16-16-16z"/></svg></div>';
            if (sep) bar.appendChild(sep);
            bar.appendChild(item);
        }
        item.id = 'LeftMenuMeshMasterSerials';
        item.title = 'Computer serial numbers';
        item.tabIndex = 0;
        item.onclick = function (e) { if (e) e.preventDefault(); pluginHandler.meshmasterserials.openMain(); return false; };
        item.onkeypress = function (e) { if (e.key == 'Enter') pluginHandler.meshmasterserials.openMain(); };
        // Another plugin opening its page while panel 43 is shown changes the panel's address
        // without a page change hook: then this item is no longer the selected one
        var frame = document.getElementById('p43iframe');
        if (frame && (typeof MutationObserver != 'undefined')) {
            new MutationObserver(function () {
                var src = frame.getAttribute('src') || '';
                if ((src != '') && !/pin=(m|%6D)eshmasterserials/i.test(src) && (typeof xxcurrentView != 'undefined') && (xxcurrentView == 43)) pluginHandler.meshmasterserials.goPageEnd(43);
            }).observe(frame, { attributes: true, attributeFilter: ['src'] });
        }
        // Page reload while the search was open: besides goPageEnd, watch for the empty plugin panel
        // for a while, in case MeshCentral shows it without reporting the page change to the plugin.
        var tries = 0;
        var timer = setInterval(function () {
            tries++;
            var view = (typeof xxcurrentView != 'undefined') ? xxcurrentView : -1;
            if (pluginHandler.meshmasterserials.restore() || (tries > 60) || ((view != -1) && (view != 43))) clearInterval(timer);
        }, 500);
    };

    // Panel 43 shown with an empty iframe (MeshCentral keeps ?viewmode=43 in the URL, so a reload shows
    // it empty): if the search was open in this browser tab, open it again the same way. True if done.
    obj.restore = function () {
        var frame = document.getElementById('p43iframe');
        if ((frame == null) || ((frame.getAttribute('src') || '') != '')) return false;
        if ((typeof xxcurrentView != 'undefined') && (xxcurrentView != 43)) return false;
        var mode = null;
        try { mode = window.sessionStorage.getItem('meshmasterserialsMode'); } catch (ex) { }
        if (mode == 'menu') { pluginHandler.meshmasterserials.openMain(); return true; }
        if ((mode == 'list') && (typeof goPlugin == 'function')) { goPlugin('meshmasterserials', 'Mesh Master - Serial Numbers'); return true; }
        return false;
    };

    // Opens the search in MeshCentral's plugin panel (43).
    // "%6D" is "m": the address the server reads is pin=meshmasterserials, but that text is not
    // in it literally, so a plugin that looks for a similar name in the panel's address does not take the panel for its own.
    obj.openMain = function () {
        var url = '/pluginadmin.ashx?pin=%6Deshmasterserials';
        var frame = document.getElementById('p43iframe');
        if ((frame == null) || (typeof go != 'function')) { window.open(url); return; }
        var shown = (typeof xxcurrentView != 'undefined') && (xxcurrentView == 43);
        window.meshmasterSerialsPanel = true;
        window.meshmasterPanel = false;      // another plugin's panel flag: its page is no longer shown
        document.getElementById('p43title').innerHTML = 'Computer serial numbers';
        frame.src = url;
        go(43);
        // go() does not report the page change when panel 43 is already shown (e.g. another plugin's page,
        // or after a reload): tell every plugin, so the one whose page was shown also sees that it is gone
        if (shown && (typeof pluginHandler.callHook == 'function')) pluginHandler.callHook('goPageEnd', 43);
        else pluginHandler.meshmasterserials.goPageEnd(43);
    };

    // After every page change: opened from the left menu, panel 43 is the search (own menu item highlighted,
    // no "My Server Plugins" title, server sub-menu or back button); otherwise MeshCentral's own.
    obj.goPageEnd = function (x) {
        var item = document.getElementById('LeftMenuMeshMasterSerials');
        var frame = document.getElementById('p43iframe');
        var bar = document.getElementById('page_leftbar');
        var src = (frame && frame.getAttribute('src')) || '';
        var mine = /pin=(m|%6D)eshmasterserials/i.test(src);
        var store = null;
        try { store = window.sessionStorage; } catch (ex) { }
        if ((x == 43) && (src == '') && store) {
            var mode = store.getItem('meshmasterserialsMode');
            if ((mode == 'menu') || (mode == 'list')) { setTimeout(function () { pluginHandler.meshmasterserials.restore(); }, 0); return; }
        }
        if ((x != 43) || !mine) window.meshmasterSerialsPanel = false;
        var ours = (x == 43) && mine && (window.meshmasterSerialsPanel === true);
        // the title and back button are shared with MeshCentral and other plugins: only touched while ours is shown
        var h1 = document.querySelector('#p43 h1');
        if (h1 && h1.firstChild && (h1.firstChild.nodeType == 3)) {
            if (window.meshmasterSerialsH1 == null) window.meshmasterSerialsH1 = h1.firstChild.nodeValue;
            if (ours) h1.firstChild.nodeValue = '';
            else if (window.meshmasterSerialsHid && (window.meshmasterPanel !== true)) h1.firstChild.nodeValue = window.meshmasterSerialsH1;
        }
        // in the newer UI the title looks like the one of My Devices, which is not a heading: without what themes give to headings
        if (h1 && bar && bar.querySelector('nav')) {
            ['fs-4', 'fw-bold'].forEach(function (c) { if (ours) h1.classList.add(c); else h1.classList.remove(c); });
            h1.style.cssText = ours ? 'margin:0;background:none;font-family:inherit;line-height:inherit;letter-spacing:inherit;text-transform:inherit;text-shadow:inherit' : '';
        }
        var back = document.getElementById('p43BackButton');
        if (back) { if (ours) back.style.display = 'none'; else if (window.meshmasterSerialsHid && (window.meshmasterPanel !== true)) back.style.display = ''; }
        var hide = function () {
            if (h1 && h1.firstChild && (h1.firstChild.nodeType == 3)) h1.firstChild.nodeValue = '';
            if (back) back.style.display = 'none';
            var sub = document.getElementById('ServerSubMenuSpan');
            if (sub) sub.style.display = 'none';
            // the newer UI marks the selected item also with "active" (Bootstrap): off the other items too
            var others = document.querySelectorAll('#page_leftbar .lbbuttonsel, #page_leftbar .lbbuttonsel2, #page_leftbar .active');
            for (var i = 0; i < others.length; i++) if (others[i] !== item) { others[i].classList.remove('lbbuttonsel'); others[i].classList.remove('lbbuttonsel2'); others[i].classList.remove('active'); }
        };
        // again after the other plugins' page-change hooks (one may put its title back on a panel that is not its own)
        if (ours) { hide(); setTimeout(function () { if (window.meshmasterSerialsHid) hide(); }, 0); }
        window.meshmasterSerialsHid = ours;
        if (store) {
            try {
                if ((x == 43) && mine) store.setItem('meshmasterserialsMode', ours ? 'menu' : 'list');
                else if ((x == 43) && (src != '')) store.removeItem('meshmasterserialsMode'); // another plugin's page
            } catch (ex) { }
        }
        if (item) {
            item.classList.remove('lbbuttonsel'); item.classList.remove('lbbuttonsel2'); item.classList.remove('active');
            if (ours) { item.classList.add('lbbuttonsel'); item.classList.add('active'); }
        }
    };

    return obj;
};
