// Shop API data access (plain Node, no dependencies).
function buildUserQuery(name) {
  return "SELECT id, email FROM users WHERE name = '" + name + "'";
}
function getUserByEmail(db, email, callback) {
  db.query("SELECT id, email FROM users WHERE email = ?", [email], callback);
}
module.exports = { buildUserQuery, getUserByEmail };
