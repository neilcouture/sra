"""
Supply chain data module.

Two-tier approach:
1. Curated data — high quality with categories and revenue exposure (checked periodically)
2. SEC EDGAR — dynamic discovery for any company not in the curated set
"""

import re
from data.company import get_info
from data.sec_edgar import find_supply_chain

# Last verified date for curated data.
# If you're reading this months later, the relationships are likely still
# directionally correct but revenue percentages may have shifted.
CURATED_AS_OF = "2026-03-10"

# Curated supply chain data for well-known companies.
# Sources: public 10-K filings, earnings calls, news, company reports.
# revenue_pct = approximate % of supplier's revenue from this customer.
SUPPLY_CHAIN_DB = {
    "AAPL": {
        "suppliers": [
            {"symbol": "TSM", "name": "Taiwan Semiconductor", "category": "Semiconductors", "revenue_pct": 25.0, "country": "Taiwan"},
            {"symbol": "QCOM", "name": "Qualcomm", "category": "Modems/RF", "revenue_pct": 15.0, "country": "US"},
            {"symbol": "MU", "name": "Micron Technology", "category": "Memory", "revenue_pct": 12.0, "country": "US"},
            {"symbol": "TXN", "name": "Texas Instruments", "category": "Analog Chips", "revenue_pct": 8.0, "country": "US"},
            {"symbol": "STM", "name": "STMicroelectronics", "category": "Sensors", "revenue_pct": 10.0, "country": "Switzerland"},
            {"symbol": "SWKS", "name": "Skyworks Solutions", "category": "RF Chips", "revenue_pct": 50.0, "country": "US"},
            {"symbol": "CRUS", "name": "Cirrus Logic", "category": "Audio Chips", "revenue_pct": 75.0, "country": "US"},
            {"symbol": "LRCX", "name": "Lam Research", "category": "Equipment", "revenue_pct": 5.0, "country": "US"},
            {"symbol": "HON", "name": "Honeywell", "category": "Components", "revenue_pct": 3.0, "country": "US"},
            {"symbol": "GLW", "name": "Corning Inc", "category": "Glass/Displays", "revenue_pct": 15.0, "country": "US"},
        ],
        "customers": [
            {"symbol": "VZ", "name": "Verizon", "category": "Carrier", "revenue_pct": 0, "country": "US"},
            {"symbol": "T", "name": "AT&T", "category": "Carrier", "revenue_pct": 0, "country": "US"},
            {"symbol": "TMUS", "name": "T-Mobile", "category": "Carrier", "revenue_pct": 0, "country": "US"},
            {"symbol": "BBY", "name": "Best Buy", "category": "Retail", "revenue_pct": 0, "country": "US"},
            {"symbol": "AMZN", "name": "Amazon", "category": "E-Commerce", "revenue_pct": 0, "country": "US"},
        ],
    },
    "TSLA": {
        "suppliers": [
            {"symbol": "PCRFY", "name": "Panasonic", "category": "Batteries", "revenue_pct": 20.0, "country": "Japan"},
            {"symbol": "ALB", "name": "Albemarle", "category": "Lithium", "revenue_pct": 10.0, "country": "US"},
            {"symbol": "SQM", "name": "SQM", "category": "Lithium", "revenue_pct": 8.0, "country": "Chile"},
            {"symbol": "NVDA", "name": "NVIDIA", "category": "AI Chips", "revenue_pct": 2.0, "country": "US"},
            {"symbol": "TSM", "name": "Taiwan Semiconductor", "category": "Semiconductors", "revenue_pct": 3.0, "country": "Taiwan"},
            {"symbol": "APH", "name": "Amphenol", "category": "Connectors", "revenue_pct": 5.0, "country": "US"},
            {"symbol": "X", "name": "US Steel", "category": "Steel", "revenue_pct": 3.0, "country": "US"},
        ],
        "customers": [
            {"symbol": "", "name": "Direct Consumer", "category": "Consumer", "revenue_pct": 80.0, "country": "Global"},
            {"symbol": "HTZ", "name": "Hertz", "category": "Fleet", "revenue_pct": 2.0, "country": "US"},
        ],
    },
    "MSFT": {
        "suppliers": [
            {"symbol": "INTC", "name": "Intel", "category": "Processors", "revenue_pct": 10.0, "country": "US"},
            {"symbol": "NVDA", "name": "NVIDIA", "category": "GPUs/AI", "revenue_pct": 8.0, "country": "US"},
            {"symbol": "AMD", "name": "AMD", "category": "Processors", "revenue_pct": 6.0, "country": "US"},
            {"symbol": "EQIX", "name": "Equinix", "category": "Data Centers", "revenue_pct": 5.0, "country": "US"},
            {"symbol": "DLR", "name": "Digital Realty", "category": "Data Centers", "revenue_pct": 4.0, "country": "US"},
            {"symbol": "ANET", "name": "Arista Networks", "category": "Networking", "revenue_pct": 8.0, "country": "US"},
        ],
        "customers": [
            {"symbol": "", "name": "Enterprise (Fortune 500)", "category": "Enterprise", "revenue_pct": 50.0, "country": "Global"},
            {"symbol": "", "name": "SMBs", "category": "SMB", "revenue_pct": 25.0, "country": "Global"},
            {"symbol": "", "name": "Government", "category": "Government", "revenue_pct": 10.0, "country": "Global"},
        ],
    },
    "NVDA": {
        "suppliers": [
            {"symbol": "TSM", "name": "Taiwan Semiconductor", "category": "Fabrication", "revenue_pct": 15.0, "country": "Taiwan"},
            {"symbol": "MU", "name": "Micron Technology", "category": "HBM Memory", "revenue_pct": 10.0, "country": "US"},
            {"symbol": "ASML", "name": "ASML", "category": "Lithography", "revenue_pct": 5.0, "country": "Netherlands"},
            {"symbol": "AVGO", "name": "Broadcom", "category": "Networking", "revenue_pct": 3.0, "country": "US"},
            {"symbol": "AMKR", "name": "Amkor Technology", "category": "Packaging", "revenue_pct": 12.0, "country": "US"},
        ],
        "customers": [
            {"symbol": "MSFT", "name": "Microsoft", "category": "Cloud/AI", "revenue_pct": 15.0, "country": "US"},
            {"symbol": "META", "name": "Meta Platforms", "category": "AI/ML", "revenue_pct": 10.0, "country": "US"},
            {"symbol": "GOOGL", "name": "Alphabet", "category": "Cloud/AI", "revenue_pct": 8.0, "country": "US"},
            {"symbol": "AMZN", "name": "Amazon (AWS)", "category": "Cloud", "revenue_pct": 8.0, "country": "US"},
            {"symbol": "TSLA", "name": "Tesla", "category": "Automotive AI", "revenue_pct": 3.0, "country": "US"},
        ],
    },
    "AMZN": {
        "suppliers": [
            {"symbol": "INTC", "name": "Intel", "category": "Processors", "revenue_pct": 5.0, "country": "US"},
            {"symbol": "NVDA", "name": "NVIDIA", "category": "GPUs", "revenue_pct": 4.0, "country": "US"},
            {"symbol": "UPS", "name": "UPS", "category": "Logistics", "revenue_pct": 10.0, "country": "US"},
            {"symbol": "FDX", "name": "FedEx", "category": "Logistics", "revenue_pct": 8.0, "country": "US"},
            {"symbol": "EQIX", "name": "Equinix", "category": "Data Centers", "revenue_pct": 6.0, "country": "US"},
            {"symbol": "ANET", "name": "Arista Networks", "category": "Networking", "revenue_pct": 10.0, "country": "US"},
        ],
        "customers": [
            {"symbol": "", "name": "Direct Consumer", "category": "E-Commerce", "revenue_pct": 60.0, "country": "Global"},
            {"symbol": "", "name": "AWS Enterprise", "category": "Cloud", "revenue_pct": 30.0, "country": "Global"},
        ],
    },
    "GOOGL": {
        "suppliers": [
            {"symbol": "TSM", "name": "Taiwan Semiconductor", "category": "Chip Fabrication", "revenue_pct": 5.0, "country": "Taiwan"},
            {"symbol": "EQIX", "name": "Equinix", "category": "Data Centers", "revenue_pct": 7.0, "country": "US"},
            {"symbol": "NVDA", "name": "NVIDIA", "category": "GPUs", "revenue_pct": 3.0, "country": "US"},
            {"symbol": "ANET", "name": "Arista Networks", "category": "Networking", "revenue_pct": 12.0, "country": "US"},
        ],
        "customers": [
            {"symbol": "", "name": "Advertisers (SMB)", "category": "Advertising", "revenue_pct": 60.0, "country": "Global"},
            {"symbol": "", "name": "Enterprise (GCP)", "category": "Cloud", "revenue_pct": 20.0, "country": "Global"},
            {"symbol": "AAPL", "name": "Apple (TAC)", "category": "Traffic Acquisition", "revenue_pct": 10.0, "country": "US"},
        ],
    },
    "META": {
        "suppliers": [
            {"symbol": "NVDA", "name": "NVIDIA", "category": "AI GPUs", "revenue_pct": 5.0, "country": "US"},
            {"symbol": "TSM", "name": "Taiwan Semiconductor", "category": "Fabrication", "revenue_pct": 2.0, "country": "Taiwan"},
            {"symbol": "EQIX", "name": "Equinix", "category": "Data Centers", "revenue_pct": 5.0, "country": "US"},
            {"symbol": "ANET", "name": "Arista Networks", "category": "Networking", "revenue_pct": 8.0, "country": "US"},
        ],
        "customers": [
            {"symbol": "", "name": "Advertisers (SMB)", "category": "Advertising", "revenue_pct": 80.0, "country": "Global"},
            {"symbol": "", "name": "Enterprise Advertisers", "category": "Advertising", "revenue_pct": 15.0, "country": "Global"},
        ],
    },
}


