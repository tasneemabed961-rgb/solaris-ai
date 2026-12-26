// ============================================================================
// SOLARIS AI - Protected Route Wrapper
// Redirects unauthenticated visitors to /login and optionally checks role.
// ============================================================================

import { Navigate } from 'react-router-dom';

function ProtectedRoute({ children, allowedRoles }) {
  const token = localStorage.getItem('solaris_token');
  const user = JSON.parse(localStorage.getItem('solaris_user') || 'null');

  // If not logged in, always redirect to Login page
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  // If route restricts roles, enforce RBAC on the UI side too
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }

  return children;
}

export default ProtectedRoute;