const { z } = require("zod");

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

const idParam = z.object({
  id: z.string().min(1, "ID is required"),
});

const adminReviewIdParam = z.object({
  id: objectIdSchema,
});

const productIdParam = z.object({
  productId: z.string().min(1, "Product ID is required"),
});

const createReview = z.object({
  rating: z
    .number({ required_error: "Rating is required" })
    .int()
    .min(1, "Rating must be at least 1")
    .max(5, "Rating must be at most 5"),
  title: z.string().trim().max(120).optional(),
  comment: z
    .string({ required_error: "Comment is required" })
    .trim()
    .min(5, "Comment must be at least 5 characters")
    .max(2000, "Comment cannot exceed 2000 characters"),
});

const updateReview = createReview.partial();

const moderateReviewSchema = z.object({
  status: z.enum(["approved", "rejected", "pending"]),
  rejectionReason: z.string().trim().max(500).optional(),
});

module.exports = {
  idParam,
  adminReviewIdParam,
  productIdParam,
  createReview,
  updateReview,
  moderateReviewSchema,
};
