const { Schema, model } = require("mongoose");

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, index: true, sparse: true },
    description: { type: String, required: true },
    brand: { type: Schema.Types.ObjectId, ref: "Brand", required: true },
    category: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, min: 0 },
    costPrice: { type: Number, min: 0, default: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    minStockThreshold: { type: Number, min: 0, default: 10 },
    images: [{ type: String }],
    specifications: [
      {
        key: { type: String, required: true },
        value: { type: String, required: true },
      },
    ],
    features: [{ type: String }],
    colors: [
      {
        name: { type: String },
        value: { type: String },
      },
    ],
    sizes: [{ type: String }],
    dimensions: [{ type: String }],
    isFeatured: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["Draft", "Published", "Archived", "Active"],
      default: "Published",
    },
    seo: {
      metaTitle: { type: String, trim: true },
      metaDescription: { type: String, trim: true },
    },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

productSchema.index({ name: 1 });
productSchema.index({ category: 1 });
productSchema.index({ status: 1, createdAt: -1 });

module.exports = model("Product", productSchema);
