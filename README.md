# InsightAI — Auto Sales Report Generator

A professional, portfolio-quality web app that transforms a CSV sales file into
a rich, interactive report — with charts, AI-written summaries, and full export.

---

## Features

- **Drag & drop CSV upload** with validation and error messages
- **Multi-currency support** — USD, RM (MYR), SGD, EUR, JPY, IDR, and 30+ more
  - Custom currency: enter any symbol (e.g. Rp) + code (e.g. IDR)
  - Smart formatting: no decimals for JPY/KRW/IDR, Intl.NumberFormat for others
- **Auto column detection** — maps Date, Product, Sales automatically; override if needed
- **3 interactive charts**: bar (sortable), doughnut, and line (filter by product)
- **KPI summary row**: Total Revenue, Top Product, Transactions, Trend
- **AI-generated executive summary** with insight chips
- **Product breakdown table**: sortable, searchable, with trend sparkbars
- **Filters**: by product and by quarter
- **Export to PDF** (multi-page, branded) and **Export to CSV** (full summary)
- **Dark mode** toggle with persistent localStorage
- **Fully responsive** — works on mobile

---

## Tech Stack

| Library | Version | Purpose |
|---|---|---|
| PapaParse | 5.4.1 | CSV parsing (streaming, robust) |
| Chart.js | 4.4.1 | Bar, line, doughnut charts |
| jsPDF | 2.5.1 | PDF generation |
| html2canvas | 1.4.1 | Capture report DOM for PDF |
| Google Fonts | — | DM Sans + DM Mono |

All libraries loaded from cdnjs.cloudflare.com — **no npm, no build step**.

---

## Getting Started

### Option A — Open directly in browser
Double-click `index.html`. Everything works locally except PDF export
(which requires a server due to CORS). Use VS Code Live Server or any
local server for full functionality.

### Option B — Local server (recommended)
```bash
# Python
python -m http.server 8080

# Node
npx serve .

# VS Code
Install "Live Server" extension → right-click index.html → Open with Live Server
```
Then open http://localhost:8080

---

## CSV Format

Your CSV must have at minimum these three columns (names are flexible — the app auto-detects):

| Column | Description | Example |
|---|---|---|
| Date | Any date format (YYYY-MM-DD, DD/MM/YYYY, "Jan 2024") | `2024-01-15` |
| Product | Product or category name | `Widget A` |
| Sales | Numeric value only — no currency symbols | `1200.50` |

A sample file `sample_data.csv` is included for testing.

---

## Currency Guide

The Sales column in your CSV should contain **plain numbers only** — no currency
symbols (no $, RM, €, etc.). You choose the currency on the Configure step.

Supported currencies include:
- 🇺🇸 USD ($) — US Dollar
- 🇲🇾 MYR (RM) — Malaysian Ringgit
- 🇸🇬 SGD (S$) — Singapore Dollar
- 🇪🇺 EUR (€) — Euro
- 🇬🇧 GBP (£) — British Pound
- 🇯🇵 JPY (¥) — Japanese Yen (auto no-decimal)
- 🇮🇩 IDR (Rp) — Indonesian Rupiah (auto no-decimal)
- 🇮🇳 INR (₹) — Indian Rupee
- 🇹🇭 THB (฿) — Thai Baht
- ...and 20+ more. Or enter any custom symbol/code.

---

## Project Structure

```
report-ai/
├── index.html          # App shell + HTML structure
├── sample_data.csv     # Sample dataset for testing
├── css/
│   └── style.css       # Complete styles (light + dark theme)
└── js/
    ├── currencies.js   # Currency registry + formatCurrency()
    ├── data.js         # CSV parsing, normalisation, analytics
    ├── charts.js       # Chart.js wrappers (bar, line, pie)
    ├── summary.js      # NLG summary + insight chip generator
    ├── export.js       # PDF + CSV export
    └── app.js          # Main controller — wires everything together
```

---

## Deployment

### Vercel (easiest)
1. Push to GitHub
2. Import repo at vercel.com
3. Deploy — done. Gets a public URL instantly.

### GitHub Pages
1. Push to GitHub
2. Settings → Pages → Source: main branch / root
3. Live at `https://yourusername.github.io/report-ai`

### Netlify
Drag the project folder to netlify.com/drop — instant deploy.

---

## Extending the App

**Add a new chart type**: Add a canvas in `index.html`, register it in `charts.js`,
toggle visibility via a checkbox in the Configure view.

**Add AI via Anthropic API**: In `summary.js`, replace `generateSummary()` with an
API call to `https://api.anthropic.com/v1/messages`. Proxy through a backend
(Next.js API route, Cloudflare Worker, etc.) to keep the API key server-side.

**Add more currencies**: Append to the `CURRENCIES` array in `currencies.js`.
The `formatCurrency()` function uses `Intl.NumberFormat` and falls back gracefully.

---

Built with ❤️ as a portfolio project. Feel free to customise and share.
