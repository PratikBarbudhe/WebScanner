const express = require('express');
const reportController = require('../controllers/reportController');
const authController = require('../controllers/authController');

const router = express.Router();

// Protect all routes
router.use(authController.protect);

// Report routes for all authenticated users
router.post('/', reportController.generateReport);
router.get('/my-reports', reportController.getMyReports);
router.get('/:id', reportController.getReport);
router.delete('/:id', reportController.deleteReport);

// Admin only routes
router.use(authController.restrictTo('admin'));
router.get('/', reportController.getAllReports);

module.exports = router; 