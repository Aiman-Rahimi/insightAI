// js/data.js — CSV parsing, validation, analysis

window.AppData = {
  raw: [],          // parsed rows: [{date, product, sales}]
  headers: [],      // original CSV headers
  fileName: '',
  fileSize: 0,
};

/** Parse a CSV file using PapaParse, return Promise<rows> */
window.parseCSV = function(file) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false, // we handle types manually
      complete: (result) => {
        if (result.errors.length && result.data.length === 0) {
          reject(new Error('Could not parse CSV. Check the file format.'));
          return;
        }
        resolve(result);
      },
      error: (err) => reject(err)
    });
  });
};

/** Auto-detect which header maps to date / product / sales */
window.detectColumns = function(headers) {
  const lower = headers.map(h => h.toLowerCase().trim());
  const find = (candidates) => {
    for (const c of candidates) {
      const idx = lower.findIndex(h => h.includes(c));
      if (idx !== -1) return headers[idx];
    }
    return headers[0] || '';
  };
  return {
    dateCol:    find(['date', 'time', 'period', 'month', 'day', 'week']),
    productCol: find(['product', 'item', 'name', 'category', 'sku', 'desc']),
    salesCol:   find(['sales', 'revenue', 'amount', 'value', 'total', 'price', 'income']),
  };
};

/** Parse a date string flexibly */
window.parseDate = function(str) {
  if (!str) return null;
  str = str.toString().trim();
  // ISO: 2024-01-05
  let d = new Date(str);
  if (!isNaN(d)) return d;
  // DD/MM/YYYY
  const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmy) {
    const [, day, month, year] = dmy;
    d = new Date(`${year.length === 2 ? '20'+year : year}-${month.padStart(2,'0')}-${day.padStart(2,'0')}`);
    if (!isNaN(d)) return d;
  }
  // Month name: Jan 2024 / January 2024
  const mname = str.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (mname) {
    d = new Date(`${mname[1]} 1 ${mname[2]}`);
    if (!isNaN(d)) return d;
  }
  return null;
};

/** Normalise raw Papa rows into [{date:Date, dateStr, product, sales}] */
window.normaliseRows = function(rows, dateCol, productCol, salesCol) {
  const out = [];
  for (const row of rows) {
    const rawDate    = row[dateCol]    || '';
    const rawProduct = row[productCol] || '';
    const rawSales   = row[salesCol]   || '0';

    const date = window.parseDate(rawDate);
    const product = rawProduct.toString().trim();
    const salesNum = parseFloat(rawSales.toString().replace(/[^0-9.\-]/g, ''));

    if (!product || isNaN(salesNum)) continue;
    out.push({
      date: date || new Date(0),
      dateStr: rawDate.toString().trim(),
      product,
      sales: salesNum,
    });
  }
  return out;
};

/** Core analytics — returns a rich summary object */
window.analyseData = function(rows, currency) {
  if (!rows || rows.length === 0) return null;

  const totalRevenue = rows.reduce((s, r) => s + r.sales, 0);
  const totalTxn = rows.length;

  // By product
  const productMap = {};
  for (const r of rows) {
    if (!productMap[r.product]) productMap[r.product] = { sales: 0, txn: 0, monthly: {} };
    productMap[r.product].sales += r.sales;
    productMap[r.product].txn   += 1;
    // monthly breakdown
    const key = r.date.getFullYear() + '-' + String(r.date.getMonth() + 1).padStart(2, '0');
    productMap[r.product].monthly[key] = (productMap[r.product].monthly[key] || 0) + r.sales;
  }

  const products = Object.entries(productMap)
    .map(([name, d]) => ({
      name,
      total: d.sales,
      txn: d.txn,
      avg: d.sales / d.txn,
      share: (d.sales / totalRevenue) * 100,
      monthly: d.monthly,
    }))
    .sort((a, b) => b.total - a.total);

  // By month (all products combined)
  const monthMap = {};
  for (const r of rows) {
    if (r.date.getTime() === 0) continue;
    const key = r.date.getFullYear() + '-' + String(r.date.getMonth() + 1).padStart(2, '0');
    monthMap[key] = (monthMap[key] || 0) + r.sales;
  }
  const months = Object.entries(monthMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => {
      const [y, m] = key.split('-');
      const label = new Date(+y, +m - 1, 1)
        .toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      return { key, label, value: val };
    });

  // Date range
  const validDates = rows.filter(r => r.date.getTime() !== 0).map(r => r.date);
  const minDate = validDates.length ? new Date(Math.min(...validDates)) : null;
  const maxDate = validDates.length ? new Date(Math.max(...validDates)) : null;

  // MoM growth (last two months)
  let momGrowth = null;
  if (months.length >= 2) {
    const prev = months[months.length - 2].value;
    const curr = months[months.length - 1].value;
    momGrowth = prev > 0 ? ((curr - prev) / prev) * 100 : null;
  }

  // Best month
  const bestMonth = months.length ? months.reduce((a, b) => b.value > a.value ? b : a) : null;

  // Trend direction (linear regression slope on monthly values)
  let trendDir = 'stable';
  if (months.length >= 3) {
    const n = months.length;
    const xs = months.map((_, i) => i);
    const ys = months.map(m => m.value);
    const sumX = xs.reduce((a, b) => a + b, 0);
    const sumY = ys.reduce((a, b) => a + b, 0);
    const sumXY = xs.reduce((a, x, i) => a + x * ys[i], 0);
    const sumX2 = xs.reduce((a, x) => a + x * x, 0);
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const avg = sumY / n;
    const pctSlope = avg > 0 ? (slope / avg) * 100 : 0;
    if (pctSlope > 3)  trendDir = 'growing';
    if (pctSlope < -3) trendDir = 'declining';
  }

  return {
    totalRevenue,
    totalTxn,
    products,
    months,
    minDate,
    maxDate,
    topProduct: products[0] || null,
    momGrowth,
    bestMonth,
    trendDir,
    avgPerTxn: totalRevenue / totalTxn,
    uniqueProducts: products.length,
  };
};

/** Filter rows by product and/or quarter */
window.filterRows = function(rows, product, period) {
  return rows.filter(row => {
    if (product !== 'all' && row.product !== product) return false;
    if (period !== 'all') {
      const m = row.date.getMonth(); // 0-indexed
      if (period === 'q1' && !(m >= 0 && m <= 2)) return false;
      if (period === 'q2' && !(m >= 3 && m <= 5)) return false;
      if (period === 'q3' && !(m >= 6 && m <= 8)) return false;
      if (period === 'q4' && !(m >= 9 && m <= 11)) return false;
    }
    return true;
  });
};

/** Generate sample CSV data */
window.generateSampleCSV = function() {
  const products = ['Widget Alpha', 'Widget Beta', 'Widget Gamma', 'Premium Kit'];
  const rows = ['Date,Product,Sales'];
  const now = new Date(2024, 0, 1);
  for (let m = 0; m < 6; m++) {
    for (let p of products) {
      const base = p === 'Widget Alpha' ? 5200 : p === 'Widget Beta' ? 3800 : p === 'Widget Gamma' ? 2600 : 4100;
      const growth = 1 + (m * 0.04);
      const entries = Math.floor(Math.random() * 6) + 4;
      for (let e = 0; e < entries; e++) {
        const d = new Date(2024, m, Math.floor(Math.random() * 26) + 1);
        const val = Math.round((base / entries) * growth * (0.85 + Math.random() * 0.3));
        rows.push(`${d.toISOString().slice(0,10)},${p},${val}`);
      }
    }
  }
  return rows.join('\n');
};
