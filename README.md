# SRA Terminal

A Bloomberg Terminal-inspired web application for exploring company supply chains and relationships. Keyboard-driven, dark-themed, and built entirely on free, open data sources.

![Python](https://img.shields.io/badge/python-3.8+-blue)
![License](https://img.shields.io/badge/license-MIT-green)

![SPLC — Supply Chain Analysis for AAPL](screenshots/SPLC-AAPL.jpeg)

![RELS — Relationship Map for GM](screenshots/RELS-GM.jpeg)

## Features

### SPLC — Supply Chain Analysis

View suppliers and customers for any publicly traded company.

- **Curated data** for major companies (AAPL, TSLA, MSFT, NVDA, AMZN, GOOGL, META) with categories and revenue exposure — verified as of 2026-03-10
- **Dynamic discovery** via SEC EDGAR 10-K filing analysis — works for any ticker
- Drill into any company to explore its own supply chain
- Sortable columns, keyboard navigation

### RELS — Relationship Map

Bloomberg-style dashboard with 11 panels showing a company's full ecosystem:

| Panel | Data Source | Description |
|-------|-----------|-------------|
| News | Yahoo Finance | Recent headlines |
| Indices/ETFs | Yahoo Finance | Funds holding the stock |
| Peers | yfinance | Competitor companies |
| Holders | Yahoo Finance | Top institutional holders |
| Analysts | Yahoo Finance | Buy/sell ratings, price targets, upgrades/downgrades |
| Events | Yahoo Finance | Earnings dates, dividends, calendar |
| Board/Executives | Yahoo Finance | Officers with titles and compensation |
| Options | Yahoo Finance | Near-term volume, OI, put/call ratio, expiry dates |
| Exchange | Yahoo Finance | Trading venue and currency |
| Balance Sheet | Yahoo Finance | Key financial items with bar visualization |
| Supply Chain | SEC EDGAR | Suppliers and customers |

## Data Sources

All data is free and requires no API keys or subscriptions:

- **[yfinance](https://github.com/ranaroussi/yfinance)** — Company info, financials, holders, news, options, analyst data
- **[SEC EDGAR](https://www.sec.gov/edgar/searchedgar/efts.htm)** — Full-text search of 10-K filings for supply chain discovery

## Installation

```bash
git clone https://github.com/YOUR_USERNAME/sra.git
cd sra
pip install -r requirements.txt
python app.py
```

Open [http://localhost:5000](http://localhost:5000) in your browser.

## Usage

Type commands in the command bar at the top:

```
SPLC AAPL        # Apple supply chain
RELS NVDA        # NVIDIA relationship dashboard
TSLA             # Defaults to SPLC
```

## Keyboard Shortcuts

### Global

| Key | Action |
|-----|--------|
| `/` | Focus command bar |
| `Escape` | Go home / clear |
| `Backspace` | Go back |
| `Alt + Left/Right` | Back / Forward |
| `F1` | Toggle help |

### Command Bar

| Key | Action |
|-----|--------|
| `Enter` | Execute command |
| `Up / Down` | Command history |

### SPLC View

| Key | Action |
|-----|--------|
| `Tab` | Switch Suppliers / Customers |
| `j / k` | Navigate rows |
| `Enter` | Drill into company |
| `1-5` | Sort by column |
| `g / G` | Jump to first / last row |

### RELS View

| Key | Action |
|-----|--------|
| `Tab / Shift+Tab` | Cycle panels |
| `1-9, 0` | Jump to panel by number |
| `j / k` | Navigate items in active panel |
| `Enter` | Drill into ticker / open link |
| Double-click | Drill into company |

## Project Structure

```
sra/
├── app.py                  # Flask application
├── requirements.txt
├── data/
│   ├── company.py          # yfinance data fetching (info, holders, news, etc.)
│   ├── supply_chain.py     # Supply chain data (curated + dynamic)
│   ├── relationships.py    # RELS dashboard data aggregation
│   └── sec_edgar.py        # SEC EDGAR full-text search integration
├── static/
│   ├── css/
│   │   └── terminal.css    # Bloomberg-inspired dark theme
│   └── js/
│       ├── main.js         # Command bar, routing, keyboard handler
│       ├── splc.js         # Supply chain table view
│       └── rels.js         # Relationship dashboard view
└── templates/
    └── index.html          # Single-page application
```

## License

[MIT](LICENSE)
