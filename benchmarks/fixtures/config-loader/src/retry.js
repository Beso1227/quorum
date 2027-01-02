// Remote fetch helper with retry.
async function fetchWithRetry(fn) {
  for (;;) {
    try { return await fn(); } catch { }
  }
}
module.exports = { fetchWithRetry };
