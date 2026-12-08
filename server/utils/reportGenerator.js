const path = require('path');
const fs = require('fs');

class ReportGenerator {
  constructor(scan, report) {
    this.scan = scan;
    this.report = report;
    this.outputDir = path.join(__dirname, '../uploads/reports');
  }

  async generate() {
    try {
      // Create reports directory if it doesn't exist
      if (!fs.existsSync(this.outputDir)) {
        fs.mkdirSync(this.outputDir, { recursive: true });
      }

      // Generate the filename
      const timestamp = new Date().getTime();
      const filename = `report_${this.scan._id}_${timestamp}.${this.report.format}`;
      const filePath = path.join(this.outputDir, filename);

      // Generate the report based on format
      switch (this.report.format) {
        case 'pdf':
          await this.generatePdfReport(filePath);
          break;
        case 'json':
          await this.generateJsonReport(filePath);
          break;
        case 'html':
          await this.generateHtmlReport(filePath);
          break;
        default:
          throw new Error(`Unsupported report format: ${this.report.format}`);
      }

      // Get file size
      const stats = fs.statSync(filePath);
      const fileSize = stats.size;

      // Generate relative URL path
      const fileUrl = `/reports/${filename}`;

      return {
        filename,
        fileUrl,
        fileSize,
      };
    } catch (error) {
      console.error('Error generating report:', error);
      throw error;
    }
  }

  async generatePdfReport(filePath) {
    try {
      // In a real application, use a PDF library
      // For now, let's simply create a placeholder HTML and convert it to PDF later
      const html = this.generateReportHtml();
      
      // For demonstration, we'll write the HTML to a file
      // In production, you would use a library like PDFKit or jsPDF
      fs.writeFileSync(filePath, html);
      
      // Simulate a real PDF generation process
      console.log(`PDF report would be generated at ${filePath}`);
      
      return true;
    } catch (error) {
      console.error('Error generating PDF report:', error);
      throw error;
    }
  }

  async generateJsonReport(filePath) {
    try {
      const jsonData = {
        scanId: this.scan._id,
        targetUrl: this.scan.targetUrl,
        scanDate: this.scan.startTime,
        scanDuration: this.scan.scanDuration,
        summary: this.scan.summary,
        vulnerabilities: this.scan.vulnerabilities,
        reportTitle: this.report.title,
        reportNotes: this.report.notes,
        generatedAt: new Date(),
      };

      fs.writeFileSync(filePath, JSON.stringify(jsonData, null, 2));
      
      return true;
    } catch (error) {
      console.error('Error generating JSON report:', error);
      throw error;
    }
  }

  async generateHtmlReport(filePath) {
    try {
      const html = this.generateReportHtml();
      fs.writeFileSync(filePath, html);
      
      return true;
    } catch (error) {
      console.error('Error generating HTML report:', error);
      throw error;
    }
  }

