"""
Relationship data module for RELS view.

Builds a comprehensive dashboard: news, ETFs, peers, holders, analysts,
events, board, options, balance sheet, executives.
"""

from data.company import (
    get_info, get_holders, get_news, get_calendar,
    get_recommendations, get_officers, get_balance_sheet,
    get_options_summary,
)
from data.supply_chain import get_supply_chain, get_peers


def get_relationships(symbol):
    """Build full relationship dashboard data."""
    symbol = symbol.upper()

    result = {
        "symbol": symbol,
        "company": {},
        "news": [],
        "indices": [],       # ETFs/funds holding the stock
        "peers": [],
        "holders": {},
        "analysts": {},
        "events": [],
        "board": [],         # Board + executives combined
        "options": {},
        "exchanges": [],
        "balance_sheet": {},
        "supply_chain": {},
    }

    # Company info
    try:
        result["company"] = get_info(symbol)
    except Exception:
        result["company"] = {"symbol": symbol, "name": symbol}

    # News
    try:
        result["news"] = get_news(symbol)
    except Exception:
        pass

    # ETFs / Index funds (from mutualfund holders)
    try:
        holders = get_holders(symbol)
        result["indices"] = holders.get("mutualfund", [])[:15]
        result["holders"] = {
            "institutional": holders.get("institutional", [])[:15],
            "summary": holders.get("summary", {}),
        }
    except Exception:
        pass

    # Peers
    try:
        result["peers"] = get_peers(symbol)
    except Exception:
        pass

    # Analysts
    try:
        result["analysts"] = get_recommendations(symbol)
    except Exception:
        pass

    # Events
    try:
        result["events"] = get_calendar(symbol)
    except Exception:
        pass

    # Officers (board + executives)
    try:
        officers = get_officers(symbol)
        # Split into executives (C-suite) and board
        result["board"] = officers
    except Exception:
        pass

    # Options
    try:
        result["options"] = get_options_summary(symbol)
    except Exception:
        pass

    # Exchanges
    try:
        info = result["company"]
        result["exchanges"] = [{
            "name": info.get("exchange", ""),
            "currency": info.get("currency", ""),
            "country": info.get("country", ""),
        }]
    except Exception:
        pass

    # Balance sheet
    try:
        result["balance_sheet"] = get_balance_sheet(symbol)
    except Exception:
        pass

    # Supply chain (for the center connections)
    try:
        sc = get_supply_chain(symbol)
        result["supply_chain"] = {
            "suppliers": sc.get("suppliers", [])[:8],
            "customers": sc.get("customers", [])[:8],
        }
    except Exception:
        pass

    return result
