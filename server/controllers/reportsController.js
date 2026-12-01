const Order = require("../models/Order");
const Product = require("../models/Product");
const User = require("../models/User");

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function escapeXml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function parseDateRange(query) {
  const now = new Date();
  let end = query.endDate ? new Date(query.endDate) : new Date(now);
  if (Number.isNaN(end.getTime())) end = new Date(now);
  end.setUTCHours(23, 59, 59, 999);

  let start;
  if (query.startDate) {
    start = new Date(query.startDate);
    if (Number.isNaN(start.getTime())) {
      start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 11, 1));
    }
  } else {
    start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 11, 1));
  }
  start.setUTCHours(0, 0, 0, 0);

  if (start > end) {
    const tmp = new Date(start);
    start = new Date(end);
    start.setUTCHours(0, 0, 0, 0);
    end = tmp;
    end.setUTCHours(23, 59, 59, 999);
  }

  return { start, end };
}

function buildMonthBuckets(start, end) {
  const buckets = [];
  const startY = start.getUTCFullYear();
  const startM = start.getUTCMonth();
  const endY = end.getUTCFullYear();
  const endM = end.getUTCMonth();

  let y = startY;
  let m = startM;
  let guard = 0;

  while ((y < endY || (y === endY && m <= endM)) && guard < 36) {
    const key = `${y}-${String(m + 1).padStart(2, "0")}`;
    const label = `${MONTH_NAMES[m]} '${String(y).slice(-2)}`;
    buckets.push({ key, label });
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
    guard += 1;
  }

  return buckets;
}

