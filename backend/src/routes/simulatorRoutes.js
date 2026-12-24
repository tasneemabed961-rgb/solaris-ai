// ============================================================================
// SOLARIS AI - What-If Simulator Routes
// ============================================================================

const express = require('express');
const { runWhatIfScenario } = require('../controllers/simulatorController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);
router.post('/run', runWhatIfScenario);

module.exports = router;