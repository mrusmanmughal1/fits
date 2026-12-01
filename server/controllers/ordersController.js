const Order = require("../models/Order");
const Product = require("../models/Product");
const StockMovement = require("../models/StockMovement");
const Coupon = require("../models/Coupon");
const { evaluateCoupon } = require("./couponsController");

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

async function restockOrderItems(items = [], { reason, reference, performedBy } = {}) {
  for (const item of items) {
    if (!item.product || !OBJECT_ID_RE.test(String(item.product))) continue;
    const qty = Math.max(1, Number(item.quantity || 1));
    const prod = await Product.findById(item.product).select("stock");
    if (!prod) continue;

    const previousStock = Number(prod.stock || 0);
    const newStock = previousStock + qty;
    prod.stock = newStock;
    await prod.save();

    await StockMovement.create({
      product: prod._id,
      type: "in",
      quantity: qty,
      delta: qty,
      previousStock,
      newStock,
      reason: reason || "Order restock",
      reference: reference || undefined,
      performedBy: performedBy || undefined,
    });
  }
}

async function listAdminOrders(req, res, next) {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      paymentStatus,
      startDate,
      endDate,
      sort = "-createdAt",
    } = req.query;

    const query = {};

    if (search && String(search).trim()) {
      const term = String(search).trim();
      const orConditions = [
        { orderNumber: { $regex: term, $options: "i" } },
        { customerName: { $regex: term, $options: "i" } },
        { customerEmail: { $regex: term, $options: "i" } },
        { customerPhone: { $regex: term, $options: "i" } },
      ];
      if (OBJECT_ID_RE.test(term)) {
        orConditions.push({ _id: term });
      }
      query.$or = orConditions;
    }

    if (status && status !== "all") {
      query.status = status;
    }

    if (paymentStatus && paymentStatus !== "all") {
      query.paymentStatus = paymentStatus;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        const start = new Date(startDate);
        if (!Number.isNaN(start.getTime())) {
          start.setUTCHours(0, 0, 0, 0);
          query.createdAt.$gte = start;
        }
      }
      if (endDate) {
        const end = new Date(endDate);
        if (!Number.isNaN(end.getTime())) {
          end.setUTCHours(23, 59, 59, 999);
          query.createdAt.$lte = end;
        }
      }
      if (Object.keys(query.createdAt).length === 0) {
        delete query.createdAt;
      }
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [orders, total, statusCountsAgg] = await Promise.all([
      Order.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limitNum)
        .populate("user", "firstname lastname email phone")
        .lean(),
      Order.countDocuments(query),
      Order.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const statusCounts = {
      all: 0,
      Pending: 0,
      Processing: 0,
      Shipped: 0,
      Delivered: 0,
      Cancelled: 0,
      Refunded: 0,
    };

    for (const row of statusCountsAgg) {
      if (row._id && row._id in statusCounts) {
        statusCounts[row._id] = row.count;
      }
      statusCounts.all += row.count;
    }

    res.json({
      message: "Orders retrieved successfully",
      data: {
        data: orders,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
        statusCounts,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getAdminOrderById(req, res, next) {
  try {
    const order = await Order.findById(req.params.id)
      .populate("user", "firstname lastname email phone status isEmailVerified createdAt")
      .populate("items.product", "name slug images stock category")
      .populate("cancellation.cancelledBy", "firstname lastname email")
      .populate("refund.history.refundedBy", "firstname lastname email")
      .populate("statusHistory.updatedBy", "firstname lastname email")
      .lean();

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    res.json({
      message: "Order retrieved successfully",
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

async function updateOrderStatus(req, res, next) {
  try {
    const { status, paymentStatus, note } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const changes = [];

    if (status && status !== order.status) {
      order.status = status;
      changes.push(`Status changed to ${status}`);
    }

    if (paymentStatus && paymentStatus !== order.paymentStatus) {
      order.paymentStatus = paymentStatus;
      if (paymentStatus === "Paid" && !order.paymentDetails?.paidAt) {
        order.paymentDetails = {
          ...(order.paymentDetails || {}),
          paidAt: new Date(),
        };
      }
      changes.push(`Payment marked as ${paymentStatus}`);
    }

    if (changes.length > 0 || note) {
      order.statusHistory.push({
        status: order.status,
        note: note || changes.join(" · "),
        updatedAt: new Date(),
        updatedBy: req.user?._id,
      });
    }

    await order.save();

    const populated = await Order.findById(order._id)
      .populate("user", "firstname lastname email phone status isEmailVerified createdAt")
      .populate("items.product", "name slug images stock category")
      .populate("cancellation.cancelledBy", "firstname lastname email")
      .populate("refund.history.refundedBy", "firstname lastname email")
      .populate("statusHistory.updatedBy", "firstname lastname email")
      .lean();

    res.json({
      message: "Order updated successfully",
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

async function cancelOrder(req, res, next) {
  try {
    const { reason, restockItems = true } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (order.status === "Cancelled") {
      return res.status(400).json({ message: "Order is already cancelled" });
    }

    if (order.status === "Delivered" || order.status === "Refunded") {
      return res.status(400).json({
        message: `Cannot cancel an order with status "${order.status}". Issue a refund instead.`,
      });
    }

    let restocked = false;
    if (restockItems && !order.cancellation?.restocked) {
      await restockOrderItems(order.items, {
        reason: `Order cancelled: ${reason}`,
        reference: order.orderNumber || String(order._id),
        performedBy: req.user?._id,
      });
      restocked = true;
    }

    order.status = "Cancelled";
    order.cancellation = {
      cancelledAt: new Date(),
      reason,
      cancelledBy: req.user?._id,
      restocked,
    };

    order.statusHistory.push({
      status: "Cancelled",
      note: `Cancelled: ${reason}${restocked ? " (Items restocked)" : ""}`,
      updatedAt: new Date(),
      updatedBy: req.user?._id,
    });

    await order.save();

    const populated = await Order.findById(order._id)
      .populate("user", "firstname lastname email phone status isEmailVerified createdAt")
      .populate("items.product", "name slug images stock category")
      .populate("cancellation.cancelledBy", "firstname lastname email")
      .populate("refund.history.refundedBy", "firstname lastname email")
      .populate("statusHistory.updatedBy", "firstname lastname email")
      .lean();

    res.json({
      message: "Order cancelled successfully",
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

async function refundOrder(req, res, next) {
  try {
    const { amount, reason, restockItems = false } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const alreadyRefunded = Number(order.refund?.totalRefunded || 0);
    const remaining = Number(
      Math.max(0, Number(order.totalAmount || 0) - alreadyRefunded).toFixed(2),
    );

    if (remaining <= 0) {
      return res
        .status(400)
        .json({ message: "This order has already been fully refunded" });
    }

    const refundAmount = Number(Number(amount).toFixed(2));
    if (refundAmount > remaining) {
      return res.status(400).json({
        message: `Refund amount ($${refundAmount.toFixed(2)}) exceeds remaining refundable balance ($${remaining.toFixed(2)})`,
      });
    }

    let restocked = false;
    if (restockItems) {
      await restockOrderItems(order.items, {
        reason: `Order refund: ${reason}`,
        reference: order.orderNumber || String(order._id),
        performedBy: req.user?._id,
      });
      restocked = true;
    }

    const nextTotalRefunded = Number(
      (alreadyRefunded + refundAmount).toFixed(2),
    );
    const isFullRefund = nextTotalRefunded >= Number(order.totalAmount || 0);

    if (!order.refund) {
      order.refund = { status: "None", totalRefunded: 0, history: [] };
    }

    order.refund.totalRefunded = nextTotalRefunded;
    order.refund.status = isFullRefund ? "Full" : "Partial";
    order.refund.history.push({
      amount: refundAmount,
      reason,
      refundedAt: new Date(),
      refundedBy: req.user?._id,
      restocked,
    });

    order.paymentStatus = isFullRefund ? "Refunded" : "Partially Refunded";
    if (isFullRefund) {
      order.status = "Refunded";
    }

    order.statusHistory.push({
      status: order.status,
      note: `${isFullRefund ? "Full" : "Partial"} refund of $${refundAmount.toFixed(2)}: ${reason}${restocked ? " (Items restocked)" : ""}`,
      updatedAt: new Date(),
      updatedBy: req.user?._id,
    });

    await order.save();

    const populated = await Order.findById(order._id)
      .populate("user", "firstname lastname email phone status isEmailVerified createdAt")
      .populate("items.product", "name slug images stock category")
      .populate("cancellation.cancelledBy", "firstname lastname email")
      .populate("refund.history.refundedBy", "firstname lastname email")
      .populate("statusHistory.updatedBy", "firstname lastname email")
      .lean();

    res.json({
      message: `${isFullRefund ? "Full" : "Partial"} refund of $${refundAmount.toFixed(2)} processed`,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

async function createOrder(req, res, next) {
  try {
    const body = req.body;
    const normalizedItems = body.items.map((item) => ({
      ...(item.product && OBJECT_ID_RE.test(item.product)
        ? { product: item.product }
        : {}),
      name: item.name,
      price: Number(item.price),
      quantity: Number(item.quantity),
      image: item.image,
    }));

    const computedSubtotal =
      body.subtotal !== undefined
        ? Number(body.subtotal)
        : normalizedItems.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0,
          );

    let appliedDiscount = Number(body.discountAmount || 0);
    let appliedCouponCode;
    let appliedCouponId;

    if (body.couponCode) {
      const evalResult = await evaluateCoupon({
        code: body.couponCode,
        userId: req.user?._id,
        customerEmail: body.customerEmail || req.user?.email,
        items: normalizedItems,
        subtotal: computedSubtotal,
      });
      if (!evalResult.valid) {
        return res.status(400).json({ message: evalResult.message });
      }
      appliedDiscount = evalResult.discountAmount;
      appliedCouponCode = evalResult.coupon.code;
      appliedCouponId = evalResult.coupon._id;
    }

    const finalTotal = Number(
      Math.max(
        0,
        computedSubtotal +
          Number(body.shippingCost || 0) +
          Number(body.taxAmount || 0) -
          appliedDiscount,
      ).toFixed(2),
    );

    const isCard = body.paymentMethod === "card";

    const order = await Order.create({
      user: req.user?._id,
      customerName: body.customerName,
      customerEmail: body.customerEmail,
      customerPhone: body.customerPhone,
      items: normalizedItems,
      subtotal: Number(computedSubtotal.toFixed(2)),
      shippingCost: Number(body.shippingCost || 0),
      taxAmount: Number(body.taxAmount || 0),
      discountAmount: appliedDiscount,
      couponCode: appliedCouponCode,
      totalAmount: body.couponCode ? finalTotal : Number(body.totalAmount),
      status: "Pending",
      paymentMethod: body.paymentMethod || "card",
      paymentStatus: isCard ? "Paid" : "Pending",
      paymentDetails: {
        transactionId:
          body.paymentDetails?.transactionId ||
          (isCard
            ? `TXN-${Date.now().toString(36).toUpperCase()}`
            : undefined),
        cardLast4: body.paymentDetails?.cardLast4,
        cardBrand: body.paymentDetails?.cardBrand,
        paidAt: isCard ? new Date() : undefined,
      },
      shippingAddress: body.shippingAddress,
      notes: body.notes,
    });

    if (appliedCouponId) {
      await Coupon.findByIdAndUpdate(appliedCouponId, {
        $inc: { usedCount: 1 },
        $push: {
          usedBy: {
            user: req.user?._id,
            email: body.customerEmail
              ? String(body.customerEmail).trim().toLowerCase()
              : undefined,
            order: order._id,
            usedAt: new Date(),
          },
        },
      });
    }

    // Decrement product stock safely for valid product ObjectIds and record stock-out movement
    for (const item of normalizedItems) {
      if (item.product) {
        const prod = await Product.findById(item.product).select("stock");
        if (prod) {
          const previousStock = Number(prod.stock || 0);
          const newStock = Math.max(0, previousStock - item.quantity);
          prod.stock = newStock;
          await prod.save();

          await StockMovement.create({
            product: prod._id,
            type: "out",
            quantity: item.quantity,
            delta: newStock - previousStock,
            previousStock,
            newStock,
            reason: "Customer order placed",
            reference: order.orderNumber || String(order._id),
            performedBy: req.user?._id,
          });
        }
      }
    }

    res.status(201).json({
      message: "Order placed successfully",
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listAdminOrders,
  getAdminOrderById,
  updateOrderStatus,
  cancelOrder,
  refundOrder,
  createOrder,
};
