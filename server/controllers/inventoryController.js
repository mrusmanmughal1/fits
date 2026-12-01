const Product = require("../models/Product");
const StockMovement = require("../models/StockMovement");

const DEFAULT_THRESHOLD = 10;

function escapeCsv(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getStockStatus(stock, threshold) {
  if (stock <= 0) return "out_of_stock";
  if (stock <= threshold) return "low_stock";
  return "in_stock";
}

async function getInventoryOverview(req, res, next) {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      stockFilter = "all",
      category,
    } = req.query;

    const baseMatch = {};
    if (search && String(search).trim()) {
      const term = String(search).trim();
      baseMatch.$or = [
        { name: { $regex: term, $options: "i" } },
        { slug: { $regex: term, $options: "i" } },
        { category: { $regex: term, $options: "i" } },
      ];
    }
    if (category && category !== "all") {
      baseMatch.category = category;
    }

    const filterConditions = [];
    if (Object.keys(baseMatch).length > 0) {
      filterConditions.push(baseMatch);
    }

    const thresholdExpr = { $ifNull: ["$minStockThreshold", DEFAULT_THRESHOLD] };

    if (stockFilter === "out_of_stock") {
      filterConditions.push({ stock: { $lte: 0 } });
    } else if (stockFilter === "low_stock") {
      filterConditions.push({
        $expr: {
          $and: [
            { $gt: ["$stock", 0] },
            { $lte: ["$stock", thresholdExpr] },
          ],
        },
      });
    } else if (stockFilter === "in_stock") {
      filterConditions.push({
        $expr: { $gt: ["$stock", thresholdExpr] },
      });
    }

    const query =
      filterConditions.length > 1
        ? { $and: filterConditions }
        : filterConditions[0] || {};

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [products, total, summaryAgg, notificationsRaw] = await Promise.all([
      Product.find(query)
        .sort({ stock: 1, updatedAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate("brand", "name")
        .select("name slug category price stock minStockThreshold images status brand updatedAt")
        .lean(),
      Product.countDocuments(query),
      Product.aggregate([
        {
          $addFields: {
            effStock: { $ifNull: ["$stock", 0] },
            effThreshold: { $ifNull: ["$minStockThreshold", DEFAULT_THRESHOLD] },
          },
        },
        {
          $group: {
            _id: null,
            totalProducts: { $sum: 1 },
            totalUnitsInStock: { $sum: "$effStock" },
            totalInventoryValue: {
              $sum: { $multiply: ["$effStock", { $ifNull: ["$price", 0] }] },
            },
            outOfStockCount: {
              $sum: { $cond: [{ $lte: ["$effStock", 0] }, 1, 0] },
            },
            lowStockCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gt: ["$effStock", 0] },
                      { $lte: ["$effStock", "$effThreshold"] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            healthyStockCount: {
              $sum: { $cond: [{ $gt: ["$effStock", "$effThreshold"] }, 1, 0] },
            },
          },
        },
      ]),
      Product.find({
        $expr: {
          $lte: [
            { $ifNull: ["$stock", 0] },
            { $ifNull: ["$minStockThreshold", DEFAULT_THRESHOLD] },
          ],
        },
      })
        .sort({ stock: 1, updatedAt: -1 })
        .limit(12)
        .select("name category price stock minStockThreshold images")
        .lean(),
    ]);

    const summaryDoc = summaryAgg[0] || {};
    const summary = {
      totalProducts: summaryDoc.totalProducts || 0,
      totalUnitsInStock: summaryDoc.totalUnitsInStock || 0,
      totalInventoryValue: Number(
        (summaryDoc.totalInventoryValue || 0).toFixed(2),
      ),
      outOfStockCount: summaryDoc.outOfStockCount || 0,
      lowStockCount: summaryDoc.lowStockCount || 0,
      healthyStockCount: summaryDoc.healthyStockCount || 0,
    };

    const enrichedProducts = products.map((p) => {
      const stock = p.stock ?? 0;
      const threshold = p.minStockThreshold ?? DEFAULT_THRESHOLD;
      return {
        ...p,
        stock,
        minStockThreshold: threshold,
        stockStatus: getStockStatus(stock, threshold),
      };
    });

    const lowStockNotifications = notificationsRaw.map((p) => {
      const stock = p.stock ?? 0;
      const threshold = p.minStockThreshold ?? DEFAULT_THRESHOLD;
      return {
        ...p,
        stock,
        minStockThreshold: threshold,
        severity: stock <= 0 ? "out_of_stock" : "low_stock",
      };
    });

    res.json({
      message: "Inventory overview retrieved successfully",
      data: {
        summary,
        data: enrichedProducts,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
        lowStockNotifications,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function adjustStock(req, res, next) {
  try {
    const { productId, type, quantity, reason, reference } = req.body;
    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const previousStock = Number(product.stock ?? 0);
    let newStock = previousStock;
    let delta = 0;

    if (type === "in") {
      if (quantity <= 0) {
        return res
          .status(400)
          .json({ message: "Stock in quantity must be greater than 0" });
      }
      newStock = previousStock + quantity;
      delta = quantity;
    } else if (type === "out") {
      if (quantity <= 0) {
        return res
          .status(400)
          .json({ message: "Stock out quantity must be greater than 0" });
      }
      if (quantity > previousStock) {
        return res.status(400).json({
          message: `Cannot remove ${quantity} units; only ${previousStock} in stock`,
        });
      }
      newStock = previousStock - quantity;
      delta = -quantity;
    } else {
      // direct adjustment: set exact quantity
      newStock = Math.max(0, quantity);
      delta = newStock - previousStock;
    }

    product.stock = newStock;
    await product.save();

    const movement = await StockMovement.create({
      product: product._id,
      type,
      quantity: type === "adjustment" ? Math.abs(delta) : quantity,
      delta,
      previousStock,
      newStock,
      reason,
      reference: reference || undefined,
      performedBy: req.user?._id,
    });

    res.json({
      message:
        type === "in"
          ? `Added ${quantity} unit(s) to ${product.name}`
          : type === "out"
            ? `Removed ${quantity} unit(s) from ${product.name}`
            : `Adjusted stock for ${product.name} to ${newStock}`,
      data: {
        product: {
          _id: product._id,
          name: product.name,
          stock: product.stock,
          minStockThreshold: product.minStockThreshold ?? DEFAULT_THRESHOLD,
        },
        movement,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateMinThreshold(req, res, next) {
  try {
    const { minStockThreshold } = req.body;
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { minStockThreshold },
      { new: true, runValidators: true },
    )
      .select("_id name stock minStockThreshold")
      .lean();

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json({
      message: `Minimum stock threshold updated to ${minStockThreshold}`,
      data: product,
    });
  } catch (err) {
    next(err);
  }
}

async function getStockMovements(req, res, next) {
  try {
    const {
      page = 1,
      limit = 15,
      productId,
      type,
      search,
      startDate,
      endDate,
    } = req.query;

    const query = {};
    if (productId) {
      query.product = productId;
    }
    if (type && type !== "all") {
      query.type = type;
    }
    if (search && String(search).trim()) {
      const term = String(search).trim();
      const matchedProducts = await Product.find({
        name: { $regex: term, $options: "i" },
      })
        .select("_id")
        .lean();
      const matchedProductIds = matchedProducts.map((p) => p._id);

      query.$or = [
        { reason: { $regex: term, $options: "i" } },
        { reference: { $regex: term, $options: "i" } },
        ...(matchedProductIds.length > 0
          ? [{ product: { $in: matchedProductIds } }]
          : []),
      ];
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        const s = new Date(startDate);
        if (!Number.isNaN(s.getTime())) {
          s.setUTCHours(0, 0, 0, 0);
          query.createdAt.$gte = s;
        }
      }
      if (endDate) {
        const e = new Date(endDate);
        if (!Number.isNaN(e.getTime())) {
          e.setUTCHours(23, 59, 59, 999);
          query.createdAt.$lte = e;
        }
      }
      if (Object.keys(query.createdAt).length === 0) {
        delete query.createdAt;
      }
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 15));
    const skip = (pageNum - 1) * limitNum;

    const [movements, total] = await Promise.all([
      StockMovement.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate("product", "name category images stock minStockThreshold")
        .populate("performedBy", "firstname lastname email")
        .lean(),
      StockMovement.countDocuments(query),
    ]);

    res.json({
      message: "Stock adjustment history retrieved successfully",
      data: {
        data: movements,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getMovementReport(req, res, next) {
  try {
    const { startDate, endDate, format = "json" } = req.query;

    const end = endDate ? new Date(endDate) : new Date();
    if (Number.isNaN(end.getTime())) {
      end.setTime(Date.now());
    }
    end.setUTCHours(23, 59, 59, 999);

    const start = startDate
      ? new Date(startDate)
      : new Date(end.getTime() - 29 * 86400000);
    if (Number.isNaN(start.getTime())) {
      start.setTime(end.getTime() - 29 * 86400000);
    }
    start.setUTCHours(0, 0, 0, 0);

    const matchStage = { createdAt: { $gte: start, $lte: end } };

    if (String(format).toLowerCase() === "csv") {
      const rows = await StockMovement.find(matchStage)
        .sort({ createdAt: -1 })
        .populate("product", "name category")
        .populate("performedBy", "firstname lastname email")
        .lean();

      const header = [
        "Date",
        "Product",
        "Category",
        "Type",
        "Delta",
        "Previous Stock",
        "New Stock",
        "Reason",
        "Reference",
        "Performed By",
      ].join(",");

      const csvLines = rows.map((r) => {
        const actor = r.performedBy
          ? [r.performedBy.firstname, r.performedBy.lastname]
              .filter(Boolean)
              .join(" ") || r.performedBy.email
          : "System";
        return [
          new Date(r.createdAt).toISOString(),
          r.product?.name || "Deleted Product",
          r.product?.category || "",
          r.type,
          r.delta,
          r.previousStock,
          r.newStock,
          r.reason,
          r.reference || "",
          actor,
        ]
          .map(escapeCsv)
          .join(",");
      });

      const dateStamp = new Date().toISOString().slice(0, 10);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="inventory-movements-${dateStamp}.csv"`,
      );
      return res.send("\uFEFF" + [header, ...csvLines].join("\r\n"));
    }

    const [summaryAgg, timelineRaw, byProductRaw] = await Promise.all([
      StockMovement.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            movementsCount: { $sum: 1 },
            totalStockIn: {
              $sum: { $cond: [{ $gt: ["$delta", 0] }, "$delta", 0] },
            },
            totalStockOut: {
              $sum: {
                $cond: [{ $lt: ["$delta", 0] }, { $abs: "$delta" }, 0],
              },
            },
            netMovement: { $sum: "$delta" },
            stockInEvents: {
              $sum: { $cond: [{ $eq: ["$type", "in"] }, 1, 0] },
            },
            stockOutEvents: {
              $sum: { $cond: [{ $eq: ["$type", "out"] }, 1, 0] },
            },
            adjustmentEvents: {
              $sum: { $cond: [{ $eq: ["$type", "adjustment"] }, 1, 0] },
            },
          },
        },
      ]),
      StockMovement.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            stockIn: {
              $sum: { $cond: [{ $gt: ["$delta", 0] }, "$delta", 0] },
            },
            stockOut: {
              $sum: {
                $cond: [{ $lt: ["$delta", 0] }, { $abs: "$delta" }, 0],
              },
            },
            netChange: { $sum: "$delta" },
            events: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      StockMovement.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: "$product",
            stockIn: {
              $sum: { $cond: [{ $gt: ["$delta", 0] }, "$delta", 0] },
            },
            stockOut: {
              $sum: {
                $cond: [{ $lt: ["$delta", 0] }, { $abs: "$delta" }, 0],
              },
            },
            netChange: { $sum: "$delta" },
            movementsCount: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: "products",
            localField: "_id",
            foreignField: "_id",
            as: "productDoc",
          },
        },
        {
          $project: {
            _id: 0,
            productId: { $toString: "$_id" },
            name: {
              $ifNull: [
                { $arrayElemAt: ["$productDoc.name", 0] },
                "Deleted Product",
              ],
            },
            category: {
              $ifNull: [{ $arrayElemAt: ["$productDoc.category", 0] }, "—"],
            },
            currentStock: {
              $ifNull: [{ $arrayElemAt: ["$productDoc.stock", 0] }, 0],
            },
            minStockThreshold: {
              $ifNull: [
                { $arrayElemAt: ["$productDoc.minStockThreshold", 0] },
                DEFAULT_THRESHOLD,
              ],
            },
            stockIn: 1,
            stockOut: 1,
            netChange: 1,
            movementsCount: 1,
          },
        },
        {
          $addFields: {
            totalVolume: { $add: ["$stockIn", "$stockOut"] },
          },
        },
        { $sort: { totalVolume: -1 } },
        { $limit: 10 },
      ]),
    ]);

    // Build continuous daily timeline (cap at 31 days for clean chart display)
    const dayMs = 86400000;
    const totalDays = Math.min(
      31,
      Math.max(1, Math.round((end.getTime() - start.getTime()) / dayMs) + 1),
    );
    const timelineMap = new Map(timelineRaw.map((row) => [row._id, row]));
    const monthNames = [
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
    const timeline = [];
    const cursorStart = new Date(end.getTime() - (totalDays - 1) * dayMs);
    cursorStart.setUTCHours(0, 0, 0, 0);

    for (let i = 0; i < totalDays; i++) {
      const d = new Date(cursorStart.getTime() + i * dayMs);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(
        2,
        "0",
      )}-${String(d.getUTCDate()).padStart(2, "0")}`;
      const label = `${monthNames[d.getUTCMonth()]} ${d.getUTCDate()}`;
      const entry = timelineMap.get(key);
      timeline.push({
        date: key,
        label,
        stockIn: entry?.stockIn || 0,
        stockOut: entry?.stockOut || 0,
        netChange: entry?.netChange || 0,
        events: entry?.events || 0,
      });
    }

    const s = summaryAgg[0] || {};
    res.json({
      message: "Inventory movement report generated successfully",
      data: {
        range: {
          startDate: start.toISOString(),
          endDate: end.toISOString(),
        },
        summary: {
          movementsCount: s.movementsCount || 0,
          totalStockIn: s.totalStockIn || 0,
          totalStockOut: s.totalStockOut || 0,
          netMovement: s.netMovement || 0,
          stockInEvents: s.stockInEvents || 0,
          stockOutEvents: s.stockOutEvents || 0,
          adjustmentEvents: s.adjustmentEvents || 0,
        },
        timeline,
        byProduct: byProductRaw,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getInventoryOverview,
  adjustStock,
  updateMinThreshold,
  getStockMovements,
  getMovementReport,
};
