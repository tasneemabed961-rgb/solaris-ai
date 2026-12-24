// ============================================================================
// SOLARIS AI - Properties & Solar Systems Routes
// ============================================================================

const express = require('express');
const {
  listProperties,
  createProperty,
  createSolarSystem,
} = require('../controllers/propertyController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/', listProperties);
router.post('/', createProperty);
router.post('/systems', createSolarSystem);

module.exports = router;