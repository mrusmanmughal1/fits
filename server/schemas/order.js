const { z } = require("zod");

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

const orderStatusEnum = z.enum([
  "Pending",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Refunded",
]);

const paymentStatusEnum = z.enum([
  "Pending",
  "Paid",
  "Failed",
  "Partially Refunded",
  "Refunded",
]);

const idParam = z.object({
  id: objectIdSchema,
});

const updateOrderStatus = z.object({
  status: orderStatusEnum.optional(),
  paymentStatus: paymentStatusEnum.optional(),
  note: z.string().trim().max(500).optional(),
}).refine((d) => Boolean(d.status || d.paymentStatus), {
  message: "Provide status or paymentStatus to update",
});

const cancelOrder = z.object({
  reason: z.string().trim().min(1, "Cancellation reason is required").max(500),
  restockItems: z.boolean().optional().default(true),
});

const refundOrder = z.object({
  amount: z.coerce.number().positive("Refund amount must be greater than 0"),
  reason: z.string().trim().min(1, "Refund reason is required").max(500),
  restockItems: z.boolean().optional().default(false),
});

const createOrder = z.object({
  customerName: z.string().trim().min(1, "Customer name is required"),
  customerEmail: z.string().trim().email("Valid email is required"),
  customerPhone: z.string().trim().optional(),
  items: z
    .array(
      z.object({
        product: z.string().optional(),
        name: z.string().min(1),
        price: z.coerce.number().nonnegative(),
        quantity: z.coerce.number().int().min(1),
        image: z.string().optional(),
      }),
    )
    .min(1, "Order must include at least one item"),
  subtotal: z.coerce.number().nonnegative().optional(),
  shippingCost: z.coerce.number().nonnegative().optional().default(0),
  taxAmount: z.coerce.number().nonnegative().optional().default(0),
  discountAmount: z.coerce.number().nonnegative().optional().default(0),
  couponCode: z.string().trim().max(40).optional(),
  totalAmount: z.coerce.number().nonnegative(),
  paymentMethod: z
    .enum(["card", "cod", "bank_transfer", "wallet"])
    .optional()
    .default("card"),
  paymentDetails: z
    .object({
      transactionId: z.string().optional(),
      cardLast4: z.string().optional(),
      cardBrand: z.string().optional(),
    })
    .optional(),
  shippingAddress: z
    .object({
      line1: z.string().optional(),
      line2: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      postalCode: z.string().optional(),
      country: z.string().optional(),
    })
    .optional(),
  notes: z.string().max(1000).optional(),
});

module.exports = {
  idParam,
  updateOrderStatus,
  cancelOrder,
  refundOrder,
  createOrder,
};
