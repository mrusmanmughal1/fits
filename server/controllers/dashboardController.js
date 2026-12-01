const Order = require("../models/Order");
const Product = require("../models/Product");
const User = require("../models/User");

const DEFAULT_LOW_STOCK_THRESHOLD = 10;
const VALID_PERIODS = ["daily", "weekly", "monthly", "yearly"];
const ORDER_STATUSES = [
  "Pending",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Refunded",
];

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

function pad2(n) {
  return String(n).padStart(2, "0");
}

function getISOWeekInfo(date) {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return { isoYear: d.getUTCFullYear(), isoWeek: weekNo };
}

function buildTimeBuckets(period, now = new Date()) {
  const buckets = [];
  let startDate;

  if (period === "daily") {
    const count = 14;
    const end = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    startDate = new Date(end);
    startDate.setUTCDate(end.getUTCDate() - (count - 1));

    for (let i = 0; i < count; i++) {
      const d = new Date(startDate);
      d.setUTCDate(startDate.getUTCDate() + i);
      const key = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
      const label = `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}`;
      buckets.push({ key, label });
    }
  } else if (period === "weekly") {
    const count = 8;
    const todayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const dayOfWeek = todayUtc.getUTCDay() || 7; // Mon=1..Sun=7
    const currentWeekMonday = new Date(todayUtc);
    currentWeekMonday.setUTCDate(todayUtc.getUTCDate() - (dayOfWeek - 1));

    startDate = new Date(currentWeekMonday);
    startDate.setUTCDate(currentWeekMonday.getUTCDate() - (count - 1) * 7);

    for (let i = 0; i < count; i++) {
      const weekStart = new Date(startDate);
      weekStart.setUTCDate(startDate.getUTCDate() + i * 7);
      const { isoYear, isoWeek } = getISOWeekInfo(weekStart);
      const key = `${isoYear}-W${pad2(isoWeek)}`;
      const label = `${MONTH_NAMES[weekStart.getUTCMonth()]} ${weekStart.getUTCDate()}`;
      buckets.push({ key, label });
    }
  } else if (period === "yearly") {
    const count = 5;
    const currentYear = now.getUTCFullYear();
    const startYear = currentYear - (count - 1);
    startDate = new Date(Date.UTC(startYear, 0, 1));

    for (let y = startYear; y <= currentYear; y++) {
      buckets.push({ key: String(y), label: String(y) });
    }
  } else {
    // monthly (last 12 months)
    const count = 12;
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth();
    startDate = new Date(Date.UTC(currentYear, currentMonth - (count - 1), 1));

    for (let i = 0; i < count; i++) {
      const d = new Date(
        Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + i, 1),
      );
      const key = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
      const label =
        d.getUTCFullYear() === currentYear
          ? MONTH_NAMES[d.getUTCMonth()]
          : `${MONTH_NAMES[d.getUTCMonth()]} '${String(d.getUTCFullYear()).slice(-2)}`;
      buckets.push({ key, label });
    }
  }

  return { startDate, buckets };
}

function getBucketKeyExpression(period) {
  if (period === "daily") {
    return { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } };
  }
  if (period === "weekly") {
    return {
      $concat: [
        { $toString: { $isoWeekYear: "$createdAt" } },
        "-W",
        {
          $cond: [
            { $lt: [{ $isoWeek: "$createdAt" }, 10] },
            { $concat: ["0", { $toString: { $isoWeek: "$createdAt" } }] },
            { $toString: { $isoWeek: "$createdAt" } },
          ],
        },
      ],
    };
  }
  if (period === "yearly") {
    return { $dateToString: { format: "%Y", date: "$createdAt" } };
  }
  return { $dateToString: { format: "%Y-%m", date: "$createdAt" } };
}

