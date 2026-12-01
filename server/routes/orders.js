const express = require("express");
const router = express.Router();
const optionalAuth = require("../middleware/optionalAuth");
const validate = require("../middleware/validate");
const { createOrder } = require("../schemas/order");
const ctrl = require("../controllers/ordersController");

router.post("/", optionalAuth, validate(createOrder), ctrl.createOrder);

module.exports = router;
