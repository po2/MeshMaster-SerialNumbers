# Changelog

## 0.4.3
- Fixed: while the search is open, the left menu of the new UI no longer also marks *My Devices* (or the page you came from), only this plugin's item.

## 0.4.2
- The page title has the same style, size and position as *My Devices*, in every theme.

## 0.4.1
- The table uses the whole height of the window, without the empty space at the bottom.

## 0.4.0
- The operating system has its own column (it can be sorted and hidden), so every computer takes a single row.

## 0.3.2
- Smaller text and tighter rows in the new UI, so more data fits on the screen.

## 0.3.1
- Computers have the same icons as in MeshCentral's device list (desktop, laptop, server...), gray when offline.

## 0.3.0
- New **Columns** icon on the right of the toolbar: choose which columns the table shows. The choice is kept in the browser. *Asset tag* and *UUID* can be shown too (hidden by default).

## 0.2.0
- The page now looks like MeshCentral's own My Users page and follows MeshCentral's look: the selected theme, light/dark mode and custom CSS, also when they are changed while the page is open. Works in the new and the classic UI.
- The toolbar stays in place while the table scrolls. Offline computers have a dimmed icon.

## 0.1.3
- Fixed: a thin line of the scrolled rows was visible above the table header.

## 0.1.2
- The whole plugin is now in English: page, menu item, messages, CSV headers and file name, and documentation.
- Dates are shown in the format of the user's browser.

## 0.1.1
- Database error: the user sees a general message, the technical details stay in the server output.
- Less load: the data is read from the database at most once every 10 seconds. Rights are still checked on every request.

## 0.1.0
- First version: search for the computers' serial numbers (BIOS, chassis, motherboard), manufacturer and model.
- Own icon (barcode) in the left menu. The page opens in the MeshCentral panel and stays open after F5.
- Search, sorting, "only without a serial number" filter, CSV and opening a computer in MeshCentral. Only computers with the "Device Details" right are shown.
