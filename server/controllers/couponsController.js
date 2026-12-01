const Coupon = require("../models/Coupon");
const Order = require("../models/Order");
const Product = require("../models/Product");

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

function computeCouponLifecycleStatus(coupon, now = new Date()) {
  if (!coupon.isActive) return "disabled";
  if (coupon.startsAt && new Date(coupon.startsAt) > now) return "scheduled";
  if (coupon.expiresAt && new Date(coupon.expiresAt) < now) return "expired";
  if (
    coupon.usageLimit !== null &&
    coupon.usageLimit !== undefined &&
    (coupon.usedCount || 0) >= coupon.usageLimit
  ) {
    return "limit_reached";
  }
  return "active";
}

/**
 * Evaluates a coupon against a cart/order and returns discount calculation or an error message.
 */
async function evaluateCoupon({
  code,
  userId,
  customerEmail,
  items = [],
  subtotal,
}) {
  const normalizedCode = String(code || "").trim().toUpperCase();
  if (!normalizedCode) {
    return { valid: false, message: "Coupon code is required" };
  }

  const coupon = await Coupon.findOne({ code: normalizedCode }).lean();
  if (!coupon) {
    return { valid: false, message: "Invalid coupon code" };
  }

  const now = new Date();
  if (!coupon.isActive) {
    return { valid: false, message: "This coupon is currently disabled" };
  }
  if (coupon.startsAt && new Date(coupon.startsAt) > now) {
    return {
      valid: false,
      message: `This coupon is not active until ${new Date(
        coupon.startsAt,
      ).toLocaleDateString()}`,
    };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < now) {
    return { valid: false, message: "This coupon has expired" };
  }
  if (
    coupon.usageLimit !== null &&
    coupon.usageLimit !== undefined &&
    (coupon.usedCount || 0) >= coupon.usageLimit
  ) {
    return { valid: false, message: "This coupon has reached its usage limit" };
  }

  const normalizedEmail = customerEmail
    ? String(customerEmail).trim().toLowerCase()
    : null;

  // Per-user usage limit check
  if (
    coupon.perUserLimit !== null &&
    coupon.perUserLimit !== undefined &&
    (userId || normalizedEmail)
  ) {
    const userUses = (coupon.usedBy || []).filter((entry) => {
      if (userId && entry.user && String(entry.user) === String(userId)) {
        return true;
      }
      if (normalizedEmail && entry.email && entry.email === normalizedEmail) {
        return true;
      }
      return false;
    }).length;

    if (userUses >= coupon.perUserLimit) {
      return {
        valid: false,
        message: `You have already used this coupon the maximum ${coupon.perUserLimit} time(s)`,
      };
    }
  }

  // First-order discount check
  if (coupon.firstOrderOnly) {
    if (!userId && !normalizedEmail) {
      return {
        valid: false,
        message: "Enter your email or sign in to verify first-order eligibility",
      };
    }
    const orderOr = [];
    if (userId) orderOr.push({ user: userId });
    if (normalizedEmail) {
      orderOr.push({
        customerEmail: {
          $regex: `^${normalizedEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i",
        },
      });
    }
    const priorOrder = await Order.exists({
      $or: orderOr,
      status: { $ne: "Cancelled" },
    });
    if (priorOrder) {
      return {
        valid: false,
        message: "This coupon is valid for first-time orders only",
      };
    }
  }

  // Compute total subtotal & enrich items with product categories if needed
  const computedOrderSubtotal =
    items.length > 0
      ? items.reduce(
          (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
          0,
        )
      : Number(subtotal || 0);

  if (
    coupon.minOrderAmount > 0 &&
    computedOrderSubtotal < coupon.minOrderAmount
  ) {
    return {
      valid: false,
      message: `Minimum order amount of $${coupon.minOrderAmount.toFixed(2)} is required`,
    };
  }

  // Determine eligible subtotal based on coupon scope (all / categories / products)
  let eligibleSubtotal = computedOrderSubtotal;

  if (coupon.scope === "categories") {
    const allowedCats = new Set(
      (coupon.applicableCategories || []).map((c) => c.trim().toLowerCase()),
    );
    const productIds = items
      .map((i) => i.product)
      .filter((id) => id && OBJECT_ID_RE.test(String(id)));

    const productCatMap = new Map();
    if (productIds.length > 0) {
      const dbProducts = await Product.find({ _id: { $in: productIds } })
        .select("_id category")
        .lean();
      for (const p of dbProducts) {
        productCatMap.set(String(p._id), String(p.category || "").trim().toLowerCase());
      }
    }

    eligibleSubtotal = items.reduce((sum, item) => {
      const cat =
        (item.product && productCatMap.get(String(item.product))) ||
        String(item.category || "").trim().toLowerCase();
      if (cat && allowedCats.has(cat)) {
        return sum + Number(item.price || 0) * Number(item.quantity || 1);
      }
      return sum;
    }, 0);

    if (eligibleSubtotal <= 0) {
      return {
        valid: false,
        message: `This coupon only applies to: ${(coupon.applicableCategories || []).join(", ")}`,
      };
    }
  } else if (coupon.scope === "products") {
    const allowedIds = new Set(
      (coupon.applicableProducts || []).map((id) => String(id)),
    );

    eligibleSubtotal = items.reduce((sum, item) => {
      if (item.product && allowedIds.has(String(item.product))) {
        return sum + Number(item.price || 0) * Number(item.quantity || 1);
      }
      return sum;
    }, 0);

    if (eligibleSubtotal <= 0) {
      return {
        valid: false,
        message: "None of the items in your cart are eligible for this coupon",
      };
    }
  }

  // Calculate discount amount
  let discountAmount = 0;
  if (coupon.discountType === "percentage") {
    discountAmount = eligibleSubtotal * (coupon.discountValue / 100);
  } else {
    discountAmount = coupon.discountValue;
  }

  // Apply max discount cap
  if (
    coupon.maxDiscountAmount !== null &&
    coupon.maxDiscountAmount !== undefined &&
    coupon.maxDiscountAmount >= 0
  ) {
    discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
  }

  // Never exceed eligible subtotal
  discountAmount = Math.min(discountAmount, eligibleSubtotal);
  discountAmount = Math.round(Math.max(0, discountAmount) * 100) / 100;

  return {
    valid: true,
    coupon: {
      _id: coupon._id,
      code: coupon.code,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      maxDiscountAmount: coupon.maxDiscountAmount,
      minOrderAmount: coupon.minOrderAmount,
      firstOrderOnly: coupon.firstOrderOnly,
      scope: coupon.scope,
      applicableCategories: coupon.applicableCategories,
    },
    eligibleSubtotal: Number(eligibleSubtotal.toFixed(2)),
    discountAmount,
    finalSubtotal: Number(
      Math.max(0, computedOrderSubtotal - discountAmount).toFixed(2),
    ),
  };
}

async function listAdminCoupons(req, res, next) {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      discountType = "all",
      status = "all",
      scope = "all",
    } = req.query;

    const query = {};
    if (search && String(search).trim()) {
      const term = String(search).trim();
      query.$or = [
        { code: { $regex: term, $options: "i" } },
        { description: { $regex: term, $options: "i" } },
      ];
    }
    if (discountType && discountType !== "all") {
      query.discountType = discountType;
    }
    if (scope && scope !== "all") {
      query.scope = scope;
    }

    const now = new Date();
    if (status === "active") {
      query.isActive = true;
      query.$and = [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ expiresAt: null }, { expiresAt: { $gte: now } }] },
        {
          $or: [
            { usageLimit: null },
            { $expr: { $lt: ["$usedCount", "$usageLimit"] } },
          ],
        },
      ];
    } else if (status === "scheduled") {
      query.isActive = true;
      query.startsAt = { $gt: now };
    } else if (status === "expired") {
      query.expiresAt = { $lt: now };
    } else if (status === "disabled") {
      query.isActive = false;
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [coupons, total, allCouponsForSummary] = await Promise.all([
      Coupon.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate("applicableProducts", "name category price images")
        .lean(),
      Coupon.countDocuments(query),
      Coupon.find()
        .select("isActive startsAt expiresAt usageLimit usedCount")
        .lean(),
    ]);

    let activeCoupons = 0;
    let expiredCoupons = 0;
    let totalRedemptions = 0;

    for (const c of allCouponsForSummary) {
      totalRedemptions += c.usedCount || 0;
      const st = computeCouponLifecycleStatus(c, now);
      if (st === "active") activeCoupons += 1;
      if (st === "expired") expiredCoupons += 1;
    }

    const enriched = coupons.map((c) => ({
      ...c,
      lifecycleStatus: computeCouponLifecycleStatus(c, now),
    }));

    res.json({
      message: "Coupons retrieved successfully",
      data: {
        summary: {
          totalCoupons: allCouponsForSummary.length,
          activeCoupons,
          expiredCoupons,
          totalRedemptions,
        },
        data: enriched,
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

async function getAdminCouponById(req, res, next) {
  try {
    const coupon = await Coupon.findById(req.params.id)
      .populate("applicableProducts", "name category price images")
      .lean();

    if (!coupon) {
      return res.status(404).json({ message: "Coupon not found" });
    }

    res.json({
      message: "Coupon retrieved successfully",
      data: {
        ...coupon,
        lifecycleStatus: computeCouponLifecycleStatus(coupon),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createAdminCoupon(req, res, next) {
  try {
    const payload = { ...req.body };
    if (payload.scope !== "categories") payload.applicableCategories = [];
    if (payload.scope !== "products") payload.applicableProducts = [];

    const existing = await Coupon.exists({ code: payload.code });
    if (existing) {
      return res
        .status(409)
        .json({ message: `Coupon code "${payload.code}" already exists` });
    }

    const created = await Coupon.create(payload);
    res.status(201).json({
      message: "Coupon created successfully",
      data: created,
    });
  } catch (err) {
    next(err);
  }
}

async function updateAdminCoupon(req, res, next) {
  try {
    const payload = { ...req.body };
    if (payload.scope === "all") {
      payload.applicableCategories = [];
      payload.applicableProducts = [];
    } else if (payload.scope === "categories") {
      payload.applicableProducts = [];
    } else if (payload.scope === "products") {
      payload.applicableCategories = [];
    }

    if (payload.code) {
      const duplicate = await Coupon.exists({
        code: payload.code,
        _id: { $ne: req.params.id },
      });
      if (duplicate) {
        return res
          .status(409)
          .json({ message: `Coupon code "${payload.code}" already exists` });
      }
    }

    const updated = await Coupon.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    })
      .populate("applicableProducts", "name category price images")
      .lean();

    if (!updated) {
      return res.status(404).json({ message: "Coupon not found" });
    }

    res.json({
      message: "Coupon updated successfully",
      data: {
        ...updated,
        lifecycleStatus: computeCouponLifecycleStatus(updated),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function toggleCouponStatus(req, res, next) {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ message: "Coupon not found" });
    }
    coupon.isActive = !coupon.isActive;
    await coupon.save();

    res.json({
      message: coupon.isActive ? "Coupon activated" : "Coupon disabled",
      data: {
        ...coupon.toObject(),
        lifecycleStatus: computeCouponLifecycleStatus(coupon),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function deleteAdminCoupon(req, res, next) {
  try {
    const deleted = await Coupon.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ message: "Coupon not found" });
    }
    res.json({
      message: "Coupon deleted successfully",
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

async function validateCouponEndpoint(req, res, next) {
  try {
    const result = await evaluateCoupon({
      code: req.body.code,
      userId: req.user?._id,
      customerEmail: req.body.customerEmail || req.user?.email,
      items: req.body.items || [],
      subtotal: req.body.subtotal,
    });

    if (!result.valid) {
      return res.status(400).json({ message: result.message });
    }

    res.json({
      message: `Coupon ${result.coupon.code} applied!`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  evaluateCoupon,
  listAdminCoupons,
  getAdminCouponById,
  createAdminCoupon,
  updateAdminCoupon,
  toggleCouponStatus,
  deleteAdminCoupon,
  validateCouponEndpoint,
};
