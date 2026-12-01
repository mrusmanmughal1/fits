const express = require("express");
const validate = require("../middleware/validate");
const authenticate = require("../middleware/auth");
const {
  addToCart,
  productIdParam,
  updateCartItem,
} = require("../schemas/cart");
const router = express.Router();
const ctrl = require("../controllers/cartController");

/**
 * @swagger
 * tags:
 *   name: Cart
 *   description: Shopping cart management for authenticated users
 */

/**
 * @swagger
 * /api/v1/cart:
 *   get:
 *     summary: Get current user's cart
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User's cart retrieved successfully
 *       401:
 *         description: Unauthorized
 *   post:
 *     summary: Add an item to the cart
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [productId]
 *             properties:
 *               productId:
 *                 type: string
 *               quantity:
 *                 type: integer
 *                 default: 1
 *     responses:
 *       201:
 *         description: Item added to cart
 *       404:
 *         description: Product not found
 */
router.get("/", authenticate, ctrl.getCart);
router.post("/", authenticate, validate(addToCart), ctrl.addToCart);

/**
 * @swagger
 * /api/v1/cart/{productId}:
 *   put:
 *     summary: Update cart item quantity
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [quantity]
 *             properties:
 *               quantity:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Cart item updated
 *       404:
 *         description: Item not found in cart
 *   delete:
 *     summary: Remove an item from the cart
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Item removed from cart
 *       404:
 *         description: Item not found in cart
 */
router.delete(
  "/:productId",
  authenticate,
  validate(productIdParam, "params"),
  ctrl.removeFromCart
);
router.put(
  "/:productId",
  authenticate,
  validate(productIdParam, "params"),
  validate(updateCartItem),
  ctrl.updateCartItem
);

module.exports = router;
