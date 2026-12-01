const { z } = require("zod");

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

const idParam = z.object({
  id: objectIdSchema,
});

const adjustStockSchema = z.object({
  productId: objectIdSchema,
  type: z.enum(["in", "out", "adjustment"]),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .nonnegative("Quantity must be 0 or greater"),
  reason: z.string().trim().min(1, "Reason is required").max(300),
  reference: z.string().trim().max(120).optional(),
});

const updateThresholdSchema = z.object({
  minStockThreshold: z.coerce
    .number()
    .int("Threshold must be a whole number")
    .nonnegative("Threshold must be 0 or greater"),
});

module.exports = {
  idParam,
  adjustStockSchema,
  updateThresholdSchema,
};
