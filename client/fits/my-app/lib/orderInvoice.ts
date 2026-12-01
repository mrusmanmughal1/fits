import { Order, OrderStatus, PaymentStatus } from "@/services/orders";

export function getOrderStatusClasses(status: OrderStatus) {
  switch (status) {
    case "Delivered":
      return "bg-emerald-100 text-emerald-700";
    case "Shipped":
      return "bg-indigo-100 text-indigo-700";
    case "Processing":
      return "bg-blue-100 text-blue-700";
    case "Cancelled":
      return "bg-rose-100 text-rose-700";
    case "Refunded":
      return "bg-purple-100 text-purple-700";
    case "Pending":
    default:
      return "bg-amber-100 text-amber-700";
  }
}

export function getPaymentStatusClasses(status: PaymentStatus) {
  switch (status) {
    case "Paid":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Failed":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "Refunded":
      return "bg-purple-50 text-purple-700 border-purple-200";
    case "Partially Refunded":
      return "bg-orange-50 text-orange-700 border-orange-200";
    case "Pending":
    default:
      return "bg-amber-50 text-amber-700 border-amber-200";
  }
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function money(val?: number): string {
  return `$${Number(val ?? 0).toFixed(2)}`;
}

export function getOrderDisplayNumber(order: Pick<Order, "_id" | "orderNumber">) {
  return order.orderNumber || `#ORD-${order._id.slice(-6).toUpperCase()}`;
}

export function getOrderCustomerName(order: Order) {
  if (order.customerName?.trim()) return order.customerName.trim();
  const fullName = [order.user?.firstname, order.user?.lastname]
    .filter(Boolean)
    .join(" ")
    .trim();
  return fullName || order.customerEmail || order.user?.email || "Guest Customer";
}

export function formatPaymentMethodLabel(method?: string) {
  switch (method) {
    case "card":
      return "Credit / Debit Card";
    case "cod":
      return "Cash on Delivery";
    case "bank_transfer":
      return "Bank Transfer";
    case "wallet":
      return "Digital Wallet";
    default:
      return method || "N/A";
  }
}

export function printOrderInvoice(order: Order) {
  const orderNum = getOrderDisplayNumber(order);
  const invoiceNum = `INV-${orderNum.replace(/^#?ORD-?/i, "")}`;
  const customerName = getOrderCustomerName(order);
  const customerEmail = order.customerEmail || order.user?.email || "—";
  const customerPhone = order.customerPhone || order.user?.phone || "—";

  const addr = order.shippingAddress;
  const addressLines = [
    addr?.line1,
    addr?.line2,
    [addr?.city, addr?.state, addr?.postalCode].filter(Boolean).join(", "),
    addr?.country,
  ].filter(Boolean);

  const subtotal =
    order.subtotal && order.subtotal > 0
      ? order.subtotal
      : order.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shipping = order.shippingCost ?? 0;
  const tax = order.taxAmount ?? 0;
  const discount = order.discountAmount ?? 0;
  const totalRefunded = order.refund?.totalRefunded ?? 0;
  const netPaid = Math.max(0, (order.totalAmount ?? 0) - totalRefunded);

  const itemsHtml = order.items
    .map(
      (item, idx) => `
      <tr>
        <td class="num">${idx + 1}</td>
        <td>
          <div class="item-name">${escapeHtml(item.name)}</div>
        </td>
        <td class="num">${item.quantity}</td>
        <td class="num">${money(item.price)}</td>
        <td class="num strong">${money(item.price * item.quantity)}</td>
      </tr>
    `,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Invoice ${escapeHtml(invoiceNum)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #111827;
      background: #ffffff;
      padding: 36px 40px;
      line-height: 1.5;
      font-size: 13px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #e5e7eb;
      padding-bottom: 24px;
      margin-bottom: 28px;
    }
    .brand {
      font-size: 26px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #111827;
    }
    .brand-sub { color: #6b7280; font-size: 12px; margin-top: 4px; }
    .invoice-meta { text-align: right; }
    .invoice-title {
      font-size: 20px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #2563eb;
    }
    .meta-row { margin-top: 4px; color: #4b5563; font-size: 12px; }
    .meta-row strong { color: #111827; }
    .pill {
      display: inline-block;
      margin-top: 8px;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
      margin-bottom: 28px;
    }
    .box {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 14px 16px;
    }
    .box h3 {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #6b7280;
      margin-bottom: 8px;
    }
    .box p { margin-bottom: 3px; color: #374151; }
    .box p.lead { font-weight: 700; color: #111827; font-size: 14px; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 24px;
    }
    th {
      background: #f3f4f6;
      color: #4b5563;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      text-align: left;
      padding: 10px 12px;
      border-bottom: 1px solid #e5e7eb;
    }
    td {
      padding: 12px;
      border-bottom: 1px solid #f3f4f6;
      vertical-align: top;
    }
    .num { text-align: right; white-space: nowrap; }
    .strong { font-weight: 700; }
    .item-name { font-weight: 600; color: #111827; }
    .summary-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 8px;
    }
    .summary {
      width: 280px;
      border-top: 1px solid #e5e7eb;
      padding-top: 12px;
    }
    .sum-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
      color: #4b5563;
    }
    .sum-row.total {
      border-top: 2px solid #111827;
      margin-top: 8px;
      padding-top: 10px;
      font-size: 16px;
      font-weight: 800;
      color: #111827;
    }
    .sum-row.refund { color: #b91c1c; font-weight: 600; }
    .notes {
      margin-top: 24px;
      padding: 12px 16px;
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 8px;
      color: #92400e;
      font-size: 12px;
    }
    .footer {
      margin-top: 40px;
      padding-top: 16px;
      border-top: 1px solid #e5e7eb;
      text-align: center;
      color: #9ca3af;
      font-size: 11px;
    }
    @media print {
      body { padding: 16px; }
      @page { margin: 12mm; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">FITS Store</div>
      <div class="brand-sub">Official Sales Invoice</div>
    </div>
    <div class="invoice-meta">
      <div class="invoice-title">Invoice</div>
      <div class="meta-row">Invoice #: <strong>${escapeHtml(invoiceNum)}</strong></div>
      <div class="meta-row">Order #: <strong>${escapeHtml(orderNum)}</strong></div>
      <div class="meta-row">Date: <strong>${escapeHtml(new Date(order.createdAt).toLocaleDateString())}</strong></div>
      <span class="pill">${escapeHtml(order.status)} · ${escapeHtml(order.paymentStatus)}</span>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <h3>Customer Information</h3>
      <p class="lead">${escapeHtml(customerName)}</p>
      <p>${escapeHtml(customerEmail)}</p>
      <p>${escapeHtml(customerPhone)}</p>
    </div>
    <div class="box">
      <h3>Shipping Address</h3>
      ${
        addressLines.length > 0
          ? addressLines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")
          : "<p>No shipping address provided</p>"
      }
    </div>
    <div class="box">
      <h3>Payment Information</h3>
      <p class="lead">${escapeHtml(formatPaymentMethodLabel(order.paymentMethod))}</p>
      <p>Status: <strong>${escapeHtml(order.paymentStatus)}</strong></p>
      ${
        order.paymentDetails?.transactionId
          ? `<p>Txn: ${escapeHtml(order.paymentDetails.transactionId)}</p>`
          : ""
      }
      ${
        order.paymentDetails?.cardLast4
          ? `<p>Card: •••• ${escapeHtml(order.paymentDetails.cardLast4)}</p>`
          : ""
      }
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 40px;" class="num">#</th>
        <th>Item</th>
        <th style="width: 70px;" class="num">Qty</th>
        <th style="width: 110px;" class="num">Unit Price</th>
        <th style="width: 120px;" class="num">Line Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemsHtml}
    </tbody>
  </table>

  <div class="summary-wrap">
    <div class="summary">
      <div class="sum-row"><span>Subtotal</span><span>${money(subtotal)}</span></div>
      <div class="sum-row"><span>Shipping</span><span>${money(shipping)}</span></div>
      ${tax > 0 ? `<div class="sum-row"><span>Tax</span><span>${money(tax)}</span></div>` : ""}
      ${discount > 0 ? `<div class="sum-row"><span>Discount</span><span>-${money(discount)}</span></div>` : ""}
      <div class="sum-row total"><span>Total</span><span>${money(order.totalAmount)}</span></div>
      ${
        totalRefunded > 0
          ? `<div class="sum-row refund"><span>Refunded</span><span>-${money(totalRefunded)}</span></div>
             <div class="sum-row strong"><span>Net Total</span><span>${money(netPaid)}</span></div>`
          : ""
      }
    </div>
  </div>

  ${order.notes ? `<div class="notes"><strong>Order Notes:</strong> ${escapeHtml(order.notes)}</div>` : ""}

  <div class="footer">
    Thank you for shopping with FITS Store. This invoice was generated electronically on ${escapeHtml(new Date().toLocaleString())}.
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
