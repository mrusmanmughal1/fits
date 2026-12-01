const express = require("express");
const router = express.Router();

const productsCtrl = require("../controllers/productsController");
const brandsCtrl = require("../controllers/brandsController");
const categoriesCtrl = require("../controllers/categoriesController");
const dashboardCtrl = require("../controllers/dashboardController");
const ordersCtrl = require("../controllers/ordersController");
const inventoryCtrl = require("../controllers/inventoryController");
const customersCtrl = require("../controllers/customersController");
const couponsCtrl = require("../controllers/couponsController");
const reviewsCtrl = require("../controllers/reviewsController");
const reportsCtrl = require("../controllers/reportsController");
const validate = require("../middleware/validate");

const {
  createProduct,
  updateProduct,
  bulkUpdateProducts,
  bulkImportProducts,
  idParam: productIdParam,
} = require("../schemas/product");
const { createBrand, updateBrand, idParam: brandIdParam } = require("../schemas/brand");
const { createCategory, updateCategory, idParam: categoryIdParam } = require("../schemas/category");
const {
  idParam: orderIdParam,
  updateOrderStatus,
  cancelOrder,
  refundOrder,
} = require("../schemas/order");
const {
  idParam: inventoryIdParam,
  adjustStockSchema,
  updateThresholdSchema,
} = require("../schemas/inventory");
const {
  idParam: couponIdParam,
  createCouponSchema,
  updateCouponSchema,
} = require("../schemas/coupon");
const {
  adminReviewIdParam,
  moderateReviewSchema,
} = require("../schemas/review");

// =======================
// ADMIN - DASHBOARD
// =======================

/**
 * @swagger
 * tags:
 *   name: Admin Dashboard
 *   description: Admin endpoints for business overview metrics
 */

/**
 * @swagger
 * /api/v1/admin/dashboard:
 *   get:
 *     summary: Get business overview metrics for the admin dashboard
 *     tags: [Admin Dashboard]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: lowStockThreshold
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Maximum stock quantity considered low stock
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [daily, weekly, monthly, yearly]
 *           default: monthly
 *         description: Time aggregation period for revenue and orders overview charts
 *     responses:
 *       200:
 *         description: Dashboard overview retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin only
 */
router.get("/dashboard", dashboardCtrl.getDashboardOverview);

// =======================
// ADMIN - PRODUCTS
// =======================

/**
 * @swagger
 * tags:
 *   name: Admin Products
 *   description: Admin endpoints for managing products
 */

/**
 * @swagger
 * /api/v1/admin/products:
 *   post:
 *     summary: Create a new product
 *     tags: [Admin Products]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/ProductInput"
 *     responses:
 *       201:
 *         description: Product created successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin only
 */

/**
 * @swagger
 * /api/v1/admin/products/{id}:
 *   put:
 *     summary: Update an existing product
 *     tags: [Admin Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/ProductInput"
 *     responses:
 *       200:
 *         description: Product updated successfully
 *       404:
 *         description: Product not found
 *   delete:
 *     summary: Delete a product
 *     tags: [Admin Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Product deleted successfully
 *       404:
 *         description: Product not found
 */
router.get("/products/export", productsCtrl.exportProducts);
router.post("/products/bulk-import", validate(bulkImportProducts), productsCtrl.bulkImportProducts);
router.put("/products/bulk-update", validate(bulkUpdateProducts), productsCtrl.bulkUpdateProducts);
router.post("/products", validate(createProduct), productsCtrl.createProduct);
router.put("/products/:id", validate(productIdParam, "params"), validate(updateProduct), productsCtrl.updateProduct);
router.delete("/products/:id", validate(productIdParam, "params"), productsCtrl.deleteProduct);

// =======================
// ADMIN - CATEGORIES
// =======================

/**
 * @swagger
 * tags:
 *   name: Admin Categories
 *   description: Admin endpoints for managing product categories
 */

/**
 * @swagger
 * /api/v1/admin/categories:
 *   get:
 *     summary: Get all categories (Admin)
 *     description: Returns all category documents including isActive status. Supports pagination. Requires admin JWT.
 *     tags: [Admin Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of items per page
 *     responses:
 *       200:
 *         description: All categories retrieved successfully
 *   post:
 *     summary: Create a new category
 *     description: >-
 *       Persists a category name so it appears in public GET /api/v1/categories
 *       even before any product uses it. Requires admin JWT.
 *     tags: [Admin Categories]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/CreateCategoryRequest"
 *     responses:
 *       201:
 *         description: Category created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/Category"
 *       400:
 *         description: Validation failed (e.g. missing or empty name)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ValidationErrorResponse"
 *       401:
 *         description: Unauthorized (missing or invalid JWT)
 *       403:
 *         description: Forbidden (admin role required)
 *       409:
 *         description: Conflict (category name already exists)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Category already exists
 */
router.get("/categories", categoriesCtrl.listAllCategories);
router.post("/categories", validate(createCategory), categoriesCtrl.createCategory);

/**
 * @swagger
 * /api/v1/admin/categories/{id}:
 *   put:
 *     summary: Update a category
 *     tags: [Admin Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Category updated successfully
 *       404:
 *         description: Category not found
 *   delete:
 *     summary: Delete a category
 *     tags: [Admin Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Category deleted successfully
 *       404:
 *         description: Category not found
 */
