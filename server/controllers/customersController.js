const { z } = require("zod");
const User = require("../models/User");
const Order = require("../models/Order");

const SENSITIVE_PROJECTION =
  "-password -refreshTokens -passwordResetTokenHash -passwordResetExpiresAt -emailVerificationTokenHash -emailVerificationExpiresAt";

const updateCustomerStatusSchema = z.object({
  status: z.enum(["active", "blocked"]),
});

async function listAdminCustomers(req, res, next) {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      status = "all",
      sort = "newest",
    } = req.query;

    const matchStage = { role: "user" };

    if (status && status !== "all") {
      matchStage.status = status;
    }

    if (search && String(search).trim()) {
      const term = String(search).trim();
      matchStage.$or = [
        { firstname: { $regex: term, $options: "i" } },
        { lastname: { $regex: term, $options: "i" } },
        { email: { $regex: term, $options: "i" } },
        { phone: { $regex: term, $options: "i" } },
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    let sortStage = { createdAt: -1 };
    if (sort === "oldest") sortStage = { createdAt: 1 };
    else if (sort === "spending") sortStage = { totalSpending: -1, createdAt: -1 };
    else if (sort === "orders") sortStage = { ordersCount: -1, createdAt: -1 };

    const [customers, total, countsAgg, totalSpendingAgg] = await Promise.all([
      User.aggregate([
        { $match: matchStage },
        {
          $lookup: {
            from: "orders",
            let: { userId: "$_id", userEmail: { $toLower: "$email" } },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $or: [
                      { $eq: ["$user", "$$userId"] },
                      {
                        $eq: [
                          { $toLower: { $ifNull: ["$customerEmail", ""] } },
                          "$$userEmail",
                        ],
                      },
                    ],
                  },
                },
              },
              {
                $project: {
                  totalAmount: 1,
                  status: 1,
                  refunded: { $ifNull: ["$refund.totalRefunded", 0] },
                  createdAt: 1,
                },
              },
            ],
            as: "orders",
          },
        },
        {
          $addFields: {
            ordersCount: { $size: "$orders" },
            totalSpending: {
              $round: [
                {
                  $sum: {
                    $map: {
                      input: {
                        $filter: {
                          input: "$orders",
                          as: "o",
                          cond: { $ne: ["$$o.status", "Cancelled"] },
                        },
                      },
                      as: "o",
                      in: {
                        $max: [
                          0,
                          {
                            $subtract: [
                              { $ifNull: ["$$o.totalAmount", 0] },
                              { $ifNull: ["$$o.refunded", 0] },
                            ],
                          },
                        ],
                      },
                    },
                  },
                },
                2,
              ],
            },
            lastOrderDate: { $max: "$orders.createdAt" },
            addressesCount: { $size: { $ifNull: ["$addresses", []] } },
          },
        },
        {
          $project: {
            password: 0,
            refreshTokens: 0,
            passwordResetTokenHash: 0,
            passwordResetExpiresAt: 0,
            emailVerificationTokenHash: 0,
            emailVerificationExpiresAt: 0,
            orders: 0,
          },
        },
        { $sort: sortStage },
        { $skip: skip },
        { $limit: limitNum },
      ]),
      User.countDocuments(matchStage),
      User.aggregate([
        { $match: { role: "user" } },
        {
          $group: {
            _id: null,
            totalCustomers: { $sum: 1 },
            activeCustomers: {
              $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] },
            },
            blockedCustomers: {
              $sum: { $cond: [{ $eq: ["$status", "blocked"] }, 1, 0] },
            },
          },
        },
      ]),
      Order.aggregate([
        { $match: { status: { $ne: "Cancelled" } } },
        {
          $group: {
            _id: null,
            total: {
              $sum: {
                $max: [
                  0,
                  {
                    $subtract: [
                      { $ifNull: ["$totalAmount", 0] },
                      { $ifNull: ["$refund.totalRefunded", 0] },
                    ],
                  },
                ],
              },
            },
          },
        },
      ]),
    ]);

    const c = countsAgg[0] || {};
    const totalCustomerRevenue = Number(
      ((totalSpendingAgg[0] && totalSpendingAgg[0].total) || 0).toFixed(2),
    );

    res.json({
      message: "Customers retrieved successfully",
      data: {
        summary: {
          totalCustomers: c.totalCustomers || 0,
          activeCustomers: c.activeCustomers || 0,
          blockedCustomers: c.blockedCustomers || 0,
          totalCustomerRevenue,
        },
        data: customers,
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

async function getAdminCustomerById(req, res, next) {
  try {
    const customer = await User.findById(req.params.id)
      .select(SENSITIVE_PROJECTION)
      .lean();

    if (!customer) {
      return res.status(404).json({ message: "Customer not found" });
    }

    const orders = await Order.find({
      $or: [
        { user: customer._id },
        {
          customerEmail: {
            $regex: `^${customer.email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
            $options: "i",
          },
        },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();

    let totalSpending = 0;
    let totalRefunded = 0;
    let completedOrders = 0;
    let pendingOrders = 0;
    let cancelledOrders = 0;

    for (const order of orders) {
      const refunded = Number(order.refund?.totalRefunded || 0);
      totalRefunded += refunded;

      if (order.status === "Cancelled") {
        cancelledOrders += 1;
      } else {
        totalSpending += Math.max(0, Number(order.totalAmount || 0) - refunded);
        if (order.status === "Delivered") completedOrders += 1;
        else if (
          order.status === "Pending" ||
          order.status === "Processing" ||
          order.status === "Shipped"
        ) {
          pendingOrders += 1;
        }
      }
    }

    totalSpending = Number(totalSpending.toFixed(2));
    totalRefunded = Number(totalRefunded.toFixed(2));

    const validOrderCount = orders.length - cancelledOrders;
    const averageOrderValue =
      validOrderCount > 0
        ? Number((totalSpending / validOrderCount).toFixed(2))
        : 0;

    // Combine saved profile addresses with unique shipping addresses from order history
    const savedAddresses = (customer.addresses || []).map((addr) => ({
      ...addr,
      source: "profile",
    }));

    const seenKeys = new Set(
      savedAddresses.map((a) =>
        [a.line1, a.city, a.postalCode, a.country]
          .map((x) => String(x || "").trim().toLowerCase())
          .join("|"),
      ),
    );

    const orderAddresses = [];
    for (const order of orders) {
      const addr = order.shippingAddress;
      if (!addr || (!addr.line1 && !addr.city)) continue;
      const key = [addr.line1, addr.city, addr.postalCode, addr.country]
        .map((x) => String(x || "").trim().toLowerCase())
        .join("|");
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        orderAddresses.push({
          ...addr,
          isDefault: false,
          source: "order",
          lastUsedOrderNumber: order.orderNumber,
        });
      }
    }

    res.json({
      message: "Customer profile retrieved successfully",
      data: {
        customer,
        metrics: {
          totalOrders: orders.length,
          completedOrders,
          pendingOrders,
          cancelledOrders,
          totalSpending,
          totalRefunded,
          averageOrderValue,
          lastOrderDate: orders[0]?.createdAt || null,
        },
        addresses: [...savedAddresses, ...orderAddresses],
        orders,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateCustomerStatus(req, res, next) {
  try {
    const { status } = req.body;
    const customer = await User.findById(req.params.id);

    if (!customer) {
      return res.status(404).json({ message: "Customer not found" });
    }

    if (String(customer._id) === String(req.user?._id)) {
      return res
        .status(400)
        .json({ message: "You cannot change your own account status" });
    }

    customer.status = status;
    if (status === "blocked") {
      // Revoke active refresh tokens immediately when blocking
      customer.refreshTokens = [];
    }
    await customer.save();

    const safeCustomer = await User.findById(customer._id)
      .select(SENSITIVE_PROJECTION)
      .lean();

    res.json({
      message:
        status === "blocked"
          ? "Customer account blocked successfully"
          : "Customer account unblocked successfully",
      data: safeCustomer,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listAdminCustomers,
  getAdminCustomerById,
  updateCustomerStatus,
  updateCustomerStatusSchema,
};
