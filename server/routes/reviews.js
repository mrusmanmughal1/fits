const express = require("express");
const router = express.Router({ mergeParams: true }); // mergeParams to access :productId
const validate = require("../middleware/validate");
const authenticate = require("../middleware/auth");
const optionalAuth = require("../middleware/optionalAuth");
const { idParam, productIdParam, createReview, updateReview } = require("../schemas/review");
const ctrl = require("../controllers/reviewsController");

/**
 * @swagger
 * tags:
 *   name: Reviews
 *   description: Product reviews and ratings
 */

/**
 * @swagger
 * /api/v1/products/{productId}/reviews/summary:
 *   get:
 *     summary: Get rating distribution summary for a product
 *     tags: [Reviews]
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Summary data with averageRating, reviewCount, and distribution
 */
router.get("/summary", ctrl.reviewSummary);

/**
 * @swagger
 * /api/v1/products/{productId}/reviews:
 *   get:
 *     summary: List reviews for a product (paginated)
 *     tags: [Reviews]
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Paginated list of reviews
 */
router.get("/", optionalAuth, ctrl.listReviews);

/**
 * @swagger
 * /api/v1/products/{productId}/reviews:
 *   post:
 *     summary: Submit a review for a product (authenticated)
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [rating, comment]
 *             properties:
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *               title:
 *                 type: string
 *               comment:
 *                 type: string
 *     responses:
 *       201:
 *         description: Review created
 *       409:
 *         description: Already reviewed
 */
router.post("/", authenticate, validate(createReview), ctrl.createReview);

/**
 * @swagger
 * /api/v1/products/{productId}/reviews/{id}:
 *   put:
 *     summary: Update your own review (authenticated)
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Review updated
 *       403:
 *         description: Not authorized
 *       404:
 *         description: Review not found
 */
router.put("/:id", authenticate, validate(updateReview), ctrl.updateReview);

/**
 * @swagger
 * /api/v1/products/{productId}/reviews/{id}:
 *   delete:
 *     summary: Delete a review (owner or admin)
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Review deleted
 *       403:
 *         description: Not authorized
 *       404:
 *         description: Review not found
 */
router.delete("/:id", authenticate, ctrl.deleteReview);

module.exports = router;
