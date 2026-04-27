// js/export.js — PDF and CSV export

window.ExportManager = (function() {

  /** Export full report as PDF using html2canvas + jsPDF */
  async function exportPDF(analysis, currency) {
    const { jsPDF } = window.jspdf;
    const el = document.getElementById('reportContent');
    if (!el) return;

    window.showToast('Generating PDF…', 'info');

    try {
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: document.documentElement.getAttribute('data-theme') === 'dark' ? '#0B1120' : '#F8FAFC',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const imgW = pageW - margin * 2;
      const imgH = (canvas.height / canvas.width) * imgW;

      // Header
      pdf.setFillColor(37, 99, 235);
      pdf.rect(0, 0, pageW, 16, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(11); pdf.setFont('helvetica', 'bold');
      pdf.text('ReportAI — Sales Report', margin, 11);
      const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      pdf.setFontSize(9); pdf.setFont('helvetica', 'normal');
      pdf.text(`Generated: ${dateStr}`, pageW - margin, 11, { align: 'right' });

      // Report image (paginated)
      let yPos = 20;
      let remaining = imgH;
      let srcY = 0;

      while (remaining > 0) {
        const sliceH = Math.min(remaining, pageH - margin - yPos);
        const srcSliceH = (sliceH / imgH) * canvas.height;

        // Slice the canvas
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = srcSliceH;
        const ctx = sliceCanvas.getContext('2d');
        ctx.drawImage(canvas, 0, srcY, canvas.width, srcSliceH, 0, 0, canvas.width, srcSliceH);

        pdf.addImage(sliceCanvas.toDataURL('image/png'), 'PNG', margin, yPos, imgW, sliceH);
        remaining -= sliceH;
        srcY += srcSliceH;

        if (remaining > 0) {
          pdf.addPage();
          yPos = 10;
        }
      }

      // Footer on each page
      const pageCount = pdf.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i);
        pdf.setTextColor(148, 163, 184);
        pdf.setFontSize(8); pdf.setFont('helvetica', 'normal');
        pdf.text(`Page ${i} of ${pageCount}`, pageW / 2, pageH - 5, { align: 'center' });
      }

      const cur = currency || window.AppCurrency;
      pdf.save(`ReportAI_${cur.code}_${new Date().toISOString().slice(0,10)}.pdf`);
      window.showToast('PDF downloaded!', 'success');
    } catch (err) {
      console.error(err);
      window.showToast('PDF generation failed. Try again.', 'error');
    }
  }

  /** Export analysed summary as CSV */
  function exportCSV(analysis, currency) {
    if (!analysis) return;

    const cur = currency || window.AppCurrency;
    const fmt = (v) => v.toFixed(2);

    const rows = [];

    // Header
    rows.push(['ReportAI — Sales Summary Export']);
    rows.push([`Currency: ${cur.name} (${cur.code}) · Symbol: ${cur.symbol}`]);
    rows.push([`Generated: ${new Date().toLocaleString()}`]);
    rows.push([]);

    // Summary stats
    rows.push(['== Summary ==']);
    rows.push(['Metric', 'Value']);
    rows.push(['Total Revenue', fmt(analysis.totalRevenue)]);
    rows.push(['Total Transactions', analysis.totalTxn]);
    rows.push(['Avg. per Transaction', fmt(analysis.avgPerTxn)]);
    rows.push(['Unique Products', analysis.uniqueProducts]);
    rows.push(['Trend Direction', analysis.trendDir]);
    if (analysis.momGrowth !== null) rows.push(['MoM Growth (%)', analysis.momGrowth.toFixed(2)]);
    rows.push([]);

    // Product breakdown
    rows.push(['== Product Breakdown ==']);
    rows.push(['Product', 'Total Revenue', 'Transactions', 'Avg per Sale', 'Share (%)']);
    for (const p of analysis.products) {
      rows.push([p.name, fmt(p.total), p.txn, fmt(p.avg), p.share.toFixed(2)]);
    }
    rows.push([]);

    // Monthly trend
    rows.push(['== Monthly Trend ==']);
    rows.push(['Month', 'Revenue']);
    for (const m of analysis.months) {
      rows.push([m.label, fmt(m.value)]);
    }

    const csvContent = rows
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ReportAI_${cur.code}_${new Date().toISOString().slice(0,10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    window.showToast('CSV downloaded!', 'success');
  }

  return { exportPDF, exportCSV };
})();
