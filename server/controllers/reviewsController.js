const mongoose = require("mongoose");
const Review = require("../models/Review");
const Product = require("../models/Product");
const Order = require("../models/Order");
const User = require("../models/User");

// Approved or legacy reviews (created before moderation status existed)
const PUBLIC_APPROVED_FILTER = {
  $or: [{ status: "approved" }, { status: { $exists: false } }],
};

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatPopulatedUser(user) {
  if (!user) return { _id: "", name: "Anonymous" };
  const fullName = [user.firstname, user.lastname]
    .filter(Boolean)
    .join(" ")
    .trim();
  return {
    ...user,
    name: user.name || fullName || user.email || "Customer",
  };
}

async function recalculateRating(productId) {
  const objId =
    typeof productId === "string"
      ? mongoose.Types.ObjectId.createFromHexString(productId)
      : productId;

  const result = await Review.aggregate([
    {
      $match: {
        product: objId,
        ...PUBLIC_APPROVED_FILTER,
      },
    },
    {
      $group: {
        _id: "$product",
        averageRating: { $avg: "$rating" },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  if (result.length > 0) {
    await Product.findByIdAndUpdate(objId, {
      averageRating: Math.round(result[0].averageRating * 10) / 10,
      reviewCount: result[0].reviewCount,
    });
  } else {
    await Product.findByIdAndUpdate(objId, {
      averageRating: 0,
      reviewCount: 0,
    });
  }
}

// ─── Public / Storefront Controllers ────────────────────────────────────────

/**
 * GET /api/v1/products/:productId/reviews
 * Public – paginated list of approved reviews for a product
 */
async function listReviews(req, res, next) {
  try {
    const { productId } = req.params;
    const { page = 1, limit = 10, sort = "-createdAt", rating } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const filter = {
      product: productId,
      ...PUBLIC_APPROVED_FILTER,
    };
    if (rating && Number(rating) >= 1 && Number(rating) <= 5) {
      filter.rating = Number(rating);
    }

    const [reviewsRaw, total] = await Promise.all([
      Review.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(Number(limit))
        .populate("user", "firstname lastname email avatar")
        .lean(),
      Review.countDocuments(filter),
    ]);

    const reviews = reviewsRaw.map((r) => ({
      ...r,
      status: r.status || "approved",
      user: formatPopulatedUser(r.user),
    }));

    let userReviewId = null;
    if (req.user) {
      const own = await Review.findOne({
        product: productId,
        user: req.user._id,
      })
        .select("_id")
        .lean();
      if (own) userReviewId = own._id;
    }

    res.json({
      message: "Reviews retrieved successfully",
      data: {
        data: reviews,
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
        userReviewId,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/products/:productId/reviews
 * Protected – authenticated user submits a review
 */
async function createReview(req, res, next) {
  try {
    const { productId } = req.params;
    const userId = req.user._id;

    const product = await Product.findById(productId).lean();
    if (!product) return res.status(404).json({ message: "Product not found" });

    // Automatically check whether this customer purchased the product
    const purchaseOr = [{ user: userId }];
    if (req.user.email) {
      purchaseOr.push({
        customerEmail: {
          $regex: `^${req.user.email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i",
        },
      });
    }

    const verifiedOrder = await Order.exists({
      $or: purchaseOr,
      "items.product": product._id,
      status: { $nin: ["Cancelled", "Refunded"] },
    });

    const review = await Review.create({
      product: productId,
      user: userId,
      ...req.body,
      isVerifiedPurchase: Boolean(verifiedOrder),
      status: "pending",
    });

    await recalculateRating(review.product);

    const populated = await Review.findById(review._id)
      .populate("user", "firstname lastname email avatar")
      .lean();

    res.status(201).json({
      message: "Review submitted and awaiting moderation",
      data: {
        ...populated,
        user: formatPopulatedUser(populated.user),
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ message: "You have already reviewed this product" });
    }
    next(err);
  }
}

/**
 * PUT /api/v1/products/:productId/reviews/:id
 * Protected – owner updates their own review
 */
async function updateReview(req, res, next) {
  try {
    const { id, productId } = req.params;
    const userId = req.user._id;

    const review = await Review.findOne({ _id: id, product: productId });
    if (!review) return res.status(404).json({ message: "Review not found" });

    if (String(review.user) !== String(userId)) {
      return res
        .status(403)
        .json({ message: "Not authorized to update this review" });
    }

    Object.assign(review, req.body);
    await review.save();
    await recalculateRating(review.product);

    const populated = await Review.findById(review._id)
      .populate("user", "firstname lastname email avatar")
      .lean();

    res.json({
      message: "Review updated successfully",
      data: {
        ...populated,
        user: formatPopulatedUser(populated.user),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/products/:productId/reviews/:id
 * Protected – owner or admin deletes a review
 */
async function deleteReview(req, res, next) {
  try {
    const { id, productId } = req.params;
    const userId = req.user._id;
    const isAdmin = req.user.role === "admin";

    const review = await Review.findOne({ _id: id, product: productId });
    if (!review) return res.status(404).json({ message: "Review not found" });

    if (!isAdmin && String(review.user) !== String(userId)) {
      return res
        .status(403)
        .json({ message: "Not authorized to delete this review" });
    }

    const productRef = review.product;
    await review.deleteOne();
    await recalculateRating(productRef);

    res.json({ message: "Review deleted successfully", data: null });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/products/:productId/reviews/summary
 * Public – rating distribution summary for approved reviews
 */
async function reviewSummary(req, res, next) {
  try {
    const { productId } = req.params;

    const [distribution, product] = await Promise.all([
      Review.aggregate([
        {
          $match: {
            product: mongoose.Types.ObjectId.createFromHexString(productId),
            ...PUBLIC_APPROVED_FILTER,
          },
        },
        { $group: { _id: "$rating", count: { $sum: 1 } } },
        { $sort: { _id: -1 } },
      ]),
      Product.findById(productId).select("averageRating reviewCount").lean(),
    ]);

    if (!product)
      return res.status(404).json({ message: "Product not found" });

    const ratingMap = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const d of distribution) ratingMap[d._id] = d.count;

    res.json({
      message: "Review summary retrieved successfully",
      data: {
        averageRating: product.averageRating,
        reviewCount: product.reviewCount,
        distribution: ratingMap,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ─── Admin Moderation Controllers ───────────────────────────────────────────

/**
 * GET /api/v1/admin/reviews
 * Admin – view, search, and filter all customer reviews
 */
async function listAdminReviews(req, res, next) {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      rating = "all",
      status = "all",
      verified = "all",
      sort = "newest",
    } = req.query;

    const query = {};

    if (rating && rating !== "all") {
      const r = Number(rating);
      if (r >= 1 && r <= 5) query.rating = r;
    }

    if (status && status !== "all") {
      if (status === "approved") {
        query.$or = [{ status: "approved" }, { status: { $exists: false } }];
      } else {
        query.status = status;
      }
    }

    if (verified === "true") {
      query.isVerifiedPurchase = true;
    } else if (verified === "false") {
      query.isVerifiedPurchase = false;
    }

    if (search && String(search).trim()) {
      const term = String(search).trim();
      const [matchedProducts, matchedUsers] = await Promise.all([
        Product.find({ name: { $regex: term, $options: "i" } })
          .select("_id")
          .lean(),
        User.find({
          $or: [
            { firstname: { $regex: term, $options: "i" } },
            { lastname: { $regex: term, $options: "i" } },
            { email: { $regex: term, $options: "i" } },
          ],
        })
          .select("_id")
          .lean(),
      ]);

      const searchOr = [
        { title: { $regex: term, $options: "i" } },
        { comment: { $regex: term, $options: "i" } },
      ];
      if (matchedProducts.length > 0) {
        searchOr.push({ product: { $in: matchedProducts.map((p) => p._id) } });
      }
      if (matchedUsers.length > 0) {
        searchOr.push({ user: { $in: matchedUsers.map((u) => u._id) } });
      }

      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchOr }];
        delete query.$or;
      } else {
        query.$or = searchOr;
      }
    }

    let sortObj = { createdAt: -1 };
    if (sort === "oldest") sortObj = { createdAt: 1 };
    else if (sort === "highest") sortObj = { rating: -1, createdAt: -1 };
    else if (sort === "lowest") sortObj = { rating: 1, createdAt: -1 };

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [reviewsRaw, total, summaryAgg, ratingDistAgg] = await Promise.all([
      Review.find(query)
        .sort(sortObj)
        .skip(skip)
        .limit(limitNum)
        .populate("product", "name category images slug")
        .populate("user", "firstname lastname email avatar")
        .populate("moderatedBy", "firstname lastname email")
        .lean(),
      Review.countDocuments(query),
      Review.aggregate([
        {
          $addFields: {
            effStatus: { $ifNull: ["$status", "approved"] },
          },
        },
        {
          $group: {
            _id: null,
            totalReviews: { $sum: 1 },
            pendingReviews: {
              $sum: { $cond: [{ $eq: ["$effStatus", "pending"] }, 1, 0] },
            },
            approvedReviews: {
              $sum: { $cond: [{ $eq: ["$effStatus", "approved"] }, 1, 0] },
            },
            rejectedReviews: {
              $sum: { $cond: [{ $eq: ["$effStatus", "rejected"] }, 1, 0] },
            },
            verifiedPurchasesCount: {
              $sum: { $cond: ["$isVerifiedPurchase", 1, 0] },
            },
            averageRating: { $avg: "$rating" },
          },
        },
      ]),
      Review.aggregate([{ $group: { _id: "$rating", count: { $sum: 1 } } }]),
    ]);

    const ratingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const row of ratingDistAgg) {
      if (row._id >= 1 && row._id <= 5) {
        ratingDistribution[row._id] = row.count;
      }
    }

    const s = summaryAgg[0] || {};
    const reviews = reviewsRaw.map((r) => ({
      ...r,
      status: r.status || "approved",
      user: formatPopulatedUser(r.user),
      moderatedBy: r.moderatedBy ? formatPopulatedUser(r.moderatedBy) : undefined,
    }));

    res.json({
      message: "Admin reviews retrieved successfully",
      data: {
        summary: {
          totalReviews: s.totalReviews || 0,
          pendingReviews: s.pendingReviews || 0,
          approvedReviews: s.approvedReviews || 0,
          rejectedReviews: s.rejectedReviews || 0,
          verifiedPurchasesCount: s.verifiedPurchasesCount || 0,
          averageRating: Number((s.averageRating || 0).toFixed(1)),
          ratingDistribution,
        },
        data: reviews,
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

/**
 * PATCH /api/v1/admin/reviews/:id/status
 * Admin – approve or reject a customer review
 */
async function moderateAdminReview(req, res, next) {
  try {
    const { status, rejectionReason } = req.body;
    const review = await Review.findById(req.params.id);

    if (!review) {
      return res.status(404).json({ message: "Review not found" });
    }

    review.status = status;
    review.moderatedAt = new Date();
    review.moderatedBy = req.user?._id;
    review.rejectionReason =
      status === "rejected" ? rejectionReason || undefined : undefined;

    await review.save();
    await recalculateRating(review.product);

    const populated = await Review.findById(review._id)
      .populate("product", "name category images slug")
      .populate("user", "firstname lastname email avatar")
      .populate("moderatedBy", "firstname lastname email")
      .lean();

    res.json({
      message:
        status === "approved"
          ? "Review approved and published"
          : status === "rejected"
            ? "Review rejected"
            : "Review moved to pending",
      data: {
        ...populated,
        user: formatPopulatedUser(populated.user),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/admin/reviews/:id
 * Admin – permanently delete an inappropriate review
 */
async function deleteAdminReview(req, res, next) {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ message: "Review not found" });
    }

    const productRef = review.product;
    await review.deleteOne();
    await recalculateRating(productRef);

    res.json({
      message: "Review deleted successfully",
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listReviews,
  createReview,
  updateReview,
  deleteReview,
  reviewSummary,
  listAdminReviews,
  moderateAdminReview,
  deleteAdminReview,
};
