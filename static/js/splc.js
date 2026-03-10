/* ── SPLC View - Supply Chain Analysis ── */

const SPLC = {
    data: null,
    activePanel: 'suppliers',  // 'suppliers' or 'customers'
    selectedRow: 0,
    sortCol: null,
    sortDir: 'asc',

    render(data) {
        this.data = data;
        this.selectedRow = 0;
        this.activePanel = 'suppliers';
        this.sortCol = null;

        // Header
        const co = data.company || {};
        const hdr = document.getElementById('splc-header');
        hdr.innerHTML = `
            <span class="company-name">${co.name || data.symbol}</span>
            <span class="company-detail">${co.sector || ''} · ${co.industry || ''} · ${co.country || ''}</span>
            <span class="company-price">${co.price ? co.currency + ' ' + co.price.toFixed(2) : ''} · MCap ${App.formatMarketCap(co.market_cap)}</span>
        `;

        // Tables
        this.renderTable('suppliers', data.suppliers || []);
        this.renderTable('customers', data.customers || []);

        // Note
        const noteEl = document.getElementById('splc-note');
        if (data.note) {
            noteEl.textContent = data.note;
            noteEl.style.display = 'block';
        } else {
            noteEl.textContent = `Source: ${data.source || 'curated'} | ${(data.suppliers||[]).length} suppliers, ${(data.customers||[]).length} customers | Enter to drill down, Tab to switch panels`;
            noteEl.style.display = 'block';
        }

        this.updatePanelHighlight();
        this.updateRowSelection();
    },

    renderTable(type, items) {
        const tbody = document.querySelector(`#table-${type} tbody`);
        tbody.innerHTML = '';

        if (items.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="color:var(--text-dim);padding:12px;">No ${type} data available</td></tr>`;
            return;
        }

        items.forEach((item, i) => {
            const tr = document.createElement('tr');
            tr.dataset.index = i;
            tr.dataset.symbol = item.symbol || '';
            tr.innerHTML = `
                <td class="col-num">${i + 1}</td>
                <td class="col-ticker">${item.symbol || '—'}</td>
                <td class="col-name">${item.name}</td>
                <td class="col-category">${item.category || ''}</td>
                <td class="col-pct">${item.revenue_pct ? item.revenue_pct.toFixed(1) + '%' : '—'}</td>
                <td class="col-country">${item.country || ''}</td>
            `;
            tr.addEventListener('click', () => {
                this.selectedRow = i;
                this.activePanel = type;
                this.updatePanelHighlight();
                this.updateRowSelection();
            });
            tr.addEventListener('dblclick', () => {
                if (item.symbol) this.drillDown(item.symbol);
            });
            tbody.appendChild(tr);
        });
    },

    updatePanelHighlight() {
        document.getElementById('splc-suppliers').classList.toggle('active-panel', this.activePanel === 'suppliers');
        document.getElementById('splc-customers').classList.toggle('active-panel', this.activePanel === 'customers');
    },

    updateRowSelection() {
        // Clear all
        document.querySelectorAll('.splc-panel .data-table tbody tr').forEach(tr => tr.classList.remove('selected'));

        // Select current
        const tableId = this.activePanel === 'suppliers' ? 'table-suppliers' : 'table-customers';
        const rows = document.querySelectorAll(`#${tableId} tbody tr`);
        if (rows[this.selectedRow]) {
            rows[this.selectedRow].classList.add('selected');
            rows[this.selectedRow].scrollIntoView({ block: 'nearest' });
        }
    },

    getActiveItems() {
        if (!this.data) return [];
        return this.activePanel === 'suppliers' ? (this.data.suppliers || []) : (this.data.customers || []);
    },

    onKey(e) {
        const items = this.getActiveItems();

        switch (e.key) {
            case 'Tab':
                e.preventDefault();
                this.activePanel = this.activePanel === 'suppliers' ? 'customers' : 'suppliers';
                this.selectedRow = 0;
                this.updatePanelHighlight();
                this.updateRowSelection();
                break;

            case 'j':
            case 'ArrowDown':
                e.preventDefault();
                if (this.selectedRow < items.length - 1) {
                    this.selectedRow++;
                    this.updateRowSelection();
                }
                break;

            case 'k':
            case 'ArrowUp':
                e.preventDefault();
                if (this.selectedRow > 0) {
                    this.selectedRow--;
                    this.updateRowSelection();
                }
                break;

            case 'Enter':
                e.preventDefault();
                if (items[this.selectedRow] && items[this.selectedRow].symbol) {
                    this.drillDown(items[this.selectedRow].symbol);
                }
                break;

            case 'g':
                e.preventDefault();
                this.selectedRow = 0;
                this.updateRowSelection();
                break;

            case 'G':
                e.preventDefault();
                this.selectedRow = Math.max(0, items.length - 1);
                this.updateRowSelection();
                break;

            case '1': case '2': case '3': case '4': case '5':
                e.preventDefault();
                this.sortByColumn(parseInt(e.key));
                break;
        }
    },

    sortByColumn(colNum) {
        if (!this.data) return;
        const key = ['symbol', 'name', 'category', 'revenue_pct', 'country'][colNum - 1];
        if (!key) return;

        if (this.sortCol === colNum) {
            this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
            this.sortCol = colNum;
            this.sortDir = 'asc';
        }

        const items = this.getActiveItems();
        items.sort((a, b) => {
            let va = a[key] || '';
            let vb = b[key] || '';
            if (typeof va === 'number' && typeof vb === 'number') {
                return this.sortDir === 'asc' ? va - vb : vb - va;
            }
            va = String(va).toLowerCase();
            vb = String(vb).toLowerCase();
            return this.sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
        });

        this.renderTable(this.activePanel, items);
        this.selectedRow = 0;
        this.updateRowSelection();

        // Update sort indicator
        const tableId = this.activePanel === 'suppliers' ? 'table-suppliers' : 'table-customers';
        document.querySelectorAll(`#${tableId} th`).forEach(th => {
            th.classList.remove('sort-asc', 'sort-desc');
            if (parseInt(th.dataset.col) === colNum) {
                th.classList.add(this.sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
            }
        });
    },

    drillDown(symbol) {
        App.cmdInput.value = `SPLC ${symbol}`;
        App.loadSPLC(symbol);
    }
};
