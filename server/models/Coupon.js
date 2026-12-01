const { Schema, model, Types } = require("mongoose");

const couponUsageSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: "User" },
    email: { type: String, lowercase: true, trim: true },
    order: { type: Types.ObjectId, ref: "Order" },
    usedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const couponSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    description: { type: String, trim: true },
    discountType: {
      type: String,
      enum: ["percentage", "fixed"],
      required: true,
    },
    discountValue: {
      type: Number,
      required: true,
      min: 0,
    },
    minOrderAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
    maxDiscountAmount: {
      type: Number,
      min: 0,
      default: null,
    },
    startsAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    usageLimit: {
      type: Number,
      min: 1,
      default: null,
    },
    perUserLimit: {
      type: Number,
      min: 1,
      default: null,
    },
    usedCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    usedBy: {
      type: [couponUsageSchema],
      default: [],
    },
    firstOrderOnly: {
      type: Boolean,
      default: false,
    },
    scope: {
      type: String,
      enum: ["all", "categories", "products"],
      default: "all",
    },
    applicableCategories: {
      type: [String],
      default: [],
    },
    applicableProducts: {
      type: [{ type: Types.ObjectId, ref: "Product" }],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true },
);

module.exports = model("Coupon", couponSchema);
