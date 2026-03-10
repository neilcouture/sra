import yfinance as yf
import time

_cache = {}
_cache_ttl = 300  # 5 minutes


def _get_ticker(symbol):
    now = time.time()
    if symbol in _cache and (now - _cache[symbol]["ts"]) < _cache_ttl:
        return _cache[symbol]["data"]
    t = yf.Ticker(symbol)
    _cache[symbol] = {"data": t, "ts": now}
    return t


def get_info(symbol):
    """Get basic company info."""
    t = _get_ticker(symbol.upper())
    info = t.info
    return {
        "symbol": symbol.upper(),
        "name": info.get("longName", info.get("shortName", symbol.upper())),
        "sector": info.get("sector", "N/A"),
        "industry": info.get("industry", "N/A"),
        "country": info.get("country", "N/A"),
        "market_cap": info.get("marketCap", 0),
        "employees": info.get("fullTimeEmployees", 0),
        "website": info.get("website", ""),
        "description": info.get("longBusinessSummary", ""),
        "currency": info.get("currency", "USD"),
        "price": info.get("currentPrice", info.get("regularMarketPrice", 0)),
        "exchange": info.get("exchange", ""),
    }


def get_holders(symbol):
    """Get institutional and mutual fund holders."""
    t = _get_ticker(symbol.upper())
    result = {"institutional": [], "mutualfund": []}

    try:
        inst = t.institutional_holders
        if inst is not None and not inst.empty:
            for _, row in inst.iterrows():
                result["institutional"].append({
                    "name": str(row.get("Holder", "")),
                    "shares": int(row.get("Shares", 0)),
                    "value": float(row.get("Value", 0)),
                    "pct": float(row.get("% Out", row.get("pctHeld", 0)) or 0) * 100,
                })
    except Exception:
        pass

    try:
        mf = t.mutualfund_holders
        if mf is not None and not mf.empty:
            for _, row in mf.iterrows():
                result["mutualfund"].append({
                    "name": str(row.get("Holder", "")),
                    "shares": int(row.get("Shares", 0)),
                    "value": float(row.get("Value", 0)),
                    "pct": float(row.get("% Out", row.get("pctHeld", 0)) or 0) * 100,
                })
    except Exception:
        pass

    # Major holders summary
    try:
        mh = t.major_holders
        if mh is not None and not mh.empty:
            result["summary"] = {}
            for _, row in mh.iterrows():
                # Row has index name and value
                key = str(row.name) if hasattr(row, 'name') else str(_)
                val = row.iloc[0] if len(row) > 0 else 0
                result["summary"][key] = float(val) if isinstance(val, (int, float)) else str(val)
    except Exception:
        pass

    return result


def get_news(symbol):
    """Get recent news headlines."""
    t = _get_ticker(symbol.upper())
    articles = []
    try:
        news = t.news
        if news:
            for item in news[:15]:
                content = item.get("content", item)
                title = content.get("title", "") if isinstance(content, dict) else item.get("title", "")
                pub = content.get("pubDate", "") if isinstance(content, dict) else item.get("providerPublishTime", "")
                provider = ""
                if isinstance(content, dict):
                    prov = content.get("provider", {})
                    provider = prov.get("displayName", "") if isinstance(prov, dict) else str(prov)
                else:
                    provider = item.get("publisher", "")
                link = item.get("link", content.get("canonicalUrl", {}).get("url", "")) if isinstance(content, dict) else item.get("link", "")

                articles.append({
                    "title": title,
                    "date": str(pub)[:16] if pub else "",
                    "provider": provider,
                    "link": link,
                })
    except Exception:
        pass
    return articles


def get_calendar(symbol):
    """Get upcoming events (earnings, dividends)."""
    t = _get_ticker(symbol.upper())
    events = []
    try:
        cal = t.calendar
        if cal:
            if isinstance(cal, dict):
                for key, val in cal.items():
                    if val is not None:
                        if isinstance(val, list):
                            for v in val:
                                events.append({"event": key, "value": str(v)})
                        else:
                            events.append({"event": key, "value": str(val)})
    except Exception:
        pass

    # Earnings dates
    try:
        ed = t.earnings_dates
        if ed is not None and not ed.empty:
            for date, row in ed.head(5).iterrows():
                events.append({
                    "event": "Earnings",
                    "value": str(date)[:10],
                    "detail": f"EPS Est: {row.get('EPS Estimate', 'N/A')}",
                })
    except Exception:
        pass

    return events


