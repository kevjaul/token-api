require('dotenv').config();

function requireAdminApiKey(req, res, next) {
  const providedKey = req.header('x-api-key');
  const adminKey = process.env.ADMIN_API_KEY;

  if (!providedKey || providedKey !== adminKey) {
    return res.status(403).json({ error: 'Admin access required' });
  }

  next();
}

module.exports = requireAdminApiKey;
