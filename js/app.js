// js/app.js — Main application controller
// Wires all modules together: routing, upload, configure, report rendering

(function() {
  'use strict';

  // ─── State ────────────────────────────────────────────────
  let state = {
    step: 'upload',
    parsedResult: null,   // raw PapaParse result
    normRows: [],         // normalised rows
    analysis: null,       // computed analytics
    columns: { dateCol: 'Date', productCol: 'Product', salesCol: 'Sales' },
    currentSort: 'value',
    currentLine: 'all',
    filterProduct: 'all',
    filterPeriod: 'all',
    tableSortCol: 'total',
    tableSortDir: 'desc',
  };

  // ─── Navigation ───────────────────────────────────────────
  function showView(name) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById('view' + name.charAt(0).toUpperCase() + name.slice(1)).classList.add('active');

    // Update step indicators
    const steps = ['upload', 'configure', 'report'];
    const idx = steps.indexOf(name);
    document.querySelectorAll('.step').forEach((el, i) => {
      el.classList.remove('active', 'done');
      if (i < idx) el.classList.add('done');
      if (i === idx) el.classList.add('active');
    });

    state.step = name;
    window.scrollTo(0, 0);
  }

  // ─── Toast ────────────────────────────────────────────────
  window.showToast = function(msg, type = 'info', duration = 3000) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = {
      success: '✓', error: '✕', info: 'ℹ'
    };
    toast.innerHTML = `<span>${icons[type] || ''}</span> ${msg}`;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateY(8px)'; toast.style.transition = 'all .3s'; }, duration - 300);
    setTimeout(() => toast.remove(), duration);
  };

  // ─── Theme ────────────────────────────────────────────────
  function initTheme() {
    const saved = localStorage.getItem('theme') || 'light';
    applyTheme(saved);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    document.getElementById('themeIconSun').style.display  = theme === 'dark' ? 'none' : '';
    document.getElementById('themeIconMoon').style.display = theme === 'dark' ? '' : 'none';
    localStorage.setItem('theme', theme);
    window.Charts.updateTheme();
  }

  document.getElementById('themeToggle').addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  // ─── Currency picker ──────────────────────────────────────
  function buildCurrencyGrid(filter = '') {
    const grid = document.getElementById('currencyGrid');
    const list = filter
      ? window.CURRENCIES.filter(c =>
          c.code.toLowerCase().includes(filter.toLowerCase()) ||
          c.name.toLowerCase().includes(filter.toLowerCase()) ||
          c.symbol.toLowerCase().includes(filter.toLowerCase())
        )
      : window.CURRENCIES.filter(c => c.major);

    grid.innerHTML = list.slice(0, 20).map(c => `
      <button class="currency-btn ${c.code === window.AppCurrency.code ? 'active' : ''}"
        data-code="${c.code}" title="${c.name}">
        <span class="currency-symbol">${c.symbol}</span>
        <span class="currency-code">${c.code}</span>
        <span class="currency-name">${c.name.length > 16 ? c.name.slice(0,14)+'…' : c.name}</span>
      </button>
    `).join('');

    grid.querySelectorAll('.currency-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.code;
        window.AppCurrency = window.CURRENCIES.find(c => c.code === code);
        buildCurrencyGrid(filter);
        updateSelectedCurrencyDisplay();
      });
    });
  }

  function updateSelectedCurrencyDisplay() {
    const el = document.getElementById('selectedCurrencyDisplay');
    if (el && window.AppCurrency) {
      el.textContent = `${window.AppCurrency.name} (${window.AppCurrency.code}) — symbol: ${window.AppCurrency.symbol}`;
    }
  }

  document.getElementById('currencySearch').addEventListener('input', (e) => {
    buildCurrencyGrid(e.target.value);
  });

  document.getElementById('applyCustomCurrency').addEventListener('click', () => {
    const sym = document.getElementById('customSymbol').value.trim();
    const code = document.getElementById('customCode').value.trim().toUpperCase();
    if (!sym || !code) { showToast('Enter both symbol and code.', 'error'); return; }
    window.AppCurrency = { symbol: sym, code, name: `Custom (${code})`, major: false };
    buildCurrencyGrid();
    updateSelectedCurrencyDisplay();
    showToast(`Currency set to ${sym} (${code})`, 'success');
  });

  // ─── Upload / File handling ───────────────────────────────
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');

  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  });
  dropZone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });

  document.getElementById('loadSampleBtn').addEventListener('click', () => {
    const csvText = window.generateSampleCSV();
    const blob = new Blob([csvText], { type: 'text/csv' });
    const file = new File([blob], 'SampleSalesData.csv', { type: 'text/csv' });
    handleFile(file);
  });

  async function handleFile(file) {
    if (!file.name.endsWith('.csv')) { showToast('Please upload a .csv file.', 'error'); return; }
    if (file.size > 52_428_800) { showToast('File too large (max 50 MB).', 'error'); return; }

    try {
      const result = await window.parseCSV(file);
      if (!result.data || result.data.length === 0) { showToast('CSV is empty or unreadable.', 'error'); return; }

      window.AppData.raw = result.data;
      window.AppData.headers = result.meta.fields || [];
      window.AppData.fileName = file.name;
      window.AppData.fileSize = file.size;

      // Auto-detect columns
      state.columns = window.detectColumns(window.AppData.headers);

      populateConfigureView();
      showView('configure');
    } catch (err) {
      showToast('Failed to parse CSV: ' + err.message, 'error');
    }
  }

  // ─── Configure view ───────────────────────────────────────
  function populateConfigureView() {
    const { fileName, fileSize, headers, raw } = window.AppData;
    const { dateCol, productCol, salesCol } = state.columns;

    // File info
    document.getElementById('fileName').textContent = fileName;
    document.getElementById('fileStats').textContent =
      `${(fileSize / 1024).toFixed(1)} KB · ${raw.length} rows · ${headers.length} columns`;

    // Column selectors
    const selectors = { mapDate: dateCol, mapProduct: productCol, mapSales: salesCol };
    Object.entries(selectors).forEach(([id, val]) => {
      const sel = document.getElementById(id);
      sel.innerHTML = headers.map(h => `<option value="${h}" ${h === val ? 'selected' : ''}>${h}</option>`).join('');
    });

    // Currency grid
    buildCurrencyGrid();
    updateSelectedCurrencyDisplay();

    // Quick stats preview
    const tempRows = window.normaliseRows(raw, dateCol, productCol, salesCol);
    const dates = tempRows.filter(r => r.date.getTime() > 0).map(r => r.date);
    const prods = new Set(tempRows.map(r => r.product));

    document.getElementById('dateFrom').textContent =
      dates.length ? new Date(Math.min(...dates)).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—';
    document.getElementById('dateTo').textContent =
      dates.length ? new Date(Math.max(...dates)).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—';
    document.getElementById('productCount').textContent = prods.size;
    document.getElementById('rowCount').textContent = raw.length;

    // Data preview
    buildPreviewTable(raw.slice(0, 8), headers);
  }

  function buildPreviewTable(rows, headers) {
    const table = document.getElementById('previewTable');
    const shownHeaders = headers.slice(0, 6);
    table.innerHTML = `
      <thead><tr>${shownHeaders.map(h => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr>${shownHeaders.map(h => `<td>${r[h] ?? ''}</td>`).join('')}</tr>`).join('')}</tbody>
    `;
  }

  // Column mapping changes → refresh preview stats
  ['mapDate','mapProduct','mapSales'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
      state.columns.dateCol    = document.getElementById('mapDate').value;
      state.columns.productCol = document.getElementById('mapProduct').value;
      state.columns.salesCol   = document.getElementById('mapSales').value;

      const tempRows = window.normaliseRows(window.AppData.raw, state.columns.dateCol, state.columns.productCol, state.columns.salesCol);
      const dates = tempRows.filter(r => r.date.getTime() > 0).map(r => r.date);
      const prods = new Set(tempRows.map(r => r.product));
      document.getElementById('dateFrom').textContent =
        dates.length ? new Date(Math.min(...dates)).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—';
      document.getElementById('dateTo').textContent =
        dates.length ? new Date(Math.max(...dates)).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—';
      document.getElementById('productCount').textContent = prods.size;
    });
  });

  // ─── Generate report ──────────────────────────────────────
  document.getElementById('generateBtn').addEventListener('click', generateReport);

  function generateReport() {
    const { dateCol, productCol, salesCol } = state.columns;
    const rows = window.normaliseRows(window.AppData.raw, dateCol, productCol, salesCol);

    if (rows.length === 0) { showToast('No valid rows found. Check column mapping.', 'error'); return; }

    state.normRows = rows;
    state.filterProduct = 'all';
    state.filterPeriod = 'all';
    state.analysis = window.analyseData(rows, window.AppCurrency);

    window.Charts.destroyAll();
    renderReport(state.analysis);
    showView('report');
  }

  // ─── Report rendering ─────────────────────────────────────
  function renderReport(analysis) {
    const cur = window.AppCurrency;
    const fmt = (v, c) => window.formatCurrency(v, cur, c);

    // Toolbar meta
    document.getElementById('reportTitle').textContent = window.AppData.fileName.replace('.csv', '') || 'Sales Report';
    document.getElementById('reportMeta').textContent =
      `${analysis.totalTxn} transactions · ${cur.symbol} ${cur.code}`;

    // KPI cards
    const kpiRow = document.getElementById('kpiRow');
    const momBadge = analysis.momGrowth !== null
      ? `<span class="kpi-badge ${analysis.momGrowth >= 0 ? 'up' : 'down'}">${analysis.momGrowth >= 0 ? '↑' : '↓'} ${Math.abs(analysis.momGrowth).toFixed(1)}% MoM</span>`
      : '';
    kpiRow.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Total Revenue</div>
        <div class="kpi-value">${fmt(analysis.totalRevenue, true)}</div>
        <div>${momBadge || `<span class="kpi-sub">${analysis.months.length} month${analysis.months.length !== 1 ? 's' : ''}</span>`}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Top Product</div>
        <div class="kpi-value" style="font-size:18px;margin-top:4px">${analysis.topProduct?.name || '—'}</div>
        <div class="kpi-sub">${analysis.topProduct ? fmt(analysis.topProduct.total, true) + ' · ' + analysis.topProduct.share.toFixed(1) + '%' : ''}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Transactions</div>
        <div class="kpi-value">${analysis.totalTxn.toLocaleString()}</div>
        <div class="kpi-sub">Avg ${fmt(analysis.avgPerTxn)} / txn</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Trend</div>
        <div class="kpi-value" style="font-size:18px;margin-top:4px;text-transform:capitalize">${analysis.trendDir}</div>
        <div class="kpi-sub">${analysis.months.length >= 2 ? 'Based on monthly data' : 'Insufficient monthly data'}</div>
      </div>
    `;

    // Chart visibility
    document.getElementById('barChartCard').style.display  = document.getElementById('showBar').checked  ? '' : 'none';
    document.getElementById('pieChartCard').style.display  = document.getElementById('showPie').checked  ? '' : 'none';
    document.getElementById('lineChartCard').style.display = document.getElementById('showLine').checked ? '' : 'none';
    document.getElementById('summaryCard').style.display   = document.getElementById('showSummary').checked ? '' : 'none';

    // Render charts
    if (document.getElementById('showBar').checked)  window.Charts.renderBar(analysis, state.currentSort);
    if (document.getElementById('showLine').checked) window.Charts.renderLine(analysis, state.currentLine);
    if (document.getElementById('showPie').checked)  window.Charts.renderPie(analysis);

    // Line chart pills
    const linePills = document.getElementById('linePills');
    linePills.innerHTML = `<button class="pill ${state.currentLine === 'all' ? 'active' : ''}" data-line="all">All products</button>`;
    analysis.products.slice(0, 5).forEach(p => {
      linePills.innerHTML += `<button class="pill ${state.currentLine === p.name ? 'active' : ''}" data-line="${p.name}">${p.name}</button>`;
    });
    linePills.querySelectorAll('.pill').forEach(pill => {
      pill.addEventListener('click', () => {
        state.currentLine = pill.dataset.line;
        linePills.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        window.Charts.renderLine(analysis, state.currentLine);
      });
    });

    // Bar sort pills
    document.querySelectorAll('#barSortPills .pill').forEach(pill => {
      pill.addEventListener('click', () => {
        state.currentSort = pill.dataset.sort;
        document.querySelectorAll('#barSortPills .pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        window.Charts.renderBar(analysis, state.currentSort);
      });
    });

    // Filter dropdowns
    const filterProd = document.getElementById('filterProduct');
    filterProd.innerHTML = '<option value="all">All products</option>';
    analysis.products.forEach(p => {
      filterProd.innerHTML += `<option value="${p.name}">${p.name}</option>`;
    });

    // Summary
    if (document.getElementById('showSummary').checked) {
      renderSummary(analysis);
    }

    // Data table
    renderDataTable(analysis.products, '');
  }

  function renderSummary(analysis) {
    const loading = document.getElementById('summaryLoading');
    const text = document.getElementById('summaryText');
    const chips = document.getElementById('insightChips');

    loading.style.display = 'flex';
    text.style.display = 'none';
    chips.style.display = 'none';

    // Simulate brief thinking delay for UX
    setTimeout(() => {
      const html = window.generateSummary(analysis, window.AppCurrency);
      text.innerHTML = html;
      loading.style.display = 'none';
      text.style.display = '';

      // Insight chips
      const chipData = window.generateInsightChips(analysis, window.AppCurrency);
      if (chipData.length) {
        chips.innerHTML = chipData.map(c =>
          `<span class="insight-chip ${c.type}">${c.label}</span>`
        ).join('');
        chips.style.display = 'flex';
      }
    }, 900);
  }

  function renderDataTable(products, searchQuery) {
    const tbody = document.getElementById('dataTableBody');
    const totalRevenue = products.reduce((s, p) => s + p.total, 0);
    const fmt = (v) => window.formatCurrency(v, window.AppCurrency);

    let filtered = products;
    if (searchQuery) {
      filtered = products.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()));
    }

    // Sort
    filtered = [...filtered].sort((a, b) => {
      const dir = state.tableSortDir === 'asc' ? 1 : -1;
      const colMap = { product: 'name', total: 'total', txn: 'txn', avg: 'avg' };
      const col = colMap[state.tableSortCol] || 'total';
      if (a[col] < b[col]) return -dir;
      if (a[col] > b[col]) return dir;
      return 0;
    });

    tbody.innerHTML = filtered.map(p => {
      const sharePct = (p.total / totalRevenue * 100).toFixed(1);
      // Mini spark: monthly bars (last 6 months)
      const months = Object.values(p.monthly || {}).slice(-6);
      const maxM = Math.max(...months, 1);
      const spark = months.map(v => `<div class="trend-bar" style="height:${Math.max(3,Math.round((v/maxM)*18))}px" title="${fmt(v)}"></div>`).join('');

      return `<tr>
        <td><strong>${p.name}</strong></td>
        <td class="mono">${fmt(p.total)}</td>
        <td class="mono">${p.txn}</td>
        <td class="mono">${fmt(p.avg)}</td>
        <td>
          <div class="share-bar-wrap">
            <div class="share-bar"><div class="share-bar-fill" style="width:${sharePct}%"></div></div>
            <span class="share-pct">${sharePct}%</span>
          </div>
        </td>
        <td><div class="trend-spark">${spark}</div></td>
      </tr>`;
    }).join('');

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text3);padding:24px">No matching products</td></tr>`;
    }
  }

  // ─── Filters ──────────────────────────────────────────────
  document.getElementById('filterProduct').addEventListener('change', applyFilters);
  document.getElementById('filterPeriod').addEventListener('change', applyFilters);

  function applyFilters() {
    state.filterProduct = document.getElementById('filterProduct').value;
    state.filterPeriod  = document.getElementById('filterPeriod').value;
    const filtered = window.filterRows(state.normRows, state.filterProduct, state.filterPeriod);
    if (filtered.length === 0) { showToast('No data in selected filter range.', 'error'); return; }
    state.analysis = window.analyseData(filtered, window.AppCurrency);
    window.Charts.destroyAll();
    renderReport(state.analysis);
  }

  // Table search
  document.getElementById('tableSearch').addEventListener('input', (e) => {
    if (state.analysis) renderDataTable(state.analysis.products, e.target.value);
  });

  // Table sorting
  document.querySelectorAll('.data-table th.sortable').forEach(th => {
    th.addEventListener('click', () => {
      const col = th.dataset.col;
      if (state.tableSortCol === col) {
        state.tableSortDir = state.tableSortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.tableSortCol = col;
        state.tableSortDir = 'desc';
      }
      document.querySelectorAll('.data-table th .sort-icon').forEach(s => s.textContent = '↕');
      th.querySelector('.sort-icon').textContent = state.tableSortDir === 'desc' ? '↓' : '↑';
      if (state.analysis) renderDataTable(state.analysis.products, document.getElementById('tableSearch').value);
    });
  });

  // ─── Regenerate summary ───────────────────────────────────
  document.getElementById('regenerateSummary').addEventListener('click', () => {
    if (state.analysis) renderSummary(state.analysis);
  });

  // ─── Export ───────────────────────────────────────────────
  document.getElementById('exportPDF').addEventListener('click', () => {
    window.ExportManager.exportPDF(state.analysis, window.AppCurrency);
  });
  document.getElementById('exportCSV').addEventListener('click', () => {
    window.ExportManager.exportCSV(state.analysis, window.AppCurrency);
  });

  // ─── Navigation buttons ───────────────────────────────────
  document.getElementById('backToUpload').addEventListener('click', () => showView('upload'));
  document.getElementById('backToConfigure').addEventListener('click', () => showView('configure'));

  // ─── Init ─────────────────────────────────────────────────
  initTheme();
  buildCurrencyGrid();

})();
