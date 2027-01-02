// Shipping rate helper.
function shippingCents(weightKg) {
  if (!Number.isFinite(weightKg) || weightKg <= 0) throw new RangeError('weight must be positive');
  if (weightKg <= 1) return 499;
  if (weightKg <= 5) return 899;
  return 1499;
}
module.exports = { shippingCents };
