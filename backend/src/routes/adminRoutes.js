// ============================================================================
// SOLARIS AI - Admin & Tariff Routes
// ============================================================================

const express = require('express');
const {
  getPlatformOverview,
  toggleUserStatus,
  upsertTariff,
} = require('../controllers/adminController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

// Tariff configuration is allowed for authenticated property owners and admins
router.post('/tariffs', upsertTariff);

// Global admin endpoints strictly enforce the 'admin' role
router.get('/overview', authorizeRoles('admin'), getPlatformOverview);
router.patch('/users/:id/status', authorizeRoles('admin'), toggleUserStatus);

module.exports = router;