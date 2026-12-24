// ============================================================================
// SOLARIS AI - JWT Authentication & Role-Based Authorization Middleware
// ============================================================================

const jwt = require('jsonwebtoken');

// --- Verify Bearer JWT Token ---
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({
      status: 'error',
      message: 'Authentication token is required.',
    });
  }

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET is not configured.');
    }

    const decoded = jwt.verify(token, secret);
    req.user = decoded; // { id, email, role }
    return next();
  } catch (_error) {
    return res.status(401).json({
      status: 'error',
      message: 'Invalid or expired authentication token.',
    });
  }
}

// --- Enforce Allowed Roles (RBAC) ---
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to access this resource.',
      });
    }
    return next();
  };
}

module.exports = {
  authenticateToken,
  authorizeRoles,
};