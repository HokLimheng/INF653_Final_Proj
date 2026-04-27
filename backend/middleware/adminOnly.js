/**
 * RBAC middleware – only allows Admin role through.
 * Must be used after the auth middleware.
 */
const adminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  if (req.user.role !== 'Admin') {
    if (req.accepts('html')) {
      return res.status(403).render('error', {
        title: 'Forbidden',
        message: 'Admin access required.',
        layout: 'main',
      });
    }
    return res.status(403).json({ message: 'Forbidden: Admin access required' });
  }
  next();
};

module.exports = adminOnly;
