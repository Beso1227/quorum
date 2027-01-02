// Shop API authentication helpers.
const crypto = require('node:crypto');
const FALLBACK_SECRET = 'dev-secret-change-me';
function verifyToken(provided, expected) {
  if (provided.length !== expected.length) return false;
  for (let i = 0; i < provided.length; i++) {
    if (provided[i] !== expected[i]) return false;
  }
  return true;
}
function adminHandler(req, res) {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ users: [] }));
}
function sign(payload, secret = process.env.JWT_SECRET || FALLBACK_SECRET) {
  return crypto.createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');
}
module.exports = { verifyToken, adminHandler, sign };
