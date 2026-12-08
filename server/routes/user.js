const express = require('express');
const userController = require('../controllers/userController');
const authController = require('../controllers/authController');

const router = express.Router();

// Protect all routes after this middleware
router.use(authController.protect);

// User routes
router.get('/dashboard', userController.getDashboardData);
router.patch('/update-me', userController.updateMe);
router.delete('/delete-me', userController.deleteMe);

// Admin only routes
router.use(authController.restrictTo('admin'));
router.get('/', userController.getAllUsers);
router.get('/:id', userController.getUser);

module.exports = router; 