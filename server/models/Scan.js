const mongoose = require('mongoose');

const VulnerabilitySchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: [
      'SQL Injection', 
      'XSS', 
      'Cross-Site Scripting (XSS)',
      'CSRF', 
      'Cross-Site Request Forgery (CSRF)',
      'Broken Authentication', 
      'Insecure Authentication',
      'Security Misconfiguration', 
      'Missing Security Headers',
      'Information Disclosure',
      'Other'
    ],
  },
  severity: {
    type: String,
    required: true,
    enum: ['Low', 'Medium', 'High', 'Critical'],
  },
  description: {
    type: String,
    required: true,
  },
  location: {
    type: String,
    required: true,
  },
  remediation: {
    type: String,
    required: true,
  },
  evidence: String,
});

const ScanSchema = new mongoose.Schema(
  {
    targetUrl: {
      type: String,
      required: [true, 'Target URL is required'],
      trim: true,
    },
    user: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'A scan must belong to a user'],
    },
    status: {
      type: String,
      enum: ['pending', 'in-progress', 'completed', 'failed'],
      default: 'pending',
    },
    startTime: {
      type: Date,
      default: Date.now,
    },
    endTime: Date,
    scanDuration: Number, // in seconds
    scannedUrls: [String],
    scannedPages: Number,
    vulnerabilities: [VulnerabilitySchema],
    summary: {
      totalVulnerabilities: Number,
      criticalCount: Number,
      highCount: Number,
      mediumCount: Number,
      lowCount: Number,
      securityScore: Number, // 0-100 score based on vulnerabilities
    },
    scanConfig: {
      scanDepth: {
        type: Number,
        default: 2,
      },
      includeSubdomains: {
        type: Boolean,
        default: false,
      },
      enabledTests: {
        sqlInjection: {
          type: Boolean,
          default: true,
        },
        xss: {
          type: Boolean,
          default: true,
        },
        csrf: {
          type: Boolean,
          default: true,
        },
        authentication: {
          type: Boolean,
          default: true,
        },
        securityMisconfig: {
          type: Boolean,
          default: true,
        },
      },
    },
    errorLog: [
      {
        message: String,
        url: String,
        timestamp: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
    timestamps: true,
  }
);

// Index for faster queries
ScanSchema.index({ user: 1, startTime: -1 });
ScanSchema.index({ targetUrl: 1 });

// Virtual populate reports
ScanSchema.virtual('reports', {
  ref: 'Report',
  foreignField: 'scan',
  localField: '_id',
});

// Calculate scan duration before saving
ScanSchema.pre('save', function(next) {
  if (this.status === 'completed' && this.endTime && this.startTime) {
    this.scanDuration = Math.round((this.endTime - this.startTime) / 1000);
  }
  next();
});

// Calculate summary metrics
ScanSchema.pre('save', function(next) {
  if (this.vulnerabilities && this.vulnerabilities.length > 0) {
    const criticalCount = this.vulnerabilities.filter(v => v.severity === 'Critical').length;
    const highCount = this.vulnerabilities.filter(v => v.severity === 'High').length;
    const mediumCount = this.vulnerabilities.filter(v => v.severity === 'Medium').length;
    const lowCount = this.vulnerabilities.filter(v => v.severity === 'Low').length;
    
    const totalVulnerabilities = this.vulnerabilities.length;
    
    // Calculate security score (weighted based on severity)
    // Formula: 100 - (critical * 10 + high * 5 + medium * 2 + low * 1)
    let securityScore = 100 - (criticalCount * 10 + highCount * 5 + mediumCount * 2 + lowCount);
    
    // Ensure score is between 0 and 100
    securityScore = Math.max(0, Math.min(100, securityScore));
    
    this.summary = {
      totalVulnerabilities,
      criticalCount,
      highCount,
      mediumCount,
      lowCount,
      securityScore,
    };
  }
  next();
});

const Scan = mongoose.model('Scan', ScanSchema);

module.exports = Scan; 