async function getDashboardOverview(req, res, next) {
  try {
    const parsedThreshold = Number(req.query.lowStockThreshold);
    const lowStockThreshold =
      Number.isFinite(parsedThreshold) && parsedThreshold >= 0
        ? parsedThreshold
        : DEFAULT_LOW_STOCK_THRESHOLD;

    const rawPeriod = String(req.query.period || "monthly").toLowerCase();
    const period = VALID_PERIODS.includes(rawPeriod) ? rawPeriod : "monthly";

    const { startDate, buckets } = buildTimeBuckets(period);
    const bucketKeyExpr = getBucketKeyExpression(period);

    const [
      totalOrders,
      pendingOrders,
      totalProducts,
      totalCustomers,
      lowStockProductsCount,
      outOfStockProductsCount,
      lowStockProducts,
      recentOrders,
      recentCustomers,
      timeSeriesRaw,
      ordersByStatusRaw,
      salesByCategoryRaw,
      topSellingProductsRaw,
      totalRevenueAgg,
    ] = await Promise.all([
      Order.countDocuments(),
      Order.countDocuments({ status: "Pending" }),
      Product.countDocuments(),
      User.countDocuments({ role: "user" }),
      Product.countDocuments({
        $expr: {
          $lte: [
            { $ifNull: ["$stock", 0] },
            { $ifNull: ["$minStockThreshold", lowStockThreshold] },
          ],
        },
      }),
      Product.countDocuments({ stock: { $lte: 0 } }),
      Product.find({
        $expr: {
          $lte: [
            { $ifNull: ["$stock", 0] },
            { $ifNull: ["$minStockThreshold", lowStockThreshold] },
          ],
        },
      })
        .sort({ stock: 1, updatedAt: -1 })
        .limit(10)
        .populate("brand", "name")
        .select("name category price stock minStockThreshold images status brand")
        .lean(),
      Order.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("user", "firstname lastname email")
        .lean(),
      User.find({ role: "user" })
        .sort({ createdAt: -1 })
        .limit(5)
        .select("firstname lastname email phone status isEmailVerified createdAt")
        .lean(),

      // Revenue & Orders time series for selected period
      Order.aggregate([
        { $match: { createdAt: { $gte: startDate } } },
        {
          $group: {
            _id: bucketKeyExpr,
            revenue: {
              $sum: {
                $cond: [
                  { $ne: ["$status", "Cancelled"] },
                  "$totalAmount",
                  0,
                ],
              },
            },
            orders: { $sum: 1 },
            completedOrders: {
              $sum: { $cond: [{ $eq: ["$status", "Delivered"] }, 1, 0] },
            },
            pendingOrders: {
              $sum: {
                $cond: [
                  { $in: ["$status", ["Pending", "Processing", "Shipped"]] },
                  1,
                  0,
                ],
              },
            },
            cancelledOrders: {
              $sum: { $cond: [{ $eq: ["$status", "Cancelled"] }, 1, 0] },
            },
          },
        },
      ]),

      // Orders breakdown by status (all-time)
      Order.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            revenue: { $sum: "$totalAmount" },
          },
        },
      ]),

      // Sales by category (non-cancelled orders)
      Order.aggregate([
        { $match: { status: { $ne: "Cancelled" } } },
        { $unwind: "$items" },
        {
          $lookup: {
            from: "products",
            localField: "items.product",
            foreignField: "_id",
            as: "productDoc",
          },
        },
        {
          $addFields: {
            resolvedCategory: {
              $ifNull: [
                { $arrayElemAt: ["$productDoc.category", 0] },
                "Uncategorized",
              ],
            },
            lineRevenue: {
              $multiply: [
                { $ifNull: ["$items.price", 0] },
                { $ifNull: ["$items.quantity", 0] },
              ],
            },
          },
        },
        {
          $group: {
            _id: "$resolvedCategory",
            revenue: { $sum: "$lineRevenue" },
            unitsSold: { $sum: "$items.quantity" },
            orderIds: { $addToSet: "$_id" },
          },
        },
        {
          $project: {
            _id: 0,
            category: "$_id",
            revenue: { $round: ["$revenue", 2] },
            unitsSold: 1,
            ordersCount: { $size: "$orderIds" },
          },
        },
        { $sort: { revenue: -1, unitsSold: -1 } },
        { $limit: 8 },
      ]),

      // Top-selling products (non-cancelled orders)
      Order.aggregate([
        { $match: { status: { $ne: "Cancelled" } } },
        { $unwind: "$items" },
        {
          $group: {
            _id: { $ifNull: ["$items.product", "$items.name"] },
            productId: { $first: "$items.product" },
            name: { $first: "$items.name" },
            image: { $first: "$items.image" },
            unitsSold: { $sum: { $ifNull: ["$items.quantity", 0] } },
            revenue: {
              $sum: {
                $multiply: [
                  { $ifNull: ["$items.price", 0] },
                  { $ifNull: ["$items.quantity", 0] },
                ],
              },
            },
            ordersCount: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: "products",
            localField: "productId",
            foreignField: "_id",
            as: "productDoc",
          },
        },
        {
          $project: {
            _id: 0,
            productId: { $toString: "$productId" },
            name: {
              $ifNull: [{ $arrayElemAt: ["$productDoc.name", 0] }, "$name"],
            },
            category: {
              $ifNull: [
                { $arrayElemAt: ["$productDoc.category", 0] },
                "Uncategorized",
              ],
            },
            image: {
              $ifNull: [
                {
                  $arrayElemAt: [
                    {
                      $ifNull: [
                        { $arrayElemAt: ["$productDoc.images", 0] },
                        [],
                      ],
                    },
                    0,
                  ],
                },
                "$image",
              ],
            },
            stock: { $arrayElemAt: ["$productDoc.stock", 0] },
            unitsSold: 1,
            revenue: { $round: ["$revenue", 2] },
            ordersCount: 1,
          },
        },
        { $sort: { unitsSold: -1, revenue: -1 } },
        { $limit: 6 },
      ]),

      // All-time total revenue (non-cancelled)
      Order.aggregate([
        { $match: { status: { $ne: "Cancelled" } } },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]),
    ]);

    // Zero-fill time series buckets
    const seriesMap = new Map(timeSeriesRaw.map((row) => [row._id, row]));
    const timeSeries = buckets.map((bucket) => {
      const entry = seriesMap.get(bucket.key);
      return {
        key: bucket.key,
        label: bucket.label,
        revenue: Number(((entry && entry.revenue) || 0).toFixed(2)),
        orders: (entry && entry.orders) || 0,
        completedOrders: (entry && entry.completedOrders) || 0,
        pendingOrders: (entry && entry.pendingOrders) || 0,
        cancelledOrders: (entry && entry.cancelledOrders) || 0,
      };
    });

    const periodRevenue = Number(
      timeSeries.reduce((sum, item) => sum + item.revenue, 0).toFixed(2),
    );
    const periodOrders = timeSeries.reduce((sum, item) => sum + item.orders, 0);

    // Normalize status counts
    const statusMap = new Map(ordersByStatusRaw.map((row) => [row._id, row]));
    const ordersByStatus = ORDER_STATUSES.map((status) => {
      const entry = statusMap.get(status);
      return {
        status,
        count: (entry && entry.count) || 0,
        revenue: Number(((entry && entry.revenue) || 0).toFixed(2)),
      };
    });

    const totalRevenue = Number(
      ((totalRevenueAgg[0] && totalRevenueAgg[0].total) || 0).toFixed(2),
    );

    res.json({
      message: "Dashboard overview retrieved successfully",
      data: {
        summary: {
          totalOrders,
          totalProducts,
          totalCustomers,
          pendingOrders,
          lowStockProductsCount,
          outOfStockProductsCount,
          lowStockThreshold,
          totalRevenue,
        },
        charts: {
          period,
          periodRevenue,
          periodOrders,
          revenueOverview: timeSeries.map(({ key, label, revenue, orders }) => ({
            key,
            label,
            revenue,
            orders,
          })),
          ordersOverview: {
            timeline: timeSeries.map(
              ({
                key,
                label,
                orders,
                completedOrders,
                pendingOrders: inProgressOrders,
                cancelledOrders,
              }) => ({
                key,
                label,
                orders,
                completedOrders,
                pendingOrders: inProgressOrders,
                cancelledOrders,
              }),
            ),
            byStatus: ordersByStatus,
          },
          salesByCategory: salesByCategoryRaw,
          topSellingProducts: topSellingProductsRaw,
        },
        lowStockProducts,
        recentOrders,
        recentCustomers,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboardOverview,
};
