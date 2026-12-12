const express = require('express');
const authenticate = require('../middleware/auth');
const {
  validateCreateMonitor,
  validateUpdateMonitor,
  validateObjectId,
} = require('../middleware/validate');
const {
  getMonitors,
  getMonitorById,
  createMonitor,
  updateMonitor,
  deleteMonitor,
  getMonitorChecks,
  getMonitorStats,
  getMonitorIncidents,
  triggerMonitorCheck,
} = require('../controllers/monitorController');

const router = express.Router();

router.use(authenticate);

router.get('/', getMonitors);
router.post('/', validateCreateMonitor, createMonitor);
router.get('/:id', validateObjectId('id'), getMonitorById);
router.put('/:id', validateObjectId('id'), validateUpdateMonitor, updateMonitor);
router.delete('/:id', validateObjectId('id'), deleteMonitor);
router.get('/:id/checks', validateObjectId('id'), getMonitorChecks);
router.get('/:id/stats', validateObjectId('id'), getMonitorStats);
router.get('/:id/incidents', validateObjectId('id'), getMonitorIncidents);
router.post('/:id/ping', validateObjectId('id'), triggerMonitorCheck);

module.exports = router;
