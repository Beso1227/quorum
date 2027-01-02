// Shop API wallet service.
async function debitWhenSufficient(store, userId, amount) {
  const balance = await store.getBalance(userId);
  if (balance < amount) throw new Error('insufficient funds');
  await store.setBalance(userId, balance - amount);
  return balance - amount;
}
async function notifyHandler(req, res, mailer) {
  const user = req.body.user;
  mailer.sendWelcome(user);
  res.writeHead(202); res.end('accepted');
}
module.exports = { debitWhenSufficient, notifyHandler };
