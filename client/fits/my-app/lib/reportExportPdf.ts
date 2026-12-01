import { AdminReportsData } from "@/services/reports";

function esc(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function money(val?: number): string {
  return `$${Number(val ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function exportReportsToPdf(report: AdminReportsData) {
  const startLabel = new Date(report.range.startDate).toLocaleDateString();
  const endLabel = new Date(report.range.endDate).toLocaleDateString();

  const monthlyRows = report.monthlyRevenue
    .map(
      (m) => `
      <tr>
        <td>${esc(m.label)}</td>
        <td class="num">${m.orders}</td>
        <td class="num">${m.unitsSold}</td>
        <td class="num">${money(m.revenue)}</td>
        <td class="num">${money(m.cost)}</td>
        <td class="num strong">${money(m.profit)}</td>
        <td class="num">${m.marginPercent.toFixed(1)}%</td>
      </tr>
    `,
    )
    .join("");

  const productRows =
    report.bestSellingProducts.length > 0
      ? report.bestSellingProducts
          .map(
            (p, idx) => `
          <tr>
            <td class="num">${idx + 1}</td>
            <td class="strong">${esc(p.name)}</td>
            <td>${esc(p.category)}</td>
            <td class="num">${p.unitsSold}</td>
            <td class="num">${money(p.revenue)}</td>
            <td class="num">${money(p.profit)}</td>
            <td class="num">${p.marginPercent.toFixed(1)}%</td>
          </tr>
        `,
          )
          .join("")
      : `<tr><td colspan="7" class="empty">No product sales recorded in this period.</td></tr>`;

  const categoryRows =
    report.bestPerformingCategories.length > 0
      ? report.bestPerformingCategories
          .map(
            (c) => `
          <tr>
            <td class="strong">${esc(c.category)}</td>
            <td class="num">${c.ordersCount}</td>
            <td class="num">${c.unitsSold}</td>
            <td class="num">${money(c.revenue)}</td>
            <td class="num">${c.revenueShare.toFixed(1)}%</td>
            <td class="num">${money(c.profit)}</td>
            <td class="num">${c.marginPercent.toFixed(1)}%</td>
          </tr>
        `,
          )
          .join("")
      : `<tr><td colspan="7" class="empty">No category sales recorded in this period.</td></tr>`;

  const customerRows = report.customerAcquisition.timeline
    .map(
      (c) => `
      <tr>
        <td>${esc(c.label)}</td>
        <td class="num">+${c.newCustomers}</td>
        <td class="num strong">${c.cumulativeCustomers}</td>
      </tr>
    `,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>FITS Business Report (${esc(startLabel)} - ${esc(endLabel)})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #111827;
      padding: 32px 36px;
      font-size: 12px;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #111827;
      padding-bottom: 16px;
      margin-bottom: 24px;
    }
    .header h1 { font-size: 22px; font-weight: 800; }
    .header p { color: #6b7280; font-size: 12px; margin-top: 2px; }
    .meta { text-align: right; font-size: 11px; color: #4b5563; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 24px;
    }
    .kpi {
      border: 1px solid #e5e7eb;
      background: #f9fafb;
      border-radius: 8px;
      padding: 12px 14px;
    }
    .kpi .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; }
    .kpi .value { font-size: 18px; font-weight: 800; color: #111827; margin-top: 4px; }
    .kpi .sub { font-size: 10px; color: #4b5563; margin-top: 2px; }
    h2 {
      font-size: 14px;
      font-weight: 700;
      margin: 22px 0 10px;
      color: #111827;
      border-left: 3px solid #2563eb;
      padding-left: 8px;
    }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; page-break-inside: auto; }
    tr { page-break-inside: avoid; }
    th {
      background: #f3f4f6;
      text-align: left;
      padding: 8px 10px;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #4b5563;
      border-bottom: 1px solid #d1d5db;
    }
    td { padding: 8px 10px; border-bottom: 1px solid #f3f4f6; }
    .num { text-align: right; white-space: nowrap; }
    .strong { font-weight: 700; }
    .empty { text-align: center; color: #9ca3af; padding: 16px; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .footer {
      margin-top: 28px;
      padding-top: 12px;
      border-top: 1px solid #e5e7eb;
      text-align: center;
      color: #9ca3af;
      font-size: 10px;
    }
    @media print {
      body { padding: 12px; }
      @page { margin: 12mm; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>FITS Store — Business & Financial Report</h1>
      <p>Sales, Monthly Revenue, Products, Categories, Customer Acquisition & Margin Analysis</p>
    </div>
    <div class="meta">
      <div><strong>Period:</strong> ${esc(startLabel)} – ${esc(endLabel)}</div>
      <div>Generated: ${esc(new Date().toLocaleString())}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="label">Net Sales</div>
      <div class="value">${money(report.salesReport.netSales)}</div>
      <div class="sub">Gross ${money(report.salesReport.grossSales)} · Discounts ${money(report.salesReport.totalDiscounts)}</div>
    </div>
    <div class="kpi">
      <div class="label">Gross Profit & Margin</div>
      <div class="value">${money(report.profitReport.grossProfit)}</div>
      <div class="sub">Margin ${report.profitReport.profitMarginPercent.toFixed(1)}% · COGS ${money(report.profitReport.totalCostOfGoods)}</div>
    </div>
    <div class="kpi">
      <div class="label">Total Orders</div>
      <div class="value">${report.salesReport.totalOrders}</div>
      <div class="sub">AOV ${money(report.salesReport.averageOrderValue)} · ${report.salesReport.totalUnitsSold} units</div>
    </div>
    <div class="kpi">
      <div class="label">Customer Acquisition</div>
      <div class="value">+${report.customerAcquisition.summary.newCustomersInPeriod}</div>
      <div class="sub">Total ${report.customerAcquisition.summary.totalCustomers} · Repeat ${report.customerAcquisition.summary.repeatCustomerRate.toFixed(1)}%</div>
    </div>
  </div>

  <h2>Monthly Revenue & Profit Breakdown</h2>
  <table>
    <thead>
      <tr>
        <th>Month</th>
        <th class="num">Orders</th>
        <th class="num">Units</th>
        <th class="num">Revenue</th>
        <th class="num">COGS</th>
        <th class="num">Profit</th>
        <th class="num">Margin</th>
      </tr>
    </thead>
    <tbody>${monthlyRows}</tbody>
  </table>

  <h2>Best-Selling Products</h2>
  <table>
    <thead>
      <tr>
        <th class="num" style="width:32px">#</th>
        <th>Product</th>
        <th>Category</th>
        <th class="num">Units Sold</th>
        <th class="num">Revenue</th>
        <th class="num">Profit</th>
        <th class="num">Margin</th>
      </tr>
    </thead>
    <tbody>${productRows}</tbody>
  </table>

  <h2>Best-Performing Categories</h2>
  <table>
    <thead>
      <tr>
        <th>Category</th>
        <th class="num">Orders</th>
        <th class="num">Units Sold</th>
        <th class="num">Revenue</th>
        <th class="num">Share</th>
        <th class="num">Profit</th>
        <th class="num">Margin</th>
      </tr>
    </thead>
    <tbody>${categoryRows}</tbody>
  </table>

  <h2>Customer Acquisition Timeline</h2>
  <table>
    <thead>
      <tr>
        <th>Month</th>
        <th class="num">New Customers</th>
        <th class="num">Cumulative Customers</th>
      </tr>
    </thead>
    <tbody>${customerRows}</tbody>
  </table>

  <div class="footer">
    FITS Store Admin Analytics · Choose "Save as PDF" in the print dialog to save a PDF copy.
  </div>
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      iframe.remove();
    }, 1000);
  }, 150);
}
