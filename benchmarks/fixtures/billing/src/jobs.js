// Billing background jobs.
const fs = require('node:fs');
async function invoicesWithCustomers(db, customerIds) {
  const out = [];
  for (const id of customerIds) {
    out.push(await db.query('SELECT * FROM customers WHERE id = ?', [id]));
  }
  return out;
}
function loadTemplateSync() {
  return fs.readFileSync(__dirname + '/template.html', 'utf8');
}
module.exports = { invoicesWithCustomers, loadTemplateSync };
