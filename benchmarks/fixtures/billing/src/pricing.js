// Billing pricing helpers. Business rule: orders over $100 get 10% off,
// orders over $50 get 5% off.
function discountPercent(subtotal) {
  if (subtotal >= 100) return 10;
  if (subtotal >= 50) return 5;
  return 0;
}
function total(subtotal) {
  return subtotal - (subtotal * discountPercent(subtotal)) / 100;
}
module.exports = { discountPercent, total };
