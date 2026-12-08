const User = require('../models/User');
const Scan = require('../models/Scan');

// Get all users (admin only)
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find();
    
    res.status(200).json({
      status: 'success',
      results: users.length,
      data: {
        users,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Get user by ID
exports.getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'No user found with that ID',
      });
    }
    
    res.status(200).json({
      status: 'success',
      data: {
        user,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Update user profile
exports.updateMe = async (req, res) => {
  try {
    // 1) Check if password update is attempted
    if (req.body.password) {
      return res.status(400).json({
        status: 'error',
        message: 'This route is not for password updates. Please use /update-password.',
      });
    }
    
    // 2) Filter out fields that aren't allowed to be updated
    const filteredBody = filterObj(req.body, 'name', 'email');
    
    // 3) Update user document
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id, 
      filteredBody, 
      {
        new: true,
        runValidators: true,
      }
    );
    
    res.status(200).json({
      status: 'success',
      data: {
        user: updatedUser,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Delete user account (set inactive)
exports.deleteMe = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user.id, { active: false });
    
    res.status(204).json({
      status: 'success',
      data: null,
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Get user dashboard data
exports.getDashboardData = async (req, res) => {
  try {
    // Get user's scans
    const scans = await Scan.find({ user: req.user.id }).sort('-startTime');
    
    // Calculate statistics
    const totalScans = scans.length;
    const completedScans = scans.filter(scan => scan.status === 'completed').length;
    const pendingScans = scans.filter(scan => scan.status === 'pending' || scan.status === 'in-progress').length;
    const failedScans = scans.filter(scan => scan.status === 'failed').length;
    
    // Get vulnerability statistics
    const vulnerabilityStats = {
      total: 0,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    
    scans.forEach(scan => {
      if (scan.summary) {
        vulnerabilityStats.total += scan.summary.totalVulnerabilities || 0;
        vulnerabilityStats.critical += scan.summary.criticalCount || 0;
        vulnerabilityStats.high += scan.summary.highCount || 0;
        vulnerabilityStats.medium += scan.summary.mediumCount || 0;
        vulnerabilityStats.low += scan.summary.lowCount || 0;
      }
    });
    
    // Get recent scans (last 5)
    const recentScans = scans.slice(0, 5);
    
    res.status(200).json({
      status: 'success',
      data: {
        scanStats: {
          total: totalScans,
          completed: completedScans,
          pending: pendingScans,
          failed: failedScans,
        },
        vulnerabilityStats,
        recentScans,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Helper function to filter object
const filterObj = (obj, ...allowedFields) => {
  const newObj = {};
  Object.keys(obj).forEach(el => {
    if (allowedFields.includes(el)) newObj[el] = obj[el];
  });
  return newObj;
}; 