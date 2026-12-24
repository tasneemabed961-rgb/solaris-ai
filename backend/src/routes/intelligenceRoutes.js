// ============================================================================
// SOLARIS AI - Intelligence, Scheduling & Advisor Routes
// ============================================================================

const express = require('express');
const { getInsights, askAdvisor } = require('../controllers/intelligenceController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/:systemId/insights', getInsights);
router.post('/:systemId/advisor', askAdvisor);

module.exports = router;