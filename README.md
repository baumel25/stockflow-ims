# StockFlow — Inventory Management System

A lightweight, browser-based inventory management system for T²J² TECHNOLOGIES. Built with plain HTML, CSS, and JavaScript — no build step or server required. All data is stored in the browser's `localStorage`.

**Live site:** https://stockflow-ims.surge.sh/

**GitHub Pages mirror:** https://baumel25.github.io/stockflow-ims/

## Features

- Admin, Client, and Supplier roles
- Inventory overview with live stats and charts
- Inventory management: add, edit, delete, search, category/status filters, CSV export
- Client management with add, edit, delete, and search
- Supplier records and supply requests (Accept / Reject by admin)
- Client shop with stock-aware purchasing
- Reports: valuation by category, low-stock report, inventory valuation table, CSV export
- Database view aggregating inventory, supplier, client, and purchase records
- Settings: profile, shop name, currency, notification toggles, bright/dark theme, message the administrator
- Low-stock and pending-request notifications
- Built-in AI customer-care chat assistant for clients (product lookup, stock/price help, budget and category search, order history, delivery/returns FAQs and admin handoff)

## Run locally

Open `index.html` in any modern web browser.

## Project files

- `index.html` — application markup
- `styles.css` — styling, responsive layout, and dark mode
- `script.js` — inventory, clients, charts, and shared helpers
- `roles.js` — roles, suppliers, shop, reports, database, settings, and notifications
- `assistant.js` — built-in client-side customer-care chat assistant
