const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const ApiKey = require('../models/ApiKey');

/**
 * Unified auth middleware:
 * 1. Authorization: Bearer <token>  → JWT
 * 2. x-api-key header              → API Key (hashed lookup)
 * 3. req.cookies.token             → JWT cookie (UI)
 */
const auth = async (req, res, next) => {
  try {
    let token = null;

    // 1. Bearer token
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password').lean();
      if (!user || !user.isActive) {
        return res.status(401).json({ message: 'Unauthorized: user not found or disabled' });
      }
      req.user = user;
      return next();
    }

    // 2. API Key
    const rawApiKey = req.headers['x-api-key'];
    if (rawApiKey) {
      const keyHash = crypto.createHash('sha256').update(rawApiKey).digest('hex');
      const apiKey = await ApiKey.findOne({ keyHash, isActive: true }).populate('createdBy');
      if (!apiKey || !apiKey.createdBy || !apiKey.createdBy.isActive) {
        return res.status(401).json({ message: 'Unauthorized: invalid or revoked API key' });
      }
      req.user = apiKey.createdBy;
      return next();
    }

    // 3. Cookie token (UI)
    const cookieToken = req.cookies && req.cookies.token;
    if (cookieToken) {
      const decoded = jwt.verify(cookieToken, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password').lean();
      if (!user || !user.isActive) {
        // For UI routes, redirect to login
        if (req.accepts('html')) {
          return res.redirect('/login');
        }
        return res.status(401).json({ message: 'Unauthorized: user not found or disabled' });
      }
      req.user = user;
      return next();
    }

    // No credentials provided
    if (req.accepts('html')) {
      return res.redirect('/login');
    }
    return res.status(401).json({ message: 'Unauthorized: no credentials provided' });
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      if (req.accepts('html')) {
        return res.redirect('/login');
      }
      return res.status(401).json({ message: 'Unauthorized: invalid or expired token' });
    }
    next(err);
  }
};

module.exports = auth;