def _clean_company_name(name):
    """Strip corporate suffixes for better EDGAR search results.
    e.g. 'General Motors Company' -> 'General Motors'

    For very short/common names (e.g. 'Apple'), keeps the suffix
    to avoid false positives in EDGAR search.
    """
    cleaned = re.sub(
        r',?\s*\b(Inc\.?|Corp\.?|Co\.?|Ltd\.?|LLC|L\.P\.|N\.V\.|SA|SE|PLC|plc|'
        r'Group|Holdings|International|Incorporated|Corporation|Company)\s*$',
        '', name
    ).strip()
    if len(cleaned.split()) <= 1 and len(cleaned) < 10:
        return name
    return cleaned if len(cleaned) >= 3 else name


def get_supply_chain(symbol):
    """Get supply chain data. Curated if available, SEC EDGAR otherwise."""
    symbol = symbol.upper()

    # Curated data: higher quality with categories and revenue %
    if symbol in SUPPLY_CHAIN_DB:
        data = SUPPLY_CHAIN_DB[symbol]
        return {
            "symbol": symbol,
            "suppliers": data["suppliers"],
            "customers": data["customers"],
            "source": f"curated (as of {CURATED_AS_OF})",
        }

    # Dynamic: query SEC EDGAR 10-K filings
    try:
        info = get_info(symbol)
        company_name = info.get("name", symbol)
        search_name = _clean_company_name(company_name)

        edgar_data = find_supply_chain(search_name, ticker=symbol)

        return {
            "symbol": symbol,
            "suppliers": edgar_data.get("suppliers", []),
            "customers": edgar_data.get("customers", []),
            "source": "SEC EDGAR (10-K filings)",
            "note": f"Relationships discovered from SEC 10-K filings mentioning \"{search_name}\". "
                    f"Companies that discuss {symbol} in supplier/customer context.",
        }
    except Exception as e:
        return {
            "symbol": symbol,
            "suppliers": [],
            "customers": [],
            "source": "none",
            "note": f"Error fetching data: {str(e)}",
        }


def get_peers(symbol):
    """Get peer/competitor companies via yfinance sector/industry."""
    symbol = symbol.upper()

    try:
        info = get_info(symbol)
        return [{
            "symbol": symbol,
            "name": info["name"],
            "market_cap": info["market_cap"],
            "sector": info.get("sector", "N/A"),
            "industry": info.get("industry", "N/A"),
            "note": f"Industry: {info.get('industry', 'N/A')}",
        }]
    except Exception:
        return []
