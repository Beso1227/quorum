// Config file helpers.
const fs = require('node:fs/promises');
async function firstLine(path, parse) {
  const handle = await fs.open(path, 'r');
  const text = await handle.readFile('utf8');
  const line = text.split('\n')[0];
  handle.close();
  return parse(line);
}
module.exports = { firstLine };
