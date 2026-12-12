const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AppError, asyncHandler } = require('../utils/errors');

/**
 * Verify JWT Bearer token and attach the authenticated user to req.user.
 */
const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication token is missing', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token is missing', 401);
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError('JWT_SECRET is not configured', 500);
  }

  const decoded = jwt.verify(token, secret);
  const user = await User.findById(decoded.id).select('_id name email username');
  if (!user) {
    throw new AppError('User account no longer exists', 401);
  }

  req.user = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    username: user.username,
  };

  next();
});

module.exports = authenticate;
