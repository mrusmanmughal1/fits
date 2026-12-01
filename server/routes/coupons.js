const express = require("express");
const router = express.Router();
const optionalAuth = require("../middleware/optionalAuth");
const validate = require("../middleware/validate");
const { validateCouponApplySchema } = require("../schemas/coupon");
const ctrl = require("../controllers/couponsController");

router.post(
  "/validate",
  optionalAuth,
  validate(validateCouponApplySchema),
  ctrl.validateCouponEndpoint,
);

module.exports = router;
