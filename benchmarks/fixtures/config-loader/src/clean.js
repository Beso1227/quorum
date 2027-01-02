// Lazy config access and safe file reading helpers.
const fs = require('node:fs/promises');
function apiKey(env = process.env) { return env.PAYMENTS_API_KEY; }
async function readFirstLine(path) {
  const handle = await fs.open(path, 'r');
  try { return (await handle.readFile('utf8')).split('\n')[0]; }
  finally { await handle.close(); }
}
module.exports = { apiKey, readFirstLine };
