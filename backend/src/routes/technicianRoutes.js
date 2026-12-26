// ============================================================================
// SOLARIS AI - Technician Routes
// ============================================================================

const express = require('express');
const {
  listSystemsForTechnician,
  listMaintenanceTickets,
  createMaintenanceTicket,
  updateMaintenanceTicket,
} = require('../controllers/technicianController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('technician', 'admin'));

router.get('/systems', listSystemsForTechnician);
router.get('/maintenance', listMaintenanceTickets);
router.post('/maintenance', createMaintenanceTicket);
router.patch('/maintenance/:id', updateMaintenanceTicket);

module.exports = router;