const { z } = require("zod");

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

const idParam = z.object({
  id: objectIdSchema,
});

const optionalDate = z
  .union([z.string().trim(), z.date(), z.null()])
  .optional()
  .transform((val) => {
    if (!val) return null;
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  });

const optionalPositiveNumber = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined || val === null || val === "") return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  });

const couponBaseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Coupon code must be at least 2 characters")
    .max(40, "Coupon code is too long")
    .regex(/^[A-Za-z0-9_-]+$/, "Code may only contain letters, numbers, - and _")
    .transform((v) => v.toUpperCase()),
  description: z.string().trim().max(300).optional().default(""),
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.coerce.number().positive("Discount value must be greater than 0"),
  minOrderAmount: z.coerce.number().nonnegative().optional().default(0),
  maxDiscountAmount: optionalPositiveNumber,
  startsAt: optionalDate,
  expiresAt: optionalDate,
  usageLimit: optionalPositiveNumber,
  perUserLimit: optionalPositiveNumber,
  firstOrderOnly: z.boolean().optional().default(false),
  scope: z.enum(["all", "categories", "products"]).optional().default("all"),
  applicableCategories: z.array(z.string().trim().min(1)).optional().default([]),
  applicableProducts: z.array(objectIdSchema).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

function validateCouponRules(data, ctx) {
  if (data.discountType === "percentage" && data.discountValue > 100) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["discountValue"],
      message: "Percentage discount cannot exceed 100%",
    });
  }
  if (data.maxDiscountAmount !== null && data.maxDiscountAmount !== undefined && data.maxDiscountAmount < 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["maxDiscountAmount"],
      message: "Maximum discount amount must be non-negative",
    });
  }
  if (data.usageLimit !== null && data.usageLimit !== undefined && data.usageLimit < 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["usageLimit"],
      message: "Usage limit must be at least 1",
    });
  }
  if (data.perUserLimit !== null && data.perUserLimit !== undefined && data.perUserLimit < 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["perUserLimit"],
      message: "Per-user limit must be at least 1",
    });
  }
  if (data.startsAt && data.expiresAt && data.expiresAt <= data.startsAt) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["expiresAt"],
      message: "Expiry date must be after start date",
    });
  }
  if (data.scope === "categories" && (!data.applicableCategories || data.applicableCategories.length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["applicableCategories"],
      message: "Select at least one category for a category-specific coupon",
    });
  }
  if (data.scope === "products" && (!data.applicableProducts || data.applicableProducts.length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["applicableProducts"],
      message: "Select at least one product for a product-specific coupon",
    });
  }
}

const createCouponSchema = couponBaseSchema.superRefine(validateCouponRules);

const updateCouponSchema = couponBaseSchema
  .partial()
  .superRefine((data, ctx) => {
    if (data.discountType === "percentage" && data.discountValue !== undefined && data.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Percentage discount cannot exceed 100%",
      });
    }
    if (data.startsAt && data.expiresAt && data.expiresAt <= data.startsAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["expiresAt"],
        message: "Expiry date must be after start date",
      });
    }
    if (data.scope === "categories" && data.applicableCategories && data.applicableCategories.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["applicableCategories"],
        message: "Select at least one category",
      });
    }
    if (data.scope === "products" && data.applicableProducts && data.applicableProducts.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["applicableProducts"],
        message: "Select at least one product",
      });
    }
  });

const validateCouponApplySchema = z.object({
  code: z.string().trim().min(1, "Coupon code is required"),
  customerEmail: z.string().trim().email().optional(),
  subtotal: z.coerce.number().nonnegative().optional(),
  items: z
    .array(
      z.object({
        product: z.string().optional(),
        category: z.string().optional(),
        price: z.coerce.number().nonnegative(),
        quantity: z.coerce.number().int().min(1),
      }),
    )
    .optional()
    .default([]),
});

module.exports = {
  idParam,
  createCouponSchema,
  updateCouponSchema,
  validateCouponApplySchema,
};
