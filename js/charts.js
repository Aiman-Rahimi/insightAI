// js/charts.js — Chart.js rendering (bar, line, pie)

window.Charts = (function() {
  const PALETTE = [
    '#2563EB','#7C3AED','#0891B2','#059669',
    '#D97706','#DC2626','#DB2777','#0284C7',
    '#6D28D9','#065F46','#92400E','#9F1239'
  ];

  let barInstance = null;
  let lineInstance = null;
  let pieInstance = null;

  function isDark() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }

  function gridColor() { return isDark() ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'; }
  function tickColor() { return isDark() ? '#64748B' : '#94A3B8'; }
  function legendColor() { return isDark() ? '#94A3B8' : '#64748B'; }

  function baseOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 500, easing: 'easeInOutQuart' },
      plugins: {
        legend: { labels: { color: legendColor(), font: { family: "'DM Sans', sans-serif", size: 12 }, boxWidth: 12, padding: 14 } },
        tooltip: {
          backgroundColor: isDark() ? '#1A2744' : '#0F172A',
          titleColor: '#F1F5F9', bodyColor: '#94A3B8',
          padding: 10, cornerRadius: 8,
          titleFont: { family: "'DM Sans', sans-serif", size: 13, weight: '600' },
          bodyFont: { family: "'DM Mono', monospace", size: 12 },
        }
      }
    };
  }

  /** Render / update bar chart */
  function renderBar(analysis, sortMode) {
    const canvas = document.getElementById('barChart');
    if (!canvas) return;

    let prods = [...analysis.products];
    if (sortMode === 'az') prods.sort((a, b) => a.name.localeCompare(b.name));

    const labels = prods.map(p => p.name);
    const values = prods.map(p => p.total);
    const colors = prods.map((_, i) => PALETTE[i % PALETTE.length]);

    const opts = {
      ...baseOptions(),
      plugins: {
        ...baseOptions().plugins,
        legend: { display: false },
        tooltip: {
          ...baseOptions().plugins.tooltip,
          callbacks: {
            label: (ctx) => ` ${window.formatCurrency(ctx.parsed.y)}`
          }
        }
      },
      scales: {
        x: {
          ticks: { color: tickColor(), font: { family: "'DM Sans', sans-serif", size: 11 }, maxRotation: 30 },
          grid: { display: false }
        },
        y: {
          ticks: {
            color: tickColor(), font: { family: "'DM Mono', monospace", size: 11 },
            callback: v => window.formatCurrency(v, null, true)
          },
          grid: { color: gridColor() },
          border: { display: false }
        }
      }
    };

    if (barInstance) {
      barInstance.data.labels = labels;
      barInstance.data.datasets[0].data = values;
      barInstance.data.datasets[0].backgroundColor = colors;
      barInstance.update();
    } else {
      barInstance = new Chart(canvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            data: values,
            backgroundColor: colors,
            borderRadius: 5,
            borderSkipped: false,
          }]
        },
        options: opts
      });
    }
  }

  /** Render / update line chart. lineKey: 'all' or product name */
  function renderLine(analysis, lineKey) {
    const canvas = document.getElementById('lineChart');
    if (!canvas) return;

    const labels = analysis.months.map(m => m.label);
    let datasets = [];

    if (lineKey === 'all') {
      datasets = [{
        label: 'All products',
        data: analysis.months.map(m => m.value),
        borderColor: PALETTE[0],
        backgroundColor: PALETTE[0] + '18',
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5,
        fill: true,
        tension: 0.4,
      }];
    } else {
      const prod = analysis.products.find(p => p.name === lineKey);
      if (prod) {
        datasets = [{
          label: prod.name,
          data: analysis.months.map(m => prod.monthly[m.key] || 0),
          borderColor: PALETTE[analysis.products.indexOf(prod) % PALETTE.length],
          backgroundColor: (PALETTE[analysis.products.indexOf(prod) % PALETTE.length]) + '18',
          borderWidth: 2,
          pointRadius: 3,
          pointHoverRadius: 5,
          fill: true,
          tension: 0.4,
        }];
      }
    }

    const opts = {
      ...baseOptions(),
      plugins: {
        ...baseOptions().plugins,
        legend: { display: false },
        tooltip: {
          ...baseOptions().plugins.tooltip,
          callbacks: { label: (ctx) => ` ${window.formatCurrency(ctx.parsed.y)}` }
        }
      },
      scales: {
        x: {
          ticks: { color: tickColor(), font: { family: "'DM Sans', sans-serif", size: 11 } },
          grid: { display: false }
        },
        y: {
          ticks: {
            color: tickColor(), font: { family: "'DM Mono', monospace", size: 11 },
            callback: v => window.formatCurrency(v, null, true)
          },
          grid: { color: gridColor() },
          border: { display: false }
        }
      }
    };

    if (lineInstance) {
      lineInstance.data.labels = labels;
      lineInstance.data.datasets = datasets;
      lineInstance.update();
    } else {
      lineInstance = new Chart(canvas, { type: 'line', data: { labels, datasets }, options: opts });
    }
  }

  /** Render pie chart */
  function renderPie(analysis) {
    const canvas = document.getElementById('pieChart');
    if (!canvas) return;

    const prods = analysis.products.slice(0, 8); // max 8 slices
    const labels = prods.map(p => p.name);
    const values = prods.map(p => p.total);
    const colors = prods.map((_, i) => PALETTE[i % PALETTE.length]);

    const opts = {
      ...baseOptions(),
      plugins: {
        ...baseOptions().plugins,
        legend: {
          position: 'bottom',
          labels: { color: legendColor(), font: { family: "'DM Sans', sans-serif", size: 11 }, boxWidth: 10, padding: 10 }
        },
        tooltip: {
          ...baseOptions().plugins.tooltip,
          callbacks: {
            label: (ctx) => {
              const pct = (ctx.parsed / values.reduce((a,b) => a+b,0) * 100).toFixed(1);
              return ` ${window.formatCurrency(ctx.parsed)} (${pct}%)`;
            }
          }
        }
      }
    };

    if (pieInstance) {
      pieInstance.data.labels = labels;
      pieInstance.data.datasets[0].data = values;
      pieInstance.data.datasets[0].backgroundColor = colors;
      pieInstance.update();
    } else {
      pieInstance = new Chart(canvas, {
        type: 'doughnut',
        data: { labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: 'transparent', hoverOffset: 6 }] },
        options: { ...opts, cutout: '60%' }
      });
    }
  }

  function destroyAll() {
    if (barInstance) { barInstance.destroy(); barInstance = null; }
    if (lineInstance) { lineInstance.destroy(); lineInstance = null; }
    if (pieInstance)  { pieInstance.destroy();  pieInstance = null; }
  }

  function updateTheme() {
    [barInstance, lineInstance, pieInstance].forEach(chart => {
      if (!chart) return;
      chart.options.scales?.x?.ticks && (chart.options.scales.x.ticks.color = tickColor());
      chart.options.scales?.y?.ticks && (chart.options.scales.y.ticks.color = tickColor());
      chart.options.scales?.x?.grid  && (chart.options.scales.x.grid.color  = gridColor());
      chart.options.scales?.y?.grid  && (chart.options.scales.y.grid.color  = gridColor());
      chart.options.plugins.legend.labels.color = legendColor();
      chart.update('none');
    });
  }

  return { renderBar, renderLine, renderPie, destroyAll, updateTheme };
})();
