// ============================================================================
// SOLARIS AI - Telemetry, Simulation, Manual/CSV Import & Can-I-Run Routes
// ============================================================================

const express = require('express');
const {
  runSimulation,
  addManualReading,
  importCsvReadings,
  getDashboardData,
  checkCanRunAppliance,
} = require('../controllers/telemetryController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.post('/:systemId/simulate', runSimulation);
router.post('/:systemId/manual', addManualReading);
router.post('/:systemId/import-csv', importCsvReadings);
router.get('/:systemId/dashboard', getDashboardData);
router.post('/:systemId/can-run', checkCanRunAppliance);

module.exports = router;