router.put("/categories/:id", validate(categoryIdParam, "params"), validate(updateCategory), categoriesCtrl.updateCategory);
router.delete("/categories/:id", validate(categoryIdParam, "params"), categoriesCtrl.deleteCategory);

// =======================
// ADMIN - BRANDS
// =======================

/**
 * @swagger
 * tags:
 *   name: Admin Brands
 *   description: Admin endpoints for managing product brands
 */

/**
 * @swagger
 * /api/v1/admin/brands:
 *   get:
 *     summary: Get a list of all brands
 *     description: Returns all brand documents. Supports pagination. Requires admin JWT.
 *     tags: [Admin Brands]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of items per page
 *     responses:
 *       200:
 *         description: List of brands retrieved successfully
 *   post:
 *     summary: Create a new brand
 *     description: Only accessible by users with the admin role. Requires a valid JWT token.
 *     tags: [Admin Brands]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *               logo:
 *                 type: string
 *                 format: uri
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Brand created successfully
 *       401:
 *         description: Unauthorized - No token provided
 *       403:
 *         description: Forbidden - User is not an admin
 */

/**
 * @swagger
 * /api/v1/admin/brands/{id}:
 *   put:
 *     summary: Update an existing brand
 *     tags: [Admin Brands]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               logo:
 *                 type: string
 *                 format: uri
 *               description:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Brand updated successfully
 *       404:
 *         description: Brand not found
 *   delete:
 *     summary: Delete a brand
 *     tags: [Admin Brands]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Brand deleted successfully
 *       404:
 *         description: Brand not found
 */
router.get("/brands", brandsCtrl.listBrands);
router.post("/brands", validate(createBrand), brandsCtrl.createBrand);
router.put("/brands/:id", validate(brandIdParam, "params"), validate(updateBrand), brandsCtrl.updateBrand);
router.delete("/brands/:id", validate(brandIdParam, "params"), brandsCtrl.deleteBrand);

// =======================
// ADMIN - ORDERS
// =======================

router.get("/orders", ordersCtrl.listAdminOrders);
router.get("/orders/:id", validate(orderIdParam, "params"), ordersCtrl.getAdminOrderById);
router.patch(
  "/orders/:id/status",
  validate(orderIdParam, "params"),
  validate(updateOrderStatus),
  ordersCtrl.updateOrderStatus,
);
router.post(
  "/orders/:id/cancel",
  validate(orderIdParam, "params"),
  validate(cancelOrder),
  ordersCtrl.cancelOrder,
);
router.post(
  "/orders/:id/refund",
  validate(orderIdParam, "params"),
  validate(refundOrder),
  ordersCtrl.refundOrder,
);

// =======================
// ADMIN - INVENTORY
// =======================

router.get("/inventory", inventoryCtrl.getInventoryOverview);
router.post(
  "/inventory/adjust",
  validate(adjustStockSchema),
  inventoryCtrl.adjustStock,
);
router.patch(
  "/inventory/:id/threshold",
  validate(inventoryIdParam, "params"),
  validate(updateThresholdSchema),
  inventoryCtrl.updateMinThreshold,
);
router.get("/inventory/movements", inventoryCtrl.getStockMovements);
router.get("/inventory/report", inventoryCtrl.getMovementReport);

// =======================
// ADMIN - CUSTOMERS
// =======================

router.get("/customers", customersCtrl.listAdminCustomers);
router.get(
  "/customers/:id",
  validate(inventoryIdParam, "params"),
  customersCtrl.getAdminCustomerById,
);
router.patch(
  "/customers/:id/status",
  validate(inventoryIdParam, "params"),
  validate(customersCtrl.updateCustomerStatusSchema),
  customersCtrl.updateCustomerStatus,
);

// =======================
// ADMIN - COUPONS & DISCOUNTS
// =======================

router.get("/coupons", couponsCtrl.listAdminCoupons);
router.get(
  "/coupons/:id",
  validate(couponIdParam, "params"),
  couponsCtrl.getAdminCouponById,
);
router.post(
  "/coupons",
  validate(createCouponSchema),
  couponsCtrl.createAdminCoupon,
);
router.put(
  "/coupons/:id",
  validate(couponIdParam, "params"),
  validate(updateCouponSchema),
  couponsCtrl.updateAdminCoupon,
);
router.patch(
  "/coupons/:id/toggle",
  validate(couponIdParam, "params"),
  couponsCtrl.toggleCouponStatus,
);
router.delete(
  "/coupons/:id",
  validate(couponIdParam, "params"),
  couponsCtrl.deleteAdminCoupon,
);

// =======================
// ADMIN - REVIEWS
// =======================

router.get("/reviews", reviewsCtrl.listAdminReviews);
router.patch(
  "/reviews/:id/status",
  validate(adminReviewIdParam, "params"),
  validate(moderateReviewSchema),
  reviewsCtrl.moderateAdminReview,
);
router.delete(
  "/reviews/:id",
  validate(adminReviewIdParam, "params"),
  reviewsCtrl.deleteAdminReview,
);

// =======================
// ADMIN - REPORTS & ANALYTICS
// =======================

router.get("/reports", reportsCtrl.getAdminReports);
router.get("/reports/export", reportsCtrl.exportAdminReports);

module.exports = router;
