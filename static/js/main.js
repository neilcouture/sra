/* ── SRA Terminal - Main Controller ── */

const App = {
    currentView: 'home',
    currentSymbol: null,
    commandHistory: [],
    historyIndex: -1,
    // Navigation history (back/forward)
    navHistory: [],
    navIndex: -1,
    _navigating: false, // flag to avoid pushing state during back/forward

    init() {
        this.cmdInput = document.getElementById('cmd-input');
        this.bindEvents();
        this.cmdInput.focus();

        // Handle browser back/forward buttons
        window.addEventListener('popstate', (e) => {
            if (e.state) {
                this._navigating = true;
                this._restoreState(e.state);
                this._navigating = false;
            } else {
                this._navigating = true;
                this.showView('home');
                this.cmdInput.value = '';
                this._navigating = false;
            }
        });

        // Push initial home state
        history.replaceState({ view: 'home', symbol: null }, '', '/');
    },

    bindEvents() {
        // Command bar
        this.cmdInput.addEventListener('keydown', (e) => this.onCmdKey(e));

        // Global keyboard
        document.addEventListener('keydown', (e) => this.onGlobalKey(e));

        // Clickable examples
        document.querySelectorAll('.example-cmd').forEach(el => {
            el.addEventListener('click', () => {
                this.cmdInput.value = el.dataset.cmd;
                this.cmdInput.focus();
                this.executeCommand(el.dataset.cmd);
            });
        });
    },

    // ── Navigation history ──

    _pushNav(view, symbol) {
        if (this._navigating) return;
        const state = { view, symbol };
        const url = view === 'home' ? '/' : `/#${view}/${symbol}`;
        history.pushState(state, '', url);
    },

    async _restoreState(state) {
        if (!state) return;
        if (state.view === 'splc' && state.symbol) {
            await this.loadSPLC(state.symbol);
        } else if (state.view === 'rels' && state.symbol) {
            await this.loadRELS(state.symbol);
        } else {
            this.showView('home');
            this.cmdInput.value = '';
        }
    },

    goBack() {
        history.back();
    },

    goForward() {
        history.forward();
    },

    onGlobalKey(e) {
        const tag = document.activeElement.tagName;
        const inInput = tag === 'INPUT' || tag === 'TEXTAREA';

        // F1 - Help
        if (e.key === 'F1') {
            e.preventDefault();
            this.toggleHelp();
            return;
        }

        // Alt+Left / Alt+Right for back/forward (standard browser shortcuts)
        if (e.altKey && e.key === 'ArrowLeft') {
            e.preventDefault();
            this.goBack();
            return;
        }
        if (e.altKey && e.key === 'ArrowRight') {
            e.preventDefault();
            this.goForward();
            return;
        }

        // Backspace when not in input = go back
        if (e.key === 'Backspace' && !inInput) {
            e.preventDefault();
            this.goBack();
            return;
        }

        // Escape
        if (e.key === 'Escape') {
            e.preventDefault();
            const helpOverlay = document.getElementById('help-overlay');
            if (!helpOverlay.classList.contains('hidden')) {
                helpOverlay.classList.add('hidden');
                return;
            }
            if (this.currentView !== 'home') {
                this.showView('home');
                this._pushNav('home', null);
            }
            this.cmdInput.value = '';
            this.cmdInput.focus();
            return;
        }

        // / to focus command bar (only if not already in input)
        if (e.key === '/' && !inInput) {
            e.preventDefault();
            this.cmdInput.focus();
            this.cmdInput.select();
            return;
        }

        // Delegate to view-specific handler
        if (!inInput) {
            if (this.currentView === 'splc') {
                SPLC.onKey(e);
            } else if (this.currentView === 'rels') {
                RELS.onKey(e);
            }
        }
    },

    onCmdKey(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            const cmd = this.cmdInput.value.trim();
            if (cmd) {
                this.commandHistory.unshift(cmd);
                if (this.commandHistory.length > 50) this.commandHistory.pop();
                this.historyIndex = -1;
                this.executeCommand(cmd);
            }
            return;
        }

        if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (this.historyIndex < this.commandHistory.length - 1) {
                this.historyIndex++;
                this.cmdInput.value = this.commandHistory[this.historyIndex];
            }
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (this.historyIndex > 0) {
                this.historyIndex--;
                this.cmdInput.value = this.commandHistory[this.historyIndex];
            } else {
                this.historyIndex = -1;
                this.cmdInput.value = '';
            }
            return;
        }

        // Tab in command bar: blur to let view handle navigation
        if (e.key === 'Tab' && this.currentView !== 'home') {
            e.preventDefault();
            this.cmdInput.blur();
            if (this.currentView === 'splc') SPLC.onKey(e);
            if (this.currentView === 'rels') RELS.onKey(e);
            return;
        }
    },

    executeCommand(raw) {
        const parts = raw.toUpperCase().split(/\s+/);
        const cmd = parts[0];
        const arg = parts[1];

        if (cmd === 'SPLC' && arg) {
            this.loadSPLC(arg);
        } else if (cmd === 'RELS' && arg) {
            this.loadRELS(arg);
        } else if (/^[A-Z]{1,5}$/.test(cmd) && !arg) {
            // Bare ticker -> default to SPLC
            this.loadSPLC(cmd);
        } else {
            this.setStatus('Unknown command. Try: SPLC AAPL, RELS MSFT', 'error');
        }
    },

    async loadSPLC(symbol) {
        this.showView('splc');
        this.currentSymbol = symbol;
        this.updateTopBar(symbol, 'SPLC');
        this._pushNav('splc', symbol);
        this.setStatus(`Loading supply chain for ${symbol}...`);

        document.getElementById('splc-header').innerHTML =
            '<div class="loading">Loading ' + symbol + ' supply chain data...</div>';

        try {
            const res = await fetch(`/api/splc/${symbol}`);
            if (!res.ok) throw new Error('API error');
            const data = await res.json();
            SPLC.render(data);
            this.setStatus(`SPLC ${symbol} loaded`);
        } catch (err) {
            document.getElementById('splc-header').innerHTML =
                `<span style="color:var(--red)">Error loading ${symbol}: ${err.message}</span>`;
            this.setStatus('Error', 'error');
        }
    },

    async loadRELS(symbol) {
        this.showView('rels');
        this.currentSymbol = symbol;
        this.updateTopBar(symbol, 'RELS');
        this._pushNav('rels', symbol);
        this.setStatus(`Loading relationships for ${symbol}...`);

        document.getElementById('rels-header').innerHTML =
            '<div class="loading">Loading ' + symbol + ' relationship data...</div>';

        try {
            const res = await fetch(`/api/rels/${symbol}`);
            if (!res.ok) throw new Error('API error');
            const data = await res.json();
            RELS.render(data);
            this.setStatus(`RELS ${symbol} loaded`);
        } catch (err) {
            document.getElementById('rels-header').innerHTML =
                `<span style="color:var(--red)">Error loading ${symbol}: ${err.message}</span>`;
            this.setStatus('Error', 'error');
        }
    },

    showView(name) {
        this.currentView = name;
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(`view-${name}`).classList.add('active');
        if (name === 'home') {
            this.updateTopBar(null, 'HOME');
        }
    },

    updateTopBar(symbol, view) {
        const compEl = document.getElementById('topbar-company');
        const viewEl = document.getElementById('topbar-view');
        compEl.textContent = symbol || 'No Security Selected';
        viewEl.textContent = view;
    },

    setStatus(msg, type) {
        const el = document.getElementById('status-left');
        el.textContent = msg;
        el.style.color = type === 'error' ? 'var(--red)' : 'var(--green)';
    },

    toggleHelp() {
        const el = document.getElementById('help-overlay');
        el.classList.toggle('hidden');
    },

    formatMarketCap(n) {
        if (!n) return 'N/A';
        if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
        if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
        if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
        return `$${n.toLocaleString()}`;
    },

    formatNumber(n) {
        if (!n) return '—';
        return n.toLocaleString();
    }
};

document.addEventListener('DOMContentLoaded', () => App.init());