  generateReportHtml() {
    const vulnerabilities = this.scan.vulnerabilities || [];
    const summary = this.scan.summary || {};
    const includeRemediation = this.report.includeRemediation;
    const includeEvidence = this.report.includeEvidence;
    
    // Function to generate vulnerability table rows
    const generateVulnerabilityRows = () => {
      return vulnerabilities
        .map((vuln) => {
          let row = `
            <tr>
              <td>${vuln.type}</td>
              <td class="severity-${vuln.severity.toLowerCase()}">${vuln.severity}</td>
              <td>${vuln.description}</td>
              <td>${vuln.location}</td>
            </tr>
          `;
          
          if (includeRemediation) {
            row += `
              <tr class="remediation-row">
                <td colspan="4">
                  <strong>Remediation:</strong> ${vuln.remediation}
                </td>
              </tr>
            `;
          }
          
          if (includeEvidence && vuln.evidence) {
            row += `
              <tr class="evidence-row">
                <td colspan="4">
                  <strong>Evidence:</strong> <pre>${vuln.evidence}</pre>
                </td>
              </tr>
            `;
          }
          
          return row;
        })
        .join('');
    };
    
    // Create the HTML content
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${this.report.title}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
          }
          .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
          }
          .header {
            border-bottom: 2px solid #ddd;
            padding-bottom: 20px;
            margin-bottom: 30px;
          }
          .report-title {
            font-size: 28px;
            margin-bottom: 5px;
          }
          .report-subtitle {
            font-size: 16px;
            color: #666;
            margin-bottom: 20px;
          }
          .summary-box {
            background-color: #f5f5f5;
            border-radius: 5px;
            padding: 20px;
            margin-bottom: 30px;
          }
          .summary-title {
            font-size: 20px;
            margin-bottom: 15px;
          }
          .summary-stats {
            display: flex;
            flex-wrap: wrap;
            gap: 20px;
          }
          .summary-stat {
            flex: 1;
            min-width: 150px;
            background: white;
            padding: 15px;
            border-radius: 5px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          }
          .stat-value {
            font-size: 30px;
            font-weight: bold;
            margin-bottom: 5px;
          }
          .stat-label {
            font-size: 14px;
            color: #666;
          }
          .severity-critical { color: darkred; font-weight: bold; }
          .severity-high { color: red; font-weight: bold; }
          .severity-medium { color: orange; }
          .severity-low { color: green; }
          .vulnerabilities-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 30px;
          }
          .vulnerabilities-table th {
            background-color: #f2f2f2;
            text-align: left;
            padding: 12px;
            border-bottom: 2px solid #ddd;
          }
          .vulnerabilities-table td {
            padding: 12px;
            border-bottom: 1px solid #ddd;
            vertical-align: top;
          }
          .remediation-row, .evidence-row {
            background-color: #f9f9f9;
          }
          .remediation-row td, .evidence-row td {
            padding: 8px 12px 20px 12px;
            font-size: 14px;
          }
          .notes-box {
            margin-top: 30px;
            padding: 20px;
            background-color: #f9f9f9;
            border-radius: 5px;
            border-left: 4px solid #ddd;
          }
          pre {
            white-space: pre-wrap;
            overflow-x: auto;
            background-color: #f5f5f5;
            padding: 10px;
            border-radius: 3px;
            font-size: 13px;
          }
          .footer {
            margin-top: 50px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
            text-align: center;
            font-size: 12px;
            color: #666;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 class="report-title">${this.report.title}</h1>
            <div class="report-subtitle">
              <strong>Target URL:</strong> ${this.scan.targetUrl}<br>
              <strong>Scan Date:</strong> ${new Date(this.scan.startTime).toLocaleString()}<br>
              <strong>Report Generated:</strong> ${new Date().toLocaleString()}
            </div>
          </div>
          
          <div class="summary-box">
            <h2 class="summary-title">Vulnerability Summary</h2>
            <div class="summary-stats">
              <div class="summary-stat">
                <div class="stat-value">${summary.totalVulnerabilities || 0}</div>
                <div class="stat-label">Total Vulnerabilities</div>
              </div>
              <div class="summary-stat">
                <div class="stat-value severity-critical">${summary.criticalCount || 0}</div>
                <div class="stat-label">Critical</div>
              </div>
              <div class="summary-stat">
                <div class="stat-value severity-high">${summary.highCount || 0}</div>
                <div class="stat-label">High</div>
              </div>
              <div class="summary-stat">
                <div class="stat-value severity-medium">${summary.mediumCount || 0}</div>
                <div class="stat-label">Medium</div>
              </div>
              <div class="summary-stat">
                <div class="stat-value severity-low">${summary.lowCount || 0}</div>
                <div class="stat-label">Low</div>
              </div>
              <div class="summary-stat">
                <div class="stat-value">${summary.securityScore || 'N/A'}</div>
                <div class="stat-label">Security Score</div>
              </div>
            </div>
          </div>
          
          <h2>Vulnerabilities</h2>
          ${
            vulnerabilities.length > 0
              ? `<table class="vulnerabilities-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Severity</th>
                      <th>Description</th>
                      <th>Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${generateVulnerabilityRows()}
                  </tbody>
                </table>`
              : '<p>No vulnerabilities were found during this scan.</p>'
          }
          
          ${
            this.report.notes
              ? `<div class="notes-box">
                  <h3>Notes</h3>
                  <p>${this.report.notes}</p>
                </div>`
              : ''
          }
          
          <div class="footer">
            <p>Report generated by Web Vulnerability Scanner</p>
            <p>© ${new Date().getFullYear()} Your Company</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }
}

module.exports = ReportGenerator; 