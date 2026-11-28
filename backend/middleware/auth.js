const jwt = require('jsonwebtoken');

const auth = (req, res, next) => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    return res.status(503).json({ error: 'Server authentication is not configured.' });
  }
  try {
    const header = req.header('Authorization') || '';
    const match = /^Bearer (\S+)$/.exec(header);
    if (!match) return res.status(401).json({ error: 'Please authenticate' });
    const decoded = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
    if (decoded.type !== 'user' || !decoded.userId) {
      return res.status(401).json({ error: 'Please authenticate' });
    }
    req.user = decoded;
    next();
  } catch (_) {
    return res.status(401).json({ error: 'Please authenticate' });
  }
};

module.exports = auth;
