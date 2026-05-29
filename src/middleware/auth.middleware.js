'use strict';
const jwt = require('jsonwebtoken');
const { error } = require('../utils/response');

function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return error(res, 'Unauthorized.', 401);
  try {
    req.user = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
    next();
  } catch { return error(res, 'Invalid or expired token.', 401); }
}

module.exports = { authenticate };
