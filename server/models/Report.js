const mongoose = require('mongoose');

const ReportSchema = new mongoose.Schema(
  {
    scan: {
      type: mongoose.Schema.ObjectId,
      ref: 'Scan',
      required: [true, 'A report must be associated with a scan'],
    },
    user: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'A report must belong to a user'],
    },
    format: {
      type: String,
      enum: ['pdf', 'json', 'html'],
      default: 'pdf',
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
    filename: String,
    fileUrl: String,
    fileSize: Number, // in bytes
    title: {
      type: String,
      default: function() {
        return `Security Scan Report - ${new Date().toISOString().split('T')[0]}`;
      },
    },
    notes: String,
    includeRemediation: {
      type: Boolean,
      default: true,
    },
    includeEvidence: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index for faster queries
ReportSchema.index({ user: 1, generatedAt: -1 });
ReportSchema.index({ scan: 1 });

// Only return reports that aren't deleted
ReportSchema.pre(/^find/, function(next) {
  this.find({ isDeleted: { $ne: true } });
  next();
});

// Auto-populate scan data
ReportSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'scan',
    select: 'targetUrl startTime endTime summary vulnerabilities',
  });
  next();
});

const Report = mongoose.model('Report', ReportSchema);

module.exports = Report; 