const express = require('express');
const scanController = require('../controllers/scanController');
const authController = require('../controllers/authController');

const router = express.Router();

// Protect all routes
router.use(authController.protect);

// Scan routes for all authenticated users
router.post('/', scanController.startScan);
router.get('/my-scans', scanController.getMyScans);
router.get('/:id', scanController.getScan);
router.get('/:id/progress', scanController.getScanProgress);
router.patch('/:id/cancel', scanController.cancelScan);
router.delete('/:id', scanController.deleteScan);

// Admin only routes
router.use(authController.restrictTo('admin'));
router.get('/', scanController.getAllScans);

module.exports = router; 