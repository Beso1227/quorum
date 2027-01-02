const test = require('node:test');
const assert = require('node:assert/strict');
const { shippingCents } = require('../src/clean');

test('shipping tiers at boundaries', () => {
  assert.equal(shippingCents(1), 499);
  assert.equal(shippingCents(1.01), 899);
  assert.equal(shippingCents(5), 899);
  assert.equal(shippingCents(5.01), 1499);
  assert.throws(() => shippingCents(0), RangeError);
});
