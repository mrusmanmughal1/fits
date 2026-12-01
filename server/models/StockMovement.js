const { Schema, model, Types } = require("mongoose");

const stockMovementSchema = new Schema(
  {
    product: {
      type: Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["in", "out", "adjustment"],
      required: true,
      index: true,
    },
    quantity: { type: Number, required: true, min: 0 },
    delta: { type: Number, required: true },
    previousStock: { type: Number, required: true, min: 0 },
    newStock: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, trim: true },
    reference: { type: String, trim: true },
    performedBy: { type: Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

stockMovementSchema.index({ createdAt: -1 });

module.exports = model("StockMovement", stockMovementSchema);
