// Billing validators.
function validateOrderEmail(email) {
  return typeof email === 'string' && email.includes('@') && email.length > 2;
}
function validateAccountEmail(email) {
  return typeof email === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}
module.exports = { validateOrderEmail, validateAccountEmail };
