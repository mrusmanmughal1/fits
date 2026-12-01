const { Schema, model } = require("mongoose");

const categorySchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String },
    isActive: { type: Boolean, default: true },
    image: { type: String },
  },
  { timestamps: true },
);

module.exports = model("Category", categorySchema);