async function buildReportsData(query = {}) {
  const { start, end } = parseDateRange(query);
  const monthBuckets = buildMonthBuckets(start, end);
  const dateFilter = { createdAt: { $gte: start, $lte: end } };

  const [
    ordersInPeriod,
    allProducts,
    totalCustomers,
    customersBeforeStart,
    newCustomersByMonthAgg,
    newCustomersInPeriod,
    buyerFrequencyAgg,
  ] = await Promise.all([
    Order.find(dateFilter)
      .select(
        "orderNumber user customerEmail items subtotal shippingCost taxAmount discountAmount totalAmount status refund createdAt",
      )
      .lean(),
    Product.find()
      .select("_id name category price costPrice stock images")
      .lean(),
    User.countDocuments({ role: "user" }),
    User.countDocuments({ role: "user", createdAt: { $lt: start } }),
    User.aggregate([
      { $match: { role: "user", ...dateFilter } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
    ]),
    User.countDocuments({ role: "user", ...dateFilter }),
    Order.aggregate([
      { $match: { status: { $ne: "Cancelled" }, ...dateFilter } },
      {
        $project: {
          buyerKey: {
            $ifNull: [
              { $toString: "$user" },
              { $toLower: { $ifNull: ["$customerEmail", "guest"] } },
            ],
          },
        },
      },
      {
        $group: {
          _id: "$buyerKey",
          orderCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  const productMap = new Map(allProducts.map((p) => [String(p._id), p]));
  const productsWithCostCount = allProducts.filter(
    (p) => Number(p.costPrice || 0) > 0,
  ).length;

  // Initialize accumulators
  let totalOrders = ordersInPeriod.length;
  let completedOrders = 0;
  let cancelledOrders = 0;
  let refundedOrders = 0;
  let grossSales = 0;
  let totalDiscounts = 0;
  let totalRefunds = 0;
  let netSales = 0;
  let totalUnitsSold = 0;
  let totalCostOfGoods = 0;

  const monthlyMap = new Map(
    monthBuckets.map((b) => [
      b.key,
      {
        key: b.key,
        label: b.label,
        revenue: 0,
        cost: 0,
        profit: 0,
        marginPercent: 0,
        orders: 0,
        unitsSold: 0,
      },
    ]),
  );

  const productStatsMap = new Map();
  const categoryStatsMap = new Map();

  for (const order of ordersInPeriod) {
    if (order.status === "Cancelled") {
      cancelledOrders += 1;
      continue;
    }

    if (order.status === "Delivered") completedOrders += 1;
    if (order.status === "Refunded") refundedOrders += 1;

    const orderRefund = Number(order.refund?.totalRefunded || 0);
    const orderDiscount = Number(order.discountAmount || 0);
    const orderTotal = Number(order.totalAmount || 0);
    const orderNet = Math.max(0, orderTotal - orderRefund);
    const orderGross = orderTotal + orderDiscount;

    grossSales += orderGross;
    totalDiscounts += orderDiscount;
    totalRefunds += orderRefund;
    netSales += orderNet;

    const created = new Date(order.createdAt);
    const monthKey = `${created.getUTCFullYear()}-${String(
      created.getUTCMonth() + 1,
    ).padStart(2, "0")}`;
    const monthRow = monthlyMap.get(monthKey);

    let orderCost = 0;
    let orderUnits = 0;
    const seenCategoriesInOrder = new Set();
    const seenProductsInOrder = new Set();

    for (const item of order.items || []) {
      const qty = Number(item.quantity || 0);
      const unitPrice = Number(item.price || 0);
      const lineRevenue = unitPrice * qty;

      const prodId = item.product ? String(item.product) : null;
      const dbProd = prodId ? productMap.get(prodId) : null;
      const unitCost = Number(dbProd?.costPrice || 0);
      const lineCost = unitCost * qty;
      const category = dbProd?.category || "Uncategorized";
      const prodKey = prodId || `name:${item.name}`;

      orderUnits += qty;
      orderCost += lineCost;

      // Best-selling products accumulation
      if (!productStatsMap.has(prodKey)) {
        productStatsMap.set(prodKey, {
          productId: prodId || "",
          name: dbProd?.name || item.name || "Unknown Product",
          category,
          image: dbProd?.images?.[0] || item.image || "",
          currentStock: dbProd?.stock ?? 0,
          unitCost,
          unitsSold: 0,
          ordersCount: 0,
          revenue: 0,
          totalCost: 0,
        });
      }
      const ps = productStatsMap.get(prodKey);
      ps.unitsSold += qty;
      ps.revenue += lineRevenue;
      ps.totalCost += lineCost;
      if (!seenProductsInOrder.has(prodKey)) {
        ps.ordersCount += 1;
        seenProductsInOrder.add(prodKey);
      }

      // Best-performing categories accumulation
      if (!categoryStatsMap.has(category)) {
        categoryStatsMap.set(category, {
          category,
          ordersCount: 0,
          unitsSold: 0,
          revenue: 0,
          totalCost: 0,
        });
      }
      const cs = categoryStatsMap.get(category);
      cs.unitsSold += qty;
      cs.revenue += lineRevenue;
      cs.totalCost += lineCost;
      if (!seenCategoriesInOrder.has(category)) {
        cs.ordersCount += 1;
        seenCategoriesInOrder.add(category);
      }
    }

    totalUnitsSold += orderUnits;
    totalCostOfGoods += orderCost;

    if (monthRow) {
      monthRow.revenue += orderNet;
      monthRow.cost += orderCost;
      monthRow.orders += 1;
      monthRow.unitsSold += orderUnits;
    }
  }

  // Finalize Monthly Revenue & Profit
  const monthlyRevenue = Array.from(monthlyMap.values()).map((row) => {
    const revenue = round2(row.revenue);
    const cost = round2(row.cost);
    const profit = round2(revenue - cost);
    const marginPercent = revenue > 0 ? round2((profit / revenue) * 100) : 0;
    return {
      ...row,
      revenue,
      cost,
      profit,
      marginPercent,
    };
  });

  // Finalize Best-Selling Products
  const bestSellingProducts = Array.from(productStatsMap.values())
    .map((p) => {
      const revenue = round2(p.revenue);
      const totalCost = round2(p.totalCost);
      const profit = round2(revenue - totalCost);
      const marginPercent = revenue > 0 ? round2((profit / revenue) * 100) : 0;
      return {
        ...p,
        revenue,
        totalCost,
        profit,
        marginPercent,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold)
    .slice(0, 15);

  // Finalize Best-Performing Categories
  const totalCategoryRevenue = Array.from(categoryStatsMap.values()).reduce(
    (sum, c) => sum + c.revenue,
    0,
  );
  const bestPerformingCategories = Array.from(categoryStatsMap.values())
    .map((c) => {
      const revenue = round2(c.revenue);
      const totalCost = round2(c.totalCost);
      const profit = round2(revenue - totalCost);
      const marginPercent = revenue > 0 ? round2((profit / revenue) * 100) : 0;
      const revenueShare =
        totalCategoryRevenue > 0
          ? round2((c.revenue / totalCategoryRevenue) * 100)
          : 0;
      return {
        ...c,
        revenue,
        totalCost,
        profit,
        marginPercent,
        revenueShare,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // Finalize Customer Acquisition
  const custMonthMap = new Map(
    newCustomersByMonthAgg.map((r) => [r._id, r.count]),
  );
  let runningTotal = customersBeforeStart;
  const customerTimeline = monthBuckets.map((b) => {
    const newCustomers = custMonthMap.get(b.key) || 0;
    runningTotal += newCustomers;
    return {
      key: b.key,
      label: b.label,
      newCustomers,
      cumulativeCustomers: runningTotal,
    };
  });

  const purchasingCustomers = buyerFrequencyAgg.length;
  const repeatCustomers = buyerFrequencyAgg.filter(
    (b) => b.orderCount >= 2,
  ).length;
  const repeatCustomerRate =
    purchasingCustomers > 0
      ? round2((repeatCustomers / purchasingCustomers) * 100)
      : 0;

  // Finalize Sales & Profit Summary
  const nonCancelledOrders = totalOrders - cancelledOrders;
  const averageOrderValue =
    nonCancelledOrders > 0 ? round2(netSales / nonCancelledOrders) : 0;

  grossSales = round2(grossSales);
  totalDiscounts = round2(totalDiscounts);
  totalRefunds = round2(totalRefunds);
  netSales = round2(netSales);
  totalCostOfGoods = round2(totalCostOfGoods);
  const grossProfit = round2(netSales - totalCostOfGoods);
  const profitMarginPercent =
    netSales > 0 ? round2((grossProfit / netSales) * 100) : 0;

  return {
    range: {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    },
    salesReport: {
      totalOrders,
      completedOrders,
      cancelledOrders,
      refundedOrders,
      grossSales,
      totalDiscounts,
      totalRefunds,
      netSales,
      totalUnitsSold,
      averageOrderValue,
    },
    profitReport: {
      grossRevenue: grossSales,
      totalDiscounts,
      totalRefunds,
      netRevenue: netSales,
      totalCostOfGoods,
      grossProfit,
      profitMarginPercent,
      productsWithCostCount,
      totalProductsCount: allProducts.length,
    },
    monthlyRevenue,
    bestSellingProducts,
    bestPerformingCategories,
    customerAcquisition: {
      summary: {
        totalCustomers,
        newCustomersInPeriod,
        purchasingCustomers,
        repeatCustomers,
        repeatCustomerRate,
      },
      timeline: customerTimeline,
    },
  };
}

function buildWorksheetXml(name, headers, rows) {
  const headerXml = headers
    .map(
      (h) =>
        `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`,
    )
    .join("");

  const rowsXml = rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          const isNum = typeof cell === "number" && Number.isFinite(cell);
          return `<Cell><Data ss:Type="${isNum ? "Number" : "String"}">${
            isNum ? cell : escapeXml(cell)
          }</Data></Cell>`;
        })
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("\n");

  return `<Worksheet ss:Name="${escapeXml(name.slice(0, 31))}">
  <Table>
   <Row>${headerXml}</Row>
   ${rowsXml}
  </Table>
 </Worksheet>`;
}

function buildMultiSheetExcelXml(report) {
  const summarySheet = buildWorksheetXml(
    "Sales & Profit Summary",
    ["Metric", "Value"],
    [
      ["Report Start Date", report.range.startDate.slice(0, 10)],
      ["Report End Date", report.range.endDate.slice(0, 10)],
      ["Total Orders", report.salesReport.totalOrders],
      ["Completed Orders", report.salesReport.completedOrders],
      ["Cancelled Orders", report.salesReport.cancelledOrders],
      ["Total Units Sold", report.salesReport.totalUnitsSold],
      ["Gross Sales ($)", report.salesReport.grossSales],
      ["Total Discounts ($)", report.salesReport.totalDiscounts],
      ["Total Refunds ($)", report.salesReport.totalRefunds],
      ["Net Sales ($)", report.salesReport.netSales],
      ["Average Order Value ($)", report.salesReport.averageOrderValue],
      ["Cost of Goods Sold ($)", report.profitReport.totalCostOfGoods],
      ["Gross Profit ($)", report.profitReport.grossProfit],
      ["Profit Margin (%)", report.profitReport.profitMarginPercent],
      ["Total Customers", report.customerAcquisition.summary.totalCustomers],
      [
        "New Customers in Period",
        report.customerAcquisition.summary.newCustomersInPeriod,
      ],
      [
        "Repeat Customer Rate (%)",
        report.customerAcquisition.summary.repeatCustomerRate,
      ],
    ],
  );

  const monthlySheet = buildWorksheetXml(
    "Monthly Revenue",
    [
      "Month",
      "Orders",
      "Units Sold",
      "Revenue ($)",
      "COGS ($)",
      "Profit ($)",
      "Margin (%)",
    ],
    report.monthlyRevenue.map((m) => [
      m.label,
      m.orders,
      m.unitsSold,
      m.revenue,
      m.cost,
      m.profit,
      m.marginPercent,
    ]),
  );

  const productsSheet = buildWorksheetXml(
    "Best-Selling Products",
    [
      "Product",
      "Category",
      "Units Sold",
      "Orders",
      "Revenue ($)",
      "Total Cost ($)",
      "Profit ($)",
      "Margin (%)",
      "Current Stock",
    ],
    report.bestSellingProducts.map((p) => [
      p.name,
      p.category,
      p.unitsSold,
      p.ordersCount,
      p.revenue,
      p.totalCost,
      p.profit,
      p.marginPercent,
      p.currentStock,
    ]),
  );

  const categoriesSheet = buildWorksheetXml(
    "Best Categories",
    [
      "Category",
      "Orders",
      "Units Sold",
      "Revenue ($)",
      "Revenue Share (%)",
      "Total Cost ($)",
      "Profit ($)",
      "Margin (%)",
    ],
    report.bestPerformingCategories.map((c) => [
      c.category,
      c.ordersCount,
      c.unitsSold,
      c.revenue,
      c.revenueShare,
      c.totalCost,
      c.profit,
      c.marginPercent,
    ]),
  );

  const customersSheet = buildWorksheetXml(
    "Customer Acquisition",
    ["Month", "New Customers", "Cumulative Customers"],
    report.customerAcquisition.timeline.map((c) => [
      c.label,
      c.newCustomers,
      c.cumulativeCustomers,
    ]),
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1"/>
   <Interior ss:Color="#EEF2FF" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 ${summarySheet}
 ${monthlySheet}
 ${productsSheet}
 ${categoriesSheet}
 ${customersSheet}
</Workbook>`;
}

async function getAdminReports(req, res, next) {
  try {
    const data = await buildReportsData(req.query);
    res.json({
      message: "Reports retrieved successfully",
      data,
    });
  } catch (err) {
    next(err);
  }
}

async function exportAdminReports(req, res, next) {
  try {
    const data = await buildReportsData(req.query);
    const xml = buildMultiSheetExcelXml(data);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "application/vnd.ms-excel; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="fits-business-report-${stamp}.xls"`,
    );
    return res.send(xml);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAdminReports,
  exportAdminReports,
};
