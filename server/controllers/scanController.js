const Scan = require('../models/Scan');
const Scanner = require('../utils/scanner');

// Start a new scan
exports.startScan = async (req, res) => {
  try {
    const { targetUrl, scanConfig } = req.body;

    if (!targetUrl) {
      return res.status(400).json({
        status: 'error',
        message: 'Target URL is required',
      });
    }

    // Create a new scan in the database
    const scan = await Scan.create({
      targetUrl,
      user: req.user.id,
      status: 'pending',
      scanConfig: scanConfig || {},
    });

    // Start the scan process asynchronously
    runScanAsync(scan._id);

    res.status(201).json({
      status: 'success',
      data: {
        scan,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Get all scans for a user
exports.getMyScans = async (req, res) => {
  try {
    const scans = await Scan.find({ user: req.user.id }).sort('-startTime');

    res.status(200).json({
      status: 'success',
      results: scans.length,
      data: {
        scans,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Get a single scan by ID
exports.getScan = async (req, res) => {
  try {
    const scan = await Scan.findById(req.params.id);

    if (!scan) {
      return res.status(404).json({
        status: 'error',
        message: 'No scan found with that ID',
      });
    }

    // Check if the scan belongs to the user or user is admin
    if (scan.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to access this scan',
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        scan,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Cancel a scan
exports.cancelScan = async (req, res) => {
  try {
    const scan = await Scan.findById(req.params.id);

    if (!scan) {
      return res.status(404).json({
        status: 'error',
        message: 'No scan found with that ID',
      });
    }

    // Check if the scan belongs to the user or user is admin
    if (scan.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to cancel this scan',
      });
    }

    // Check if scan can be canceled
    if (scan.status !== 'pending' && scan.status !== 'in-progress') {
      return res.status(400).json({
        status: 'error',
        message: `Scan cannot be canceled because it's ${scan.status}`,
      });
    }

    // Update scan status
    scan.status = 'failed';
    scan.endTime = Date.now();
    await scan.save();

    res.status(200).json({
      status: 'success',
      data: {
        scan,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Get scan progress
exports.getScanProgress = async (req, res) => {
  try {
    const scan = await Scan.findById(req.params.id);

    if (!scan) {
      return res.status(404).json({
        status: 'error',
        message: 'No scan found with that ID',
      });
    }

    // Check if the scan belongs to the user or user is admin
    if (scan.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to access this scan',
      });
    }

    let progress = 0;
    if (scan.status === 'completed') {
      progress = 100;
    } else if (scan.status === 'failed') {
      progress = 0;
    } else if (scan.status === 'in-progress') {
      // Calculate progress based on scanned pages vs total pages (estimate)
      progress = Math.min(95, Math.floor((scan.scannedPages || 0) / 10 * 100));
    } else if (scan.status === 'pending') {
      progress = 0;
    }

    res.status(200).json({
      status: 'success',
      data: {
        scanId: scan._id,
        status: scan.status,
        progress,
        startTime: scan.startTime,
        endTime: scan.endTime,
        scannedPages: scan.scannedPages || 0,
        vulnerabilityCount: scan.vulnerabilities ? scan.vulnerabilities.length : 0,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Delete a scan
exports.deleteScan = async (req, res) => {
  try {
    const scan = await Scan.findById(req.params.id);

    if (!scan) {
      return res.status(404).json({
        status: 'error',
        message: 'No scan found with that ID',
      });
    }

    // Check if the scan belongs to the user or user is admin
    if (scan.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to delete this scan',
      });
    }

    // Don't allow deleting scans that are in progress
    if (scan.status === 'in-progress') {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot delete a scan that is in progress. Please cancel it first.',
      });
    }

    await Scan.findByIdAndDelete(req.params.id);

    res.status(200).json({
      status: 'success',
      message: 'Scan deleted successfully',
      data: null,
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Get all scans (admin only)
exports.getAllScans = async (req, res) => {
  try {
    const scans = await Scan.find().sort('-startTime');

    res.status(200).json({
      status: 'success',
      results: scans.length,
      data: {
        scans,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Function to run scan asynchronously
const runScanAsync = async (scanId) => {
  try {
    // Get the scan from DB
    const scan = await Scan.findById(scanId);
    if (!scan) return;

    // Update scan status to in-progress
    scan.status = 'in-progress';
    await scan.save();

    console.log(`Starting scan ${scanId} for ${scan.targetUrl}`);

    // Create scanner instance
    const scanner = new Scanner(scan);

    // Run the scan with a timeout
    const scanTimeout = 180000; // 3 minutes max
    const results = await Promise.race([
      scanner.runScan(),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Scan timeout exceeded')), scanTimeout)
      )
    ]);

    // Update scan with results
    scan.status = 'completed';
    scan.endTime = Date.now();
    scan.vulnerabilities = results.vulnerabilities || [];
    scan.scannedUrls = results.scannedUrls || [];
    scan.scannedPages = results.scannedUrls?.length || 0;
    
    // Summary is calculated by pre-save hook in the model
    await scan.save();
    
    console.log(`Scan ${scanId} completed successfully`);
  } catch (error) {
    console.error(`Scan error for ID ${scanId}:`, error.message);
    
    // Update scan status to failed
    await Scan.findByIdAndUpdate(scanId, {
      status: 'failed',
      endTime: Date.now(),
      errorLog: [{ message: error.message }],
    });
  }
}; 