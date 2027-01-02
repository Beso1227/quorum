const test = require('node:test');
const assert = require('node:assert/strict');
const { total } = require('../src/pricing');

test('pricing works', () => {
  assert.ok(total(10) > 0);
});
