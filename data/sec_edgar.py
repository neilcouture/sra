"""
SEC EDGAR integration for dynamic supply chain discovery.

Uses the EDGAR Full-Text Search System (EFTS) to find companies
that mention the target company in their 10-K filings, which
indicates a business relationship (supplier, customer, partner).

100% free, no API key needed. Just requires a User-Agent header.
"""

import requests
import time
from collections import Counter

HEADERS = {"User-Agent": "SRA-Terminal research@sra-terminal.com", "Accept": "application/json"}
EFTS_URL = "https://efts.sec.gov/LATEST/search-index"
TICKERS_URL = "https://www.sec.gov/files/company_tickers.json"

_tickers_cache = None
_tickers_cache_ts = 0
_search_cache = {}
_search_cache_ttl = 600  # 10 min


def _load_tickers():
    """Load SEC company tickers mapping (cached for 1 hour)."""
    global _tickers_cache, _tickers_cache_ts
    now = time.time()
    if _tickers_cache and (now - _tickers_cache_ts) < 3600:
        return _tickers_cache

    try:
        r = requests.get(TICKERS_URL, headers=HEADERS, timeout=15)
        r.raise_for_status()
        data = r.json()

        by_cik = {}
        by_ticker = {}
        for entry in data.values():
            cik = str(entry.get("cik_str", "")).zfill(10)
            ticker = entry.get("ticker", "").upper()
            name = entry.get("title", "")
            rec = {"ticker": ticker, "name": name, "cik": cik}
            by_cik[cik] = rec
            if ticker:
                by_ticker[ticker] = rec

        _tickers_cache = (by_cik, by_ticker)
        _tickers_cache_ts = now
        return _tickers_cache
    except Exception:
        if _tickers_cache:
            return _tickers_cache
        return ({}, {})


def cik_for_ticker(ticker):
    """Get CIK for a stock ticker."""
    by_cik, by_ticker = _load_tickers()
    entry = by_ticker.get(ticker.upper(), {})
    return entry.get("cik", "")


def ticker_for_cik(cik):
    """Get ticker for a CIK."""
    by_cik, _ = _load_tickers()
    entry = by_cik.get(str(cik).zfill(10), {})
    return entry.get("ticker", "")


def name_for_cik(cik):
    """Get company name for a CIK."""
    by_cik, _ = _load_tickers()
    entry = by_cik.get(str(cik).zfill(10), {})
    return entry.get("name", "")


def _search_efts(query, forms="10-K", start_date="2024-01-01"):
    """Query SEC EDGAR full-text search."""
    cache_key = f"{query}|{forms}|{start_date}"
    now = time.time()
    if cache_key in _search_cache and (now - _search_cache[cache_key]["ts"]) < _search_cache_ttl:
        return _search_cache[cache_key]["data"]

    try:
        r = requests.get(EFTS_URL, params={
            "q": query,
            "forms": forms,
            "dateRange": "custom",
            "startdt": start_date,
        }, headers=HEADERS, timeout=15)
        r.raise_for_status()
        data = r.json()
        result = data.get("hits", {}).get("hits", [])
        _search_cache[cache_key] = {"data": result, "ts": now}
        return result
    except Exception:
        return []


def _extract_companies(hits, exclude_ciks=None):
    """Extract unique companies from EFTS hits, excluding target's own filings."""
    exclude = set(exclude_ciks or [])
    companies = Counter()
    company_display = {}

    for h in hits:
        src = h.get("_source", {})
        ciks = src.get("ciks", [])
        names = src.get("display_names", [])

        for i, raw_cik in enumerate(ciks):
            cik = str(raw_cik).zfill(10)
            if cik in exclude:
                continue
            companies[cik] += 1
            if cik not in company_display and i < len(names):
                company_display[cik] = names[i]

    return companies, company_display


def _clean_display_name(display, ticker=""):
    """Clean SEC display name like 'STRATTEC SECURITY CORP  (STRT)  (CIK 0000933034)'."""
    name = display.split("(CIK")[0].strip()
    # Remove ticker in parens
    if ticker:
        name = name.replace(f"({ticker})", "").strip()
    # Remove trailing parens with ticker-like content
    import re
    name = re.sub(r'\s*\([A-Z]{1,5}\)\s*$', '', name).strip()
    # Title case if all upper
    if name.isupper() and len(name) > 3:
        name = name.title()
    return name


def find_supply_chain(company_name, ticker=None):
    """
    Discover supply chain relationships via SEC EDGAR filings.

    Searches 10-K filings for mentions of the company name.
    Companies that mention the target are likely suppliers, customers, or partners.
    """
    own_cik = cik_for_ticker(ticker) if ticker else ""
    exclude_ciks = set()
    if own_cik:
        exclude_ciks.add(own_cik)

    # Also exclude the old CIK for companies that changed (like GM old vs new)
    name_clean = company_name.replace('"', '').strip()

    # Query 1: Filings mentioning company + "supplier" context
    supplier_hits = _search_efts(
        f'"{name_clean}" AND "supplier"',
        start_date="2023-01-01"
    )

    # Query 2: Filings mentioning company + "customer" context
    customer_hits = _search_efts(
        f'"{name_clean}" AND "customer"',
        start_date="2023-01-01"
    )

    # Query 3: Broad mention (catch-all for any relationship)
    general_hits = _search_efts(
        f'"{name_clean}"',
        start_date="2024-01-01"
    )

    # Extract companies from each query
    supplier_cos, supplier_display = _extract_companies(supplier_hits, exclude_ciks)
    customer_cos, customer_display = _extract_companies(customer_hits, exclude_ciks)
    general_cos, general_display = _extract_companies(general_hits, exclude_ciks)

    # Build results
    suppliers = []
    customers = []
    seen = set()

    # Supplier-context companies (they mention the target near "supplier")
    for cik, count in supplier_cos.most_common(20):
        if cik in seen:
            continue
        t = ticker_for_cik(cik)
        if not t:
            continue
        seen.add(cik)
        display = supplier_display.get(cik, "")
        name = _clean_display_name(display, t)
        if not name:
            name = name_for_cik(cik)
        suppliers.append({
            "symbol": t,
            "name": name,
            "category": "Supplier (10-K)",
            "revenue_pct": 0,
            "country": "US",
            "mentions": count,
        })

    # Customer-context companies
    for cik, count in customer_cos.most_common(20):
        if cik in seen:
            continue
        t = ticker_for_cik(cik)
        if not t:
            continue
        seen.add(cik)
        display = customer_display.get(cik, "")
        name = _clean_display_name(display, t)
        if not name:
            name = name_for_cik(cik)
        customers.append({
            "symbol": t,
            "name": name,
            "category": "Customer (10-K)",
            "revenue_pct": 0,
            "country": "US",
            "mentions": count,
        })

    # General mentions that weren't in supplier/customer
    for cik, count in general_cos.most_common(20):
        if cik in seen:
            continue
        t = ticker_for_cik(cik)
        if not t:
            continue
        seen.add(cik)
        display = general_display.get(cik, "")
        name = _clean_display_name(display, t)
        if not name:
            name = name_for_cik(cik)
        # Add to suppliers as "Related"
        suppliers.append({
            "symbol": t,
            "name": name,
            "category": "Related (10-K)",
            "revenue_pct": 0,
            "country": "US",
            "mentions": count,
        })

    return {
        "suppliers": suppliers[:12],
        "customers": customers[:8],
    }
