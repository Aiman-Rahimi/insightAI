// js/summary.js — Generate human-readable executive summary
// Pure JS: no API key needed. Uses template-based NLG with data-driven insights.

window.generateSummary = function(analysis, currency) {
  if (!analysis) return 'No data available to summarise.';

  const cur = currency || window.AppCurrency;
  const fmt = (v, compact) => window.formatCurrency(v, cur, compact);

  const { totalRevenue, totalTxn, products, months, topProduct,
          momGrowth, bestMonth, trendDir, avgPerTxn, uniqueProducts, minDate, maxDate } = analysis;

  // Date range string
  const fmtDate = (d) => d ? d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : '—';
  const dateRange = (minDate && maxDate)
    ? `${fmtDate(minDate)} to ${fmtDate(maxDate)}`
    : 'the reporting period';

  // Top 2 products
  const top1 = products[0];
  const top2 = products[1];

  // Trend word
  const trendWord = { growing: 'upward', declining: 'downward', stable: 'stable' }[trendDir];

  // MoM string
  let momStr = '';
  if (momGrowth !== null) {
    const abs = Math.abs(momGrowth).toFixed(1);
    momStr = momGrowth >= 0
      ? `a month-over-month increase of <strong>${abs}%</strong>`
      : `a month-over-month decrease of <strong>${abs}%</strong>`;
  }

  const paras = [];

  // Para 1: Overview
  paras.push(
    `This report covers <strong>${dateRange}</strong>, analysing <strong>${totalTxn.toLocaleString()} transactions</strong> across ` +
    `<strong>${uniqueProducts} product${uniqueProducts !== 1 ? 's' : ''}</strong>. ` +
    `Total revenue for the period reached <strong>${fmt(totalRevenue)}</strong>, with an average transaction value of <strong>${fmt(avgPerTxn)}</strong>.`
  );

  // Para 2: Top performer
  if (top1) {
    let p2 = `<strong>${top1.name}</strong> was the top-performing product, generating <strong>${fmt(top1.total)}</strong> ` +
      `(${top1.share.toFixed(1)}% of total revenue) across <strong>${top1.txn} transaction${top1.txn !== 1 ? 's' : ''}</strong>.`;
    if (top2) {
      p2 += ` <strong>${top2.name}</strong> followed with <strong>${fmt(top2.total)}</strong> (${top2.share.toFixed(1)}%).`;
    }
    paras.push(p2);
  }

  // Para 3: Trend
  if (months.length >= 2) {
    let p3 = `Sales showed a <strong>${trendWord} trend</strong> over the period.`;
    if (bestMonth) {
      p3 += ` The strongest month was <strong>${bestMonth.label}</strong> with <strong>${fmt(bestMonth.value)}</strong> in revenue.`;
    }
    if (momStr) {
      p3 += ` The most recent period shows ${momStr} compared to the previous month.`;
    }
    paras.push(p3);
  }

  // Para 4: Recommendation
  const recs = [];
  if (trendDir === 'growing') {
    recs.push(`Revenue momentum is positive — consider increasing inventory and marketing spend for <strong>${top1?.name || 'top products'}</strong> ahead of the next period.`);
  } else if (trendDir === 'declining') {
    recs.push(`The declining trend warrants attention. Review pricing strategy and customer retention for <strong>${products[products.length - 1]?.name || 'underperforming products'}</strong>.`);
  } else {
    recs.push(`Revenue is stable. Identify seasonal patterns in the monthly breakdown to plan targeted promotions during historically slower periods.`);
  }
  if (top1 && top1.share > 50) {
    recs.push(` Revenue concentration is high — <strong>${top1.name}</strong> accounts for over half of total sales. Diversifying the product mix would reduce dependency risk.`);
  }
  paras.push(recs.join(''));

  return paras.map(p => `<p>${p}</p>`).join('');
};

/** Generate insight chips from analysis */
window.generateInsightChips = function(analysis, currency) {
  const cur = currency || window.AppCurrency;
  const fmt = (v, c) => window.formatCurrency(v, cur, c);
  const chips = [];

  if (!analysis) return chips;

  const { topProduct, trendDir, momGrowth, products, totalRevenue } = analysis;

  if (trendDir === 'growing') chips.push({ label: '↑ Revenue growing', type: 'positive' });
  if (trendDir === 'declining') chips.push({ label: '↓ Revenue declining', type: 'negative' });
  if (trendDir === 'stable') chips.push({ label: '→ Revenue stable', type: 'neutral' });

  if (momGrowth !== null) {
    const sign = momGrowth >= 0 ? '+' : '';
    const type = momGrowth >= 5 ? 'positive' : momGrowth < -5 ? 'negative' : 'neutral';
    chips.push({ label: `${sign}${momGrowth.toFixed(1)}% MoM`, type });
  }

  if (topProduct) chips.push({ label: `Top: ${topProduct.name} (${topProduct.share.toFixed(0)}%)`, type: 'positive' });

  if (products.length > 0 && products[products.length - 1].share < 5) {
    chips.push({ label: `${products[products.length-1].name} underperforming`, type: 'negative' });
  }

  if (topProduct && topProduct.share > 50) {
    chips.push({ label: 'High revenue concentration', type: 'negative' });
  }

  return chips;
};
