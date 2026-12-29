# Mesh Master - Serial Numbers – MeshCentral plugin

A [MeshCentral](https://github.com/Ylianst/MeshCentral) plugin to **search the serial numbers of your computers**: serial number (BIOS), chassis and motherboard serial numbers, manufacturer, model, asset tag and UUID.

## How it works

- **Opening:** the barcode icon at the bottom of MeshCentral's left menu (new and classic UI). The page opens inside MeshCentral and stays open after F5.
- **Look:** like MeshCentral's *My Users* page, with the theme and light/dark mode selected in MeshCentral.
- **Search:** by serial number (all kinds), computer name, manufacturer, model, asset tag and UUID. Spaces, dashes, underscores, dots, colons and slashes are ignored, and the matching part is highlighted.
- **List:** computer (with online/offline mark and OS), group, manufacturer, model, serial numbers and the date of the data. Click a header to sort.
- **Columns:** the *Columns* icon on the right of the toolbar chooses which columns are shown, *Asset tag* and *UUID* included (hidden by default). The choice is kept in the browser. Search and CSV always use all the data.
- **Filter and actions:** the *only without a serial number* filter, **Download CSV** (the rows shown, for Excel: `;`, UTF-8) and **Refresh**. Click a computer to open it in MeshCentral.
- **Data source:** the same as the device's *Details* tab, which MeshCentral saves when the agent connects. Nothing runs on the computers, and offline computers are included with their last known data.
- **Placeholder values** that manufacturers enter instead of a serial number (e.g. "To be filled by O.E.M.", "Default string", "System Serial Number", "0000000") are shown as empty.

## Permissions

The page is available to **all logged-in users**. Each user sees only the computers on which they have the **Device Details** right (or full rights).

## Installation

1. Enable plugins in `meshcentral-data/config.json`:
   ```json
   "settings": { "plugins": { "enabled": true } }
   ```
2. Restart MeshCentral, then go to **My Server → Plugins → Download plugin** and enter the URL:
   `https://raw.githubusercontent.com/po2/MeshMaster-SerialNumbers/main/config.json`
3. Enable the plugin (**Enable**) and restart the MeshCentral server, then press F5 in the browser.

Manual installation (development): copy the repository to `meshcentral-data/plugins/meshmasterserials` and add `"plugins": { "enabled": true, "list": ["meshmasterserials"] }` to `settings`.

## Architecture

```
config.json              plugin description for MeshCentral (shortName meshmasterserials)
meshmasterserials.js     plugin: page, left menu item, panel
lib/serials.js           reads the serial numbers from the MeshCentral database (sysinfo documents) and checks the rights
views/serials.html       search page
test/serials.test.js     tests (npm test)
```

The page is at `pluginadmin.ashx?pin=meshmasterserials` and the data (JSON) at `&api=serials`.

## Tests

```bash
npm test
```

Requires Node.js 18 or newer, no other packages.

## License

Apache-2.0
