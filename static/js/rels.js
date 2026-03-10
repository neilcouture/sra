/* ── RELS View - Bloomberg-style Relationship Dashboard ── */

const RELS = {
    data: null,
    panels: [],          // ordered list of panel configs
    activePanelIdx: 0,   // which panel is focused
    selectedItemIdx: 0,  // which item within the active panel

    render(data) {
        this.data = data;
        this.activePanelIdx = 0;
        this.selectedItemIdx = 0;

        // Header
        const co = data.company || {};
        const hdr = document.getElementById('rels-header');
        hdr.innerHTML = `
            <span class="company-name">${co.name || data.symbol}</span>
            <span class="company-detail">${co.sector || ''} · ${co.industry || ''} · ${co.country || ''}</span>
            <span class="company-price">${co.price ? co.currency + ' ' + co.price.toFixed(2) : ''} · MCap ${App.formatMarketCap(co.market_cap)}</span>
        `;

        // Center panel
        this.renderCenter(co);

        // Build panels
        this.panels = [];
        this.renderNews(data.news || []);
        this.renderIndices(data.indices || []);
        this.renderPeers(data.peers || []);
        this.renderHolders(data.holders || {});
        this.renderAnalysts(data.analysts || {});
        this.renderEvents(data.events || []);
        this.renderBoard(data.board || []);
        this.renderOptions(data.options || {});
        this.renderExchanges(data.exchanges || []);
        this.renderBalanceSheet(data.balance_sheet || {});
        this.renderSupplyChain(data.supply_chain || {});

        this.updateActivePanel();
    },

    renderCenter(co) {
        const el = document.getElementById('rp-center');
        el.innerHTML = `
            <div class="center-symbol">${co.symbol || ''}</div>
            <div class="center-name">${co.name || ''}</div>
            <div class="center-detail">${co.sector || ''} · ${co.industry || ''}</div>
            <div class="center-price">${co.currency || '$'} ${co.price ? co.price.toFixed(2) : '—'}</div>
            <div class="center-mcap">Market Cap: ${App.formatMarketCap(co.market_cap)}</div>
            <div class="center-mcap">Employees: ${App.formatNumber(co.employees)}</div>
        `;
    },

    // ── Panel renderers ──

    renderNews(news) {
        const el = document.getElementById('rp-news');
        const countEl = document.getElementById('rp-news-count');
        countEl.textContent = `(${news.length})`;
        el.innerHTML = '';

        const items = [];
        news.forEach((n, i) => {
            const div = document.createElement('div');
            div.className = 'rp-news-item';
            div.dataset.index = i;
            div.innerHTML = `
                <div class="news-title">${this.esc(n.title)}</div>
                <div class="news-meta">${n.provider || ''} ${n.date || ''}</div>
            `;
            div.addEventListener('click', () => this.selectInPanel(0, i));
            div.addEventListener('dblclick', () => {
                if (n.link) window.open(n.link, '_blank');
            });
            el.appendChild(div);
            items.push({ el: div, data: n });
        });

        this.panels.push({ el, items, name: 'news', panelIdx: 0 });
    },

    renderIndices(indices) {
        const el = document.getElementById('rp-indices');
        const countEl = document.getElementById('rp-indices-count');
        countEl.textContent = `(${indices.length})`;
        el.innerHTML = '';

        const items = [];
        indices.forEach((h, i) => {
            const div = document.createElement('div');
            div.className = 'rp-item';
            div.dataset.index = i;
            div.innerHTML = `
                <span class="rp-label">${this.esc(h.name)}</span>
                <span class="rp-value">${h.pct ? h.pct.toFixed(2) + '%' : ''}</span>
            `;
            div.addEventListener('click', () => this.selectInPanel(1, i));
            el.appendChild(div);
            items.push({ el: div, data: h });
        });

        this.panels.push({ el, items, name: 'indices', panelIdx: 1 });
    },

    renderPeers(peers) {
        const el = document.getElementById('rp-peers');
        const countEl = document.getElementById('rp-peers-count');
        countEl.textContent = `(${peers.length})`;
        el.innerHTML = '';

        const items = [];
        peers.forEach((p, i) => {
            const div = document.createElement('div');
            div.className = 'rp-item';
            div.dataset.index = i;
            div.innerHTML = `
                <span class="rp-ticker">${p.symbol || ''}</span>
                <span class="rp-label">${this.esc(p.name)}</span>
                <span class="rp-value">${App.formatMarketCap(p.market_cap)}</span>
            `;
            div.addEventListener('click', () => this.selectInPanel(2, i));
            div.addEventListener('dblclick', () => {
                if (p.symbol) this.drillDown(p.symbol);
            });
            el.appendChild(div);
            items.push({ el: div, data: p, symbol: p.symbol });
        });

        this.panels.push({ el, items, name: 'peers', panelIdx: 2 });
    },

    renderHolders(holders) {
        const el = document.getElementById('rp-holders');
        const countEl = document.getElementById('rp-holders-count');
        const inst = holders.institutional || [];
        countEl.textContent = `(${inst.length})`;
        el.innerHTML = '';

        // Summary
        if (holders.summary) {
            const s = holders.summary;
            const summDiv = document.createElement('div');
            summDiv.style.cssText = 'padding:2px 8px;font-size:10px;color:var(--text-dim);border-bottom:1px solid var(--border);margin-bottom:2px;';
            const insiderPct = s.insidersPercentHeld ? (s.insidersPercentHeld * 100).toFixed(1) : '?';
            const instPct = s.institutionsPercentHeld ? (s.institutionsPercentHeld * 100).toFixed(1) : '?';
            const instCount = s.institutionsCount || '?';
            summDiv.innerHTML = `Insiders: <span style="color:var(--text-bright)">${insiderPct}%</span> · Inst: <span style="color:var(--text-bright)">${instPct}%</span> · Count: <span style="color:var(--text-bright)">${instCount}</span>`;
            el.appendChild(summDiv);
        }

        const items = [];
        inst.forEach((h, i) => {
            const div = document.createElement('div');
            div.className = 'rp-item';
            div.dataset.index = i;
            const valStr = h.value >= 1e9 ? `$${(h.value / 1e9).toFixed(1)}B` : h.value >= 1e6 ? `$${(h.value / 1e6).toFixed(0)}M` : '';
            div.innerHTML = `
                <span class="rp-label">${this.esc(h.name)}</span>
                <span class="rp-value">${valStr}</span>
            `;
            div.addEventListener('click', () => this.selectInPanel(3, i));
            el.appendChild(div);
            items.push({ el: div, data: h });
        });

        this.panels.push({ el, items, name: 'holders', panelIdx: 3 });
    },

    renderAnalysts(analysts) {
        const el = document.getElementById('rp-analysts');
        const countEl = document.getElementById('rp-analysts-count');
        el.innerHTML = '';

        // Recommendation summary bar
        const summary = analysts.summary || [];
        if (summary.length > 0) {
            const latest = summary[0];
            const total = latest.strongBuy + latest.buy + latest.hold + latest.sell + latest.strongSell;
            if (total > 0) {
                const barRow = document.createElement('div');
                barRow.className = 'analyst-bar-row';
                barRow.innerHTML = `
                    <span class="bar-label">${latest.period || ''}</span>
                    <div class="analyst-bar">
                        <div class="seg seg-strong-buy" style="width:${(latest.strongBuy/total*100)}%" title="Strong Buy: ${latest.strongBuy}"></div>
                        <div class="seg seg-buy" style="width:${(latest.buy/total*100)}%" title="Buy: ${latest.buy}"></div>
                        <div class="seg seg-hold" style="width:${(latest.hold/total*100)}%" title="Hold: ${latest.hold}"></div>
                        <div class="seg seg-sell" style="width:${(latest.sell/total*100)}%" title="Sell: ${latest.sell}"></div>
                        <div class="seg seg-strong-sell" style="width:${(latest.strongSell/total*100)}%" title="Strong Sell: ${latest.strongSell}"></div>
                    </div>
                    <span class="bar-value">${total}</span>
                `;
                el.appendChild(barRow);

                // Legend
                const legend = document.createElement('div');
                legend.style.cssText = 'padding:1px 8px;font-size:9px;color:var(--text-dim);display:flex;gap:6px;flex-wrap:wrap;';
                legend.innerHTML = `
                    <span><span style="color:#00c853">SB:${latest.strongBuy}</span></span>
                    <span><span style="color:#69f0ae">B:${latest.buy}</span></span>
                    <span><span style="color:#ffd740">H:${latest.hold}</span></span>
                    <span><span style="color:#ff6e40">S:${latest.sell}</span></span>
                    <span><span style="color:#ff1744">SS:${latest.strongSell}</span></span>
                `;
                el.appendChild(legend);
            }
        }

        // Price target
        const pt = analysts.price_target || {};
        if (pt.current || pt.mean || pt.high) {
            const ptDiv = document.createElement('div');
            ptDiv.style.cssText = 'border-top:1px solid var(--border);margin-top:2px;padding-top:2px;';
            const rows = [];
            if (pt.current) rows.push(`<div class="pt-row"><span class="pt-label">Current</span><span class="pt-value">$${pt.current.toFixed(2)}</span></div>`);
            if (pt.mean) rows.push(`<div class="pt-row"><span class="pt-label">Mean</span><span class="pt-value">$${pt.mean.toFixed(2)}</span></div>`);
            if (pt.high) rows.push(`<div class="pt-row"><span class="pt-label">High</span><span class="pt-value" style="color:var(--green)">$${pt.high.toFixed(2)}</span></div>`);
            if (pt.low) rows.push(`<div class="pt-row"><span class="pt-label">Low</span><span class="pt-value" style="color:var(--red)">$${pt.low.toFixed(2)}</span></div>`);
            ptDiv.innerHTML = rows.join('');
            el.appendChild(ptDiv);
        }

        // Recent upgrades/downgrades
        const recent = analysts.recent || [];
        countEl.textContent = `(${recent.length})`;

        const items = [];
        if (recent.length > 0) {
            const sepDiv = document.createElement('div');
            sepDiv.style.cssText = 'padding:2px 8px;font-size:9px;color:var(--amber-dim);border-top:1px solid var(--border);margin-top:2px;letter-spacing:1px;';
            sepDiv.textContent = 'RECENT';
            el.appendChild(sepDiv);
        }

        recent.forEach((r, i) => {
            const div = document.createElement('div');
            div.className = 'rp-upgrade-item';
            div.dataset.index = i;
            const action = r.action || '';
            const cls = action.toLowerCase().includes('up') ? 'up' : action.toLowerCase().includes('down') ? 'down' : 'neutral';
            div.innerHTML = `
                <span class="ug-firm">${this.esc(r.firm)}</span>
                <span class="ug-action ${cls}">${r.toGrade || action}</span>
            `;
            div.addEventListener('click', () => this.selectInPanel(4, i));
            el.appendChild(div);
            items.push({ el: div, data: r });
        });

        this.panels.push({ el, items, name: 'analysts', panelIdx: 4 });
    },

    renderEvents(events) {
        const el = document.getElementById('rp-events');
        const countEl = document.getElementById('rp-events-count');
        countEl.textContent = `(${events.length})`;
        el.innerHTML = '';

        const items = [];
        events.forEach((ev, i) => {
            const div = document.createElement('div');
            div.className = 'rp-item';
            div.dataset.index = i;
            div.innerHTML = `
                <span class="rp-label" style="color:var(--cyan)">${this.esc(ev.event)}</span>
                <span class="rp-value">${this.esc(ev.value)}</span>
            `;
            if (ev.detail) {
                div.title = ev.detail;
            }
            div.addEventListener('click', () => this.selectInPanel(5, i));
            el.appendChild(div);
            items.push({ el: div, data: ev });
        });

        this.panels.push({ el, items, name: 'events', panelIdx: 5 });
    },

    renderBoard(officers) {
        const el = document.getElementById('rp-board');
        const countEl = document.getElementById('rp-board-count');
        countEl.textContent = `(${officers.length})`;
        el.innerHTML = '';

        const items = [];
        officers.forEach((o, i) => {
            const div = document.createElement('div');
            div.className = 'rp-officer';
            div.dataset.index = i;
            div.innerHTML = `
                <div class="off-name">${this.esc(o.name)}</div>
                <div class="off-title">${this.esc(o.title)}${o.age ? ' · Age ' + o.age : ''}</div>
            `;
            div.addEventListener('click', () => this.selectInPanel(6, i));
            el.appendChild(div);
            items.push({ el: div, data: o });
        });

        this.panels.push({ el, items, name: 'board', panelIdx: 6 });
    },

    renderOptions(options) {
        const el = document.getElementById('rp-options');
        const countEl = document.getElementById('rp-options-count');
        const dates = options.dates || [];
        countEl.textContent = `(${dates.length} exp)`;
        el.innerHTML = '';

        const nt = options.near_term;
        if (nt) {
            el.innerHTML += `
                <div class="opt-stat"><span class="opt-label">Nearest Expiry</span><span class="opt-value">${nt.expiry}</span></div>
                <div class="opt-stat"><span class="opt-label">Calls</span><span class="opt-calls">${nt.calls_count} contracts · Vol ${App.formatNumber(nt.calls_volume)}</span></div>
                <div class="opt-stat"><span class="opt-label">Puts</span><span class="opt-puts">${nt.puts_count} contracts · Vol ${App.formatNumber(nt.puts_volume)}</span></div>
                <div class="opt-stat"><span class="opt-label">Calls OI</span><span class="opt-value">${App.formatNumber(nt.calls_oi)}</span></div>
                <div class="opt-stat"><span class="opt-label">Puts OI</span><span class="opt-value">${App.formatNumber(nt.puts_oi)}</span></div>
                <div class="opt-stat"><span class="opt-label">Put/Call Ratio</span><span class="opt-value" style="color:${nt.pcr > 1 ? 'var(--red)' : 'var(--green)'}">${nt.pcr}</span></div>
                <div class="opt-stat"><span class="opt-label">Max Call OI Strike</span><span class="opt-calls">$${nt.max_call_oi_strike}</span></div>
                <div class="opt-stat"><span class="opt-label">Max Put OI Strike</span><span class="opt-puts">$${nt.max_put_oi_strike}</span></div>
            `;
        }

        if (dates.length > 0) {
            const datesDiv = document.createElement('div');
            datesDiv.className = 'opt-dates';
            datesDiv.innerHTML = '<div style="color:var(--amber-dim);font-size:9px;letter-spacing:1px;margin-bottom:2px;">EXPIRIES</div>' +
                dates.map(d => `<span class="opt-date-tag">${d}</span>`).join('');
            el.appendChild(datesDiv);
        }

        this.panels.push({ el, items: [], name: 'options', panelIdx: 7 });
    },

    renderExchanges(exchanges) {
        const el = document.getElementById('rp-exchanges');
        el.innerHTML = '';

        exchanges.forEach(ex => {
            el.innerHTML += `
                <div class="exchange-item">
                    <div class="ex-name">${ex.name || 'N/A'}</div>
                    <div class="ex-detail">Currency: ${ex.currency || ''}</div>
                    <div class="ex-detail">Country: ${ex.country || ''}</div>
                </div>
            `;
        });

        this.panels.push({ el, items: [], name: 'exchanges', panelIdx: 8 });
    },

    renderBalanceSheet(bs) {
        const el = document.getElementById('rp-balancesheet');
        el.innerHTML = '';

        const annual = bs.annual || [];
        const cols = bs.columns || [];

        if (cols.length > 0) {
            const colHeader = document.createElement('div');
            colHeader.style.cssText = 'padding:2px 8px;font-size:9px;color:var(--text-dim);display:flex;justify-content:flex-end;gap:4px;';
            colHeader.innerHTML = cols.map(c => `<span style="width:55px;text-align:right">${c.slice(0, 4)}</span>`).join('');
            el.appendChild(colHeader);
        }

        // Find max value for scaling bars
        let maxVal = 0;
        annual.forEach(row => {
            row.values.forEach(v => { if (Math.abs(v) > maxVal) maxVal = Math.abs(v); });
        });

        const bsColors = {
            'Total Assets': 'var(--green)',
            'Total Debt': 'var(--red)',
            'Net Debt': 'var(--red)',
            'Cash And Cash Equivalents': 'var(--cyan)',
            'Stockholders Equity': 'var(--blue)',
            'Working Capital': 'var(--purple)',
            'Total Current Assets': 'var(--green-dim)',
            'Total Current Liabilities': 'var(--red)',
        };

        const shortNames = {
            'Total Assets': 'Assets',
            'Total Liabilities Net Minority Interest': 'Liabilities',
            'Total Equity Gross Minority Interest': 'Equity',
            'Cash And Cash Equivalents': 'Cash',
            'Total Debt': 'Debt',
            'Net Debt': 'Net Debt',
            'Working Capital': 'Work. Cap',
            'Stockholders Equity': 'Stk Equity',
            'Total Current Assets': 'Curr Assets',
            'Total Current Liabilities': 'Curr Liab',
            'Total Non Current Assets': 'Non-C Assets',
            'Invested Capital': 'Inv Capital',
        };

        annual.forEach(row => {
            const latestVal = row.values[0] || 0;
            const pct = maxVal > 0 ? Math.abs(latestVal) / maxVal * 100 : 0;
            const color = bsColors[row.item] || 'var(--amber)';
            const label = shortNames[row.item] || row.item;
            const valStr = this.formatBsValue(latestVal);

            const div = document.createElement('div');
            div.className = 'bs-row';
            div.innerHTML = `
                <span class="bs-label" title="${row.item}">${label}</span>
                <div class="bs-bar-wrap"><div class="bs-bar" style="width:${pct}%;background:${color}"></div></div>
                <span class="bs-value">${valStr}</span>
            `;
            el.appendChild(div);
        });

        this.panels.push({ el, items: [], name: 'balancesheet', panelIdx: 9 });
    },

    renderSupplyChain(sc) {
        const el = document.getElementById('rp-supplychain');
        const countEl = document.getElementById('rp-sc-count');
        const suppliers = sc.suppliers || [];
        const customers = sc.customers || [];
        countEl.textContent = `(${suppliers.length}S/${customers.length}C)`;
        el.innerHTML = '';

        const items = [];

        if (suppliers.length > 0) {
            const hdr = document.createElement('div');
            hdr.style.cssText = 'padding:2px 8px;font-size:9px;color:var(--cyan);letter-spacing:1px;';
            hdr.textContent = 'SUPPLIERS';
            el.appendChild(hdr);

            suppliers.forEach((s, i) => {
                const div = document.createElement('div');
                div.className = 'rp-item';
                div.dataset.index = i;
                div.innerHTML = `
                    <span class="rp-ticker">${s.symbol || ''}</span>
                    <span class="rp-label">${this.esc(s.name)}</span>
                    <span class="rp-value">${s.revenue_pct ? s.revenue_pct.toFixed(0) + '%' : ''}</span>
                `;
                div.addEventListener('click', () => this.selectInPanel(10, items.length));
                div.addEventListener('dblclick', () => {
                    if (s.symbol) this.drillDown(s.symbol);
                });
                el.appendChild(div);
                items.push({ el: div, data: s, symbol: s.symbol });
            });
        }

        if (customers.length > 0) {
            const hdr = document.createElement('div');
            hdr.style.cssText = 'padding:2px 8px;font-size:9px;color:var(--green);letter-spacing:1px;margin-top:4px;';
            hdr.textContent = 'CUSTOMERS';
            el.appendChild(hdr);

            customers.forEach((c, idx) => {
                const div = document.createElement('div');
                div.className = 'rp-item';
                div.dataset.index = suppliers.length + idx;
                div.innerHTML = `
                    <span class="rp-ticker">${c.symbol || ''}</span>
                    <span class="rp-label">${this.esc(c.name)}</span>
                    <span class="rp-value">${c.revenue_pct ? c.revenue_pct.toFixed(0) + '%' : ''}</span>
                `;
                div.addEventListener('click', () => this.selectInPanel(10, items.length));
                div.addEventListener('dblclick', () => {
                    if (c.symbol) this.drillDown(c.symbol);
                });
                el.appendChild(div);
                items.push({ el: div, data: c, symbol: c.symbol });
            });
        }

        if (suppliers.length === 0 && customers.length === 0) {
            el.innerHTML = '<div style="padding:8px;color:var(--text-dim);font-size:10px;">No curated data. Use SPLC command.</div>';
        }

        this.panels.push({ el, items, name: 'supplychain', panelIdx: 10 });
    },

    // ── Navigation ──

    selectInPanel(panelIdx, itemIdx) {
        this.activePanelIdx = panelIdx;
        this.selectedItemIdx = itemIdx;
        this.updateActivePanel();
        this.updateItemSelection();
    },

    updateActivePanel() {
        document.querySelectorAll('.rels-panel').forEach(p => p.classList.remove('active-panel'));
        const panel = document.querySelector(`.rels-panel[data-panel="${this.activePanelIdx}"]`);
        if (panel) panel.classList.add('active-panel');
    },

    updateItemSelection() {
        // Clear all selections
        document.querySelectorAll('.rp-body .selected').forEach(el => el.classList.remove('selected'));

        const panelConfig = this.panels.find(p => p.panelIdx === this.activePanelIdx);
        if (!panelConfig || !panelConfig.items.length) return;

        const idx = Math.min(this.selectedItemIdx, panelConfig.items.length - 1);
        this.selectedItemIdx = idx;
        const item = panelConfig.items[idx];
        if (item && item.el) {
            item.el.classList.add('selected');
            item.el.scrollIntoView({ block: 'nearest' });
        }
    },

    getActivePanel() {
        return this.panels.find(p => p.panelIdx === this.activePanelIdx);
    },

    drillDown(symbol) {
        App.cmdInput.value = `RELS ${symbol}`;
        App.loadRELS(symbol);
    },

    onKey(e) {
        const panel = this.getActivePanel();
        const itemCount = panel ? panel.items.length : 0;

        switch (e.key) {
            case 'Tab':
                e.preventDefault();
                // Get navigable panel indices (skip center = -1)
                const navPanels = this.panels.map(p => p.panelIdx).sort((a, b) => a - b);
                if (navPanels.length === 0) break;

                if (e.shiftKey) {
                    const cur = navPanels.indexOf(this.activePanelIdx);
                    const next = cur <= 0 ? navPanels.length - 1 : cur - 1;
                    this.activePanelIdx = navPanels[next];
                } else {
                    const cur = navPanels.indexOf(this.activePanelIdx);
                    const next = cur >= navPanels.length - 1 ? 0 : cur + 1;
                    this.activePanelIdx = navPanels[next];
                }
                this.selectedItemIdx = 0;
                this.updateActivePanel();
                this.updateItemSelection();
                break;

            case 'j':
            case 'ArrowDown':
                e.preventDefault();
                if (itemCount > 0 && this.selectedItemIdx < itemCount - 1) {
                    this.selectedItemIdx++;
                    this.updateItemSelection();
                }
                break;

            case 'k':
            case 'ArrowUp':
                e.preventDefault();
                if (itemCount > 0 && this.selectedItemIdx > 0) {
                    this.selectedItemIdx--;
                    this.updateItemSelection();
                }
                break;

            case 'Enter':
                e.preventDefault();
                if (panel && panel.items[this.selectedItemIdx]) {
                    const item = panel.items[this.selectedItemIdx];
                    // If item has a symbol, drill down
                    if (item.symbol) {
                        this.drillDown(item.symbol);
                    } else if (item.data && item.data.link) {
                        window.open(item.data.link, '_blank');
                    }
                }
                break;

            case 'g':
                e.preventDefault();
                this.selectedItemIdx = 0;
                this.updateItemSelection();
                break;

            case 'G':
                e.preventDefault();
                if (itemCount > 0) {
                    this.selectedItemIdx = itemCount - 1;
                    this.updateItemSelection();
                }
                break;

            // Number keys to jump to panels (1-9, 0)
            case '1': case '2': case '3': case '4': case '5':
            case '6': case '7': case '8': case '9': case '0':
                e.preventDefault();
                let targetIdx = e.key === '0' ? 9 : parseInt(e.key) - 1;
                const targetPanel = this.panels.find(p => p.panelIdx === targetIdx);
                if (targetPanel) {
                    this.activePanelIdx = targetIdx;
                    this.selectedItemIdx = 0;
                    this.updateActivePanel();
                    this.updateItemSelection();
                }
                break;
        }
    },

    // ── Helpers ──

    esc(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    },

    formatBsValue(n) {
        if (!n || isNaN(n)) return '—';
        const neg = n < 0 ? '-' : '';
        const abs = Math.abs(n);
        if (abs >= 1e12) return `${neg}$${(abs / 1e12).toFixed(1)}T`;
        if (abs >= 1e9) return `${neg}$${(abs / 1e9).toFixed(1)}B`;
        if (abs >= 1e6) return `${neg}$${(abs / 1e6).toFixed(0)}M`;
        return `${neg}$${abs.toLocaleString()}`;
    },
};
