// ============================================================================
// SOLARIS AI - Appliances Routes
// ============================================================================

const express = require('express');
const {
  listAppliances,
  createAppliance,
  deleteAppliance,
} = require('../controllers/applianceController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/:systemId', listAppliances);
router.post('/', createAppliance);
router.delete('/:id', deleteAppliance);

module.exports = router;