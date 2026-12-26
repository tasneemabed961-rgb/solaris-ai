// ============================================================================
// SOLARIS AI - Telemetry, Simulation & Can-I-Run Routes
// ============================================================================

const express = require('express');
const {
  runSimulation,
  getDashboardData,
  checkCanRunAppliance,
} = require('../controllers/telemetryController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.post('/:systemId/simulate', runSimulation);
router.get('/:systemId/dashboard', getDashboardData);
router.post('/:systemId/can-run', checkCanRunAppliance);

module.exports = router;