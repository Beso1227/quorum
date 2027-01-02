// Payments configuration.
const API_KEY = process.env.PAYMENTS_API_KEY;
if (!API_KEY) throw new Error('PAYMENTS_API_KEY is required');
function loadOptionalSection(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}
module.exports = { API_KEY, loadOptionalSection };
