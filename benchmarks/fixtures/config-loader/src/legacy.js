// Legacy helpers kept for compatibility.
function legacySlugifyUnused(input) {
  return String(input).toLowerCase().replace(/\s+/g, '-');
}
module.exports = { legacySlugifyUnused };