def get_recommendations(symbol):
    """Get analyst recommendations."""
    t = _get_ticker(symbol.upper())
    result = {"summary": [], "recent": [], "price_target": {}}

    try:
        rec = t.recommendations
        if rec is not None and not rec.empty:
            for _, row in rec.iterrows():
                result["summary"].append({
                    "period": str(row.get("period", "")),
                    "strongBuy": int(row.get("strongBuy", 0)),
                    "buy": int(row.get("buy", 0)),
                    "hold": int(row.get("hold", 0)),
                    "sell": int(row.get("sell", 0)),
                    "strongSell": int(row.get("strongSell", 0)),
                })
    except Exception:
        pass

    try:
        ud = t.upgrades_downgrades
        if ud is not None and not ud.empty:
            for date, row in ud.head(10).iterrows():
                result["recent"].append({
                    "date": str(date)[:10],
                    "firm": str(row.get("Firm", "")),
                    "toGrade": str(row.get("ToGrade", "")),
                    "fromGrade": str(row.get("FromGrade", "")),
                    "action": str(row.get("Action", "")),
                })
    except Exception:
        pass

    try:
        pt = t.analyst_price_targets
        if pt is not None:
            if isinstance(pt, dict):
                result["price_target"] = {k: float(v) if v else 0 for k, v in pt.items()}
            elif hasattr(pt, 'to_dict'):
                result["price_target"] = {k: float(v) if v else 0 for k, v in pt.to_dict().items()}
    except Exception:
        pass

    return result


def get_officers(symbol):
    """Get company officers and board members."""
    t = _get_ticker(symbol.upper())
    officers = []
    try:
        info = t.info
        raw = info.get("companyOfficers", [])
        if raw:
            for o in raw:
                officers.append({
                    "name": o.get("name", ""),
                    "title": o.get("title", ""),
                    "age": o.get("age", None),
                    "pay": o.get("totalPay", 0),
                    "exercised": o.get("exercisedValue", 0),
                    "unexercised": o.get("unexercisedValue", 0),
                })
    except Exception:
        pass
    return officers


def get_balance_sheet(symbol):
    """Get key balance sheet items."""
    t = _get_ticker(symbol.upper())
    result = {"annual": [], "columns": []}
    try:
        bs = t.balance_sheet
        if bs is not None and not bs.empty:
            # Columns are dates, rows are line items
            result["columns"] = [str(c)[:10] for c in bs.columns[:4]]

            key_items = [
                "Total Assets", "Total Liabilities Net Minority Interest",
                "Total Equity Gross Minority Interest", "Cash And Cash Equivalents",
                "Total Debt", "Net Debt", "Working Capital",
                "Stockholders Equity", "Total Current Assets",
                "Total Current Liabilities", "Total Non Current Assets",
                "Invested Capital",
            ]

            for item in key_items:
                if item in bs.index:
                    row = bs.loc[item]
                    values = []
                    for c in bs.columns[:4]:
                        v = row[c]
                        values.append(float(v) if v == v else 0)  # NaN check
                    result["annual"].append({
                        "item": item,
                        "values": values,
                    })
    except Exception:
        pass
    return result


def get_options_summary(symbol):
    """Get options overview."""
    t = _get_ticker(symbol.upper())
    result = {"dates": [], "near_term": None}
    try:
        dates = t.options
        if dates:
            result["dates"] = list(dates[:12])

            # Get nearest expiry chain summary
            chain = t.option_chain(dates[0])
            if chain:
                calls = chain.calls
                puts = chain.puts

                result["near_term"] = {
                    "expiry": dates[0],
                    "calls_count": len(calls),
                    "puts_count": len(puts),
                    "calls_volume": int(calls["volume"].sum()) if "volume" in calls else 0,
                    "puts_volume": int(puts["volume"].sum()) if "volume" in puts else 0,
                    "calls_oi": int(calls["openInterest"].sum()) if "openInterest" in calls else 0,
                    "puts_oi": int(puts["openInterest"].sum()) if "openInterest" in puts else 0,
                    "max_call_oi_strike": float(calls.loc[calls["openInterest"].idxmax(), "strike"]) if "openInterest" in calls and len(calls) > 0 else 0,
                    "max_put_oi_strike": float(puts.loc[puts["openInterest"].idxmax(), "strike"]) if "openInterest" in puts and len(puts) > 0 else 0,
                    "pcr": round(float(puts["openInterest"].sum()) / max(float(calls["openInterest"].sum()), 1), 2) if "openInterest" in calls else 0,
                }
    except Exception:
        pass
    return result
