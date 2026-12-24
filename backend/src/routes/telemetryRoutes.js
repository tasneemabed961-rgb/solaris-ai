// ============================================================================
// SOLARIS AI - Telemetry & Simulation Routes
// ============================================================================

const express = require('express');
const { runSimulation, getDashboardData } = require('../controllers/telemetryController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.post('/:systemId/simulate', runSimulation);
router.get('/:systemId/dashboard', getDashboardData);

module.exports = router;