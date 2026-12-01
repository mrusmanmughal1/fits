const { z } = require("zod");

const specificationSchema = z.object({
  key: z.string().min(1, "Specification key is required"),
  value: z.string().min(1, "Specification value is required"),
});

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

const productStatusSchema = z
  .enum(["Draft", "Published", "Archived", "Active"])
  .transform((val) => (val === "Active" ? "Published" : val));

const seoSchema = z
  .object({
    metaTitle: z.string().trim().max(160).optional(),
    metaDescription: z.string().trim().max(320).optional(),
  })
  .optional();

const createProduct = z.object({
  name: z.string().min(1, "Name is required"),
  slug: z.string().trim().optional(),
  description: z.string().min(1, "Description is required"),
  brand: objectIdSchema,
  category: z.string().min(1, "Category is required"),
  price: z.coerce.number().nonnegative("Price must be a positive number"),
  discountPrice: z.coerce.number().nonnegative().optional(),
  costPrice: z.coerce.number().nonnegative().optional().default(0),
  stock: z.coerce.number().int().nonnegative().default(0),
  minStockThreshold: z.coerce.number().int().nonnegative().default(10),
  images: z.array(z.string().url("Must be a valid URL")).optional(),
  specifications: z.array(specificationSchema).optional(),
  features: z.array(z.string()).optional(),
  isFeatured: z.boolean().optional(),
  status: productStatusSchema.optional(),
  seo: seoSchema,
});

const updateProduct = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().trim().optional(),
  description: z.string().min(1).optional(),
  brand: objectIdSchema.optional(),
  category: z.string().min(1).optional(),
  price: z.coerce.number().nonnegative().optional(),
  discountPrice: z.coerce.number().nonnegative().optional(),
  costPrice: z.coerce.number().nonnegative().optional(),
  stock: z.coerce.number().int().nonnegative().optional(),
  minStockThreshold: z.coerce.number().int().nonnegative().optional(),
  images: z.array(z.string().url()).optional(),
  specifications: z.array(specificationSchema).optional(),
  features: z.array(z.string()).optional(),
  isFeatured: z.boolean().optional(),
  status: productStatusSchema.optional(),
  seo: seoSchema,
});

const bulkUpdateProducts = z
  .object({
    ids: z.array(objectIdSchema).min(1, "Select at least one product"),
    priceAction: z
      .object({
        mode: z.enum([
          "set",
          "increase_amount",
          "decrease_amount",
          "increase_percent",
          "decrease_percent",
        ]),
        value: z.coerce.number().nonnegative("Value must be non-negative"),
      })
      .optional(),
    discountPriceAction: z
      .object({
        mode: z.enum(["set", "clear", "percent_off"]),
        value: z.coerce.number().nonnegative().optional(),
      })
      .optional(),
    stockAction: z
      .object({
        mode: z.enum(["set", "increase", "decrease"]),
        value: z.coerce.number().int().nonnegative("Stock value must be a non-negative integer"),
      })
      .optional(),
    status: productStatusSchema.optional(),
  })
  .refine(
    (data) =>
      Boolean(
        data.priceAction ||
          data.discountPriceAction ||
          data.stockAction ||
          data.status,
      ),
    {
      message: "Provide at least one update action (price, discount, stock, or status)",
    },
  );

const bulkImportItemSchema = z.object({
  _id: z.string().trim().optional(),
  name: z.string().trim().min(1, "Name is required"),
  slug: z.string().trim().optional(),
  description: z.string().trim().optional(),
  brand: z.string().trim().optional(),
  category: z.string().trim().min(1, "Category is required"),
  price: z.coerce.number().nonnegative("Price must be >= 0"),
  discountPrice: z.coerce.number().nonnegative().optional(),
  stock: z.coerce.number().int().nonnegative().default(0),
  minStockThreshold: z.coerce.number().int().nonnegative().default(10),
  images: z.array(z.string().trim()).optional(),
  features: z.array(z.string().trim()).optional(),
  isFeatured: z.boolean().optional(),
  status: productStatusSchema.optional(),
  seo: seoSchema,
});

const bulkImportProducts = z.object({
  products: z
    .array(bulkImportItemSchema)
    .min(1, "Provide at least one product row to import")
    .max(500, "Maximum 500 products per import batch"),
});

const idParam = z.object({
  id: objectIdSchema,
});

module.exports = {
  createProduct,
  updateProduct,
  bulkUpdateProducts,
  bulkImportProducts,
  idParam,
};
