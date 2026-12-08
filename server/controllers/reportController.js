const Report = require('../models/Report');
const Scan = require('../models/Scan');
const ReportGenerator = require('../utils/reportGenerator');

// Generate a new report
exports.generateReport = async (req, res) => {
  try {
    const { scanId, format, title, notes, includeRemediation, includeEvidence } = req.body;

    // Find the scan
    const scan = await Scan.findById(scanId);
    if (!scan) {
      return res.status(404).json({
        status: 'error',
        message: 'Scan not found',
      });
    }

    // Check if the scan belongs to the user or user is admin
    if (scan.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to generate a report for this scan',
      });
    }

    // Check if scan is completed
    if (scan.status !== 'completed') {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot generate report for an incomplete scan',
      });
    }

    // Create a new report entry
    const report = await Report.create({
      scan: scanId,
      user: req.user.id,
      format: format || 'pdf',
      title: title || `Security Scan Report - ${new Date().toISOString().split('T')[0]}`,
      notes: notes || '',
      includeRemediation: includeRemediation !== undefined ? includeRemediation : true,
      includeEvidence: includeEvidence !== undefined ? includeEvidence : true,
    });

    // Generate the report file
    const reportGenerator = new ReportGenerator(scan, report);
    const result = await reportGenerator.generate();

    // Update the report with file info
    report.filename = result.filename;
    report.fileUrl = result.fileUrl;
    report.fileSize = result.fileSize;
    await report.save();

    res.status(201).json({
      status: 'success',
      data: {
        report,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Get all reports for a user
exports.getMyReports = async (req, res) => {
  try {
    const reports = await Report.find({ user: req.user.id }).sort('-generatedAt');

    res.status(200).json({
      status: 'success',
      results: reports.length,
      data: {
        reports,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Get a single report by ID
exports.getReport = async (req, res) => {
  try {
    const report = await Report.findById(req.params.id);

    if (!report) {
      return res.status(404).json({
        status: 'error',
        message: 'No report found with that ID',
      });
    }

    // Check if the report belongs to the user or user is admin
    if (report.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to access this report',
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        report,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
};

// Delete a report
exports.deleteReport = async (req, res) => {
  try {
    const report = await Report.findById(req.params.id);

    if (!report) {
      return res.status(404).json({
        status: 'error',
        message: 'No report found with that ID',
      });
    }

    // Check if the report belongs to the user or user is admin
    if (report.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to delete this report',
      });
    }

    // Soft delete by setting isDeleted flag
    report.isDeleted = true;
    await report.save();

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

// Get all reports (admin only)
exports.getAllReports = async (req, res) => {
  try {
    const reports = await Report.find().sort('-generatedAt');

    res.status(200).json({
      status: 'success',
      results: reports.length,
      data: {
        reports,
      },
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: err.message,
    });
  }
}; 