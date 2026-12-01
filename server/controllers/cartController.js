const Cart = require("../models/Cart");
const Product = require("../models/Product");

async function _getUserCart(userId) {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) cart = await Cart.create({ user: userId, items: [] });
  return cart;
}

function _formatCartResponse(cart) {
  const cartObj = cart.toObject();
  let totalQuantity = 0;
  let totalAmount = 0;

  cartObj.items.forEach((item) => {
    totalQuantity += item.quantity;
    if (item.product && typeof item.product === "object") {
      const price = item.product.salePrice || item.product.price || 0;
      totalAmount += price * item.quantity;
    }
  });

  return {
    ...cartObj,
    totalQuantity,
    totalAmount,
  };
}

async function getCart(req, res, next) {
  try {
    const cart = await _getUserCart(req.user._id);
    await cart.populate("items.product");
    res.json(_formatCartResponse(cart));
  } catch (err) {
    next(err);
  }
}

async function addToCart(req, res, next) {
  try {
    const { productId, quantity } = req.body;
    const qty = Number(quantity) || 1;
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: "Product not found" });

    const cart = await _getUserCart(req.user._id);
    const existingIndex = cart.items.findIndex((it) =>
      it.product.equals(product._id)
    );

    if (existingIndex > -1) {
      cart.items[existingIndex].quantity += qty;
    } else {
      cart.items.push({ product: product._id, quantity: qty });
    }

    await cart.save();
    await cart.populate("items.product");
    res.status(201).json({
      message: "Item added to cart",
      data: _formatCartResponse(cart),
    });
  } catch (err) {
    next(err);
  }
}

async function removeFromCart(req, res, next) {
  try {
    const productId = req.params.productId;
    const cart = await _getUserCart(req.user._id);
    const idx = cart.items.findIndex((it) => it.product.equals(productId));
    if (idx === -1)
      return res.status(404).json({ message: "Item not found in cart" });

    cart.items.splice(idx, 1);
    await cart.save();
    await cart.populate("items.product");
    res.json({
      message: "Item removed from cart",
      data: _formatCartResponse(cart),
    });
  } catch (err) {
    next(err);
  }
}

async function updateCartItem(req, res, next) {
  try {
    const productId = req.params.productId;
    const qty = Number(req.body.quantity);

    if (qty <= 0)
      return res.status(400).json({ message: "Quantity must be > 0" });

    const cart = await _getUserCart(req.user._id);
    const item = cart.items.find((it) => it.product.equals(productId));
    if (!item)
      return res.status(404).json({ message: "Item not found in cart" });

    item.quantity = qty;
    await cart.save();
    await cart.populate("items.product");
    res.json({
      message: "Cart updated",
      data: _formatCartResponse(cart),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getCart, addToCart, removeFromCart, updateCartItem };
