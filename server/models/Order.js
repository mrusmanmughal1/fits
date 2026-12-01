const { Schema, model, Types } = require("mongoose");

const orderItemSchema = new Schema(
  {
    product: { type: Types.ObjectId, ref: "Product" },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    image: { type: String },
  },
  { _id: false },
);

const shippingAddressSchema = new Schema(
  {
    line1: { type: String },
    line2: { type: String },
    city: { type: String },
    state: { type: String },
    postalCode: { type: String },
    country: { type: String },
  },
  { _id: false },
);

const refundHistoryItemSchema = new Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true },
    refundedAt: { type: Date, default: Date.now },
    refundedBy: { type: Types.ObjectId, ref: "User" },
    restocked: { type: Boolean, default: false },
  },
  { _id: false },
);

const statusHistoryItemSchema = new Schema(
  {
    status: { type: String, required: true },
    note: { type: String },
    updatedAt: { type: Date, default: Date.now },
    updatedBy: { type: Types.ObjectId, ref: "User" },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, unique: true, index: true, sparse: true },
    user: { type: Types.ObjectId, ref: "User" },
    customerName: { type: String },
    customerEmail: { type: String },
    customerPhone: { type: String },
    items: { type: [orderItemSchema], default: [] },
    subtotal: { type: Number, min: 0, default: 0 },
    shippingCost: { type: Number, min: 0, default: 0 },
    taxAmount: { type: Number, min: 0, default: 0 },
    discountAmount: { type: Number, min: 0, default: 0 },
    couponCode: { type: String, uppercase: true, trim: true },
    totalAmount: { type: Number, required: true, min: 0, default: 0 },
    status: {
      type: String,
      enum: [
        "Pending",
        "Processing",
        "Shipped",
        "Delivered",
        "Cancelled",
        "Refunded",
      ],
      default: "Pending",
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ["card", "cod", "bank_transfer", "wallet"],
      default: "card",
    },
    paymentStatus: {
      type: String,
      enum: ["Pending", "Paid", "Failed", "Partially Refunded", "Refunded"],
      default: "Pending",
      index: true,
    },
    paymentDetails: {
      transactionId: { type: String },
      cardLast4: { type: String },
      cardBrand: { type: String },
      paidAt: { type: Date },
    },
    shippingAddress: { type: shippingAddressSchema },
    notes: { type: String },
    cancellation: {
      cancelledAt: { type: Date },
      reason: { type: String },
      cancelledBy: { type: Types.ObjectId, ref: "User" },
      restocked: { type: Boolean, default: false },
    },
    refund: {
      status: {
        type: String,
        enum: ["None", "Partial", "Full"],
        default: "None",
      },
      totalRefunded: { type: Number, min: 0, default: 0 },
      history: { type: [refundHistoryItemSchema], default: [] },
    },
    statusHistory: { type: [statusHistoryItemSchema], default: [] },
  },
  { timestamps: true },
);

orderSchema.pre("save", function (next) {
  if (!this.orderNumber) {
    const now = new Date();
    const datePart = `${now.getUTCFullYear()}${String(
      now.getUTCMonth() + 1,
    ).padStart(2, "0")}${String(now.getUTCDate()).padStart(2, "0")}`;
    const randPart = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.orderNumber = `ORD-${datePart}-${randPart}`;
  }
  if (!this.statusHistory || this.statusHistory.length === 0) {
    this.statusHistory = [
      {
        status: this.status || "Pending",
        note: "Order created",
        updatedAt: this.createdAt || new Date(),
      },
    ];
  }
  next();
});

module.exports = model("Order", orderSchema);
