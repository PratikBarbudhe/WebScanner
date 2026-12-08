const puppeteer = require('puppeteer');
const axios = require('axios');
const resolveBrowserExecutable = require('./browserExecutable');

class Scanner {
  constructor(scan) {
    this.scan = scan;
    this.targetUrl = scan.targetUrl;
    this.scanConfig = scan.scanConfig || {};
    this.vulnerabilities = [];
    this.scannedUrls = [];
    this.urlsToScan = new Set([this.targetUrl]);
    this.forms = [];
    this.browser = null;
    this.page = null;
    
    // Configuration limits
    this.maxUrls = 20; // Maximum URLs to scan
    this.pageTimeout = 10000; // 10 seconds per page
    this.maxScanTime = 120000; // 2 minutes total scan time
    this.scanStartTime = null;
  }

  async runScan() {
    this.scanStartTime = Date.now();
    
    try {
      console.log(`Starting scan for: ${this.targetUrl}`);
      
      // Launch browser with optimized settings
      const executablePath = resolveBrowserExecutable();
      if (!executablePath) {
        throw new Error(
          'No supported browser found. Install Chrome, Edge, or Brave, or set PUPPETEER_EXECUTABLE_PATH.'
        );
      }

      this.browser = await puppeteer.launch({
        executablePath,
        headless: 'new',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu',
          '--disable-extensions',
          '--disable-background-networking',
          '--disable-default-apps',
          '--disable-sync',
          '--disable-translate',
        ],
        timeout: 30000,
      });
      
      // Create new page with timeout
      this.page = await this.browser.newPage();
      
      // Set shorter timeouts
      this.page.setDefaultNavigationTimeout(this.pageTimeout);
      this.page.setDefaultTimeout(this.pageTimeout);
      
      // Set a reasonable viewport
      await this.page.setViewport({ width: 1280, height: 720 });
      
      // Set user agent
      await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      
      // Begin crawling
      console.log('Crawling site...');
      await this.crawlSite();
      console.log(`Crawled ${this.scannedUrls.length} URLs, found ${this.forms.length} forms`);
      
      // Run security tests (only if we have time)
      if (!this.isTimeExceeded()) {
        if (this.scanConfig.enabledTests?.sqlInjection !== false) {
          console.log('Testing SQL Injection...');
          await this.testSqlInjection();
        }
      }
      
      if (!this.isTimeExceeded()) {
        if (this.scanConfig.enabledTests?.xss !== false) {
          console.log('Testing XSS...');
          await this.testXSS();
        }
      }
      
      if (!this.isTimeExceeded()) {
        if (this.scanConfig.enabledTests?.csrf !== false) {
          console.log('Testing CSRF...');
          await this.testCSRF();
        }
      }
      
      if (!this.isTimeExceeded()) {
        if (this.scanConfig.enabledTests?.authentication !== false) {
          console.log('Testing Authentication...');
          await this.testAuthentication();
        }
      }
      
      if (!this.isTimeExceeded()) {
        if (this.scanConfig.enabledTests?.securityMisconfig !== false) {
          console.log('Testing Security Misconfigurations...');
          await this.testSecurityMisconfigurations();
        }
      }
      
      // Calculate summary
      const summary = this.calculateSummary();
      
      console.log(`Scan completed. Found ${this.vulnerabilities.length} vulnerabilities.`);
      
      return {
        vulnerabilities: this.vulnerabilities,
        scannedUrls: Array.from(this.scannedUrls),
        summary,
      };
    } catch (error) {
      console.error('Scanner error:', error.message);
      throw error;
    } finally {
      // Always close browser
      if (this.browser) {
        try {
          await this.browser.close();
        } catch (e) {
          console.error('Error closing browser:', e.message);
        }
      }
    }
  }

  isTimeExceeded() {
    return Date.now() - this.scanStartTime > this.maxScanTime;
  }

  calculateSummary() {
    const summary = {
      totalVulnerabilities: this.vulnerabilities.length,
      criticalCount: 0,
      highCount: 0,
      mediumCount: 0,
      lowCount: 0,
      securityScore: 100,
    };

    for (const vuln of this.vulnerabilities) {
      switch (vuln.severity) {
        case 'Critical':
          summary.criticalCount++;
          summary.securityScore -= 25;
          break;
        case 'High':
          summary.highCount++;
          summary.securityScore -= 15;
          break;
        case 'Medium':
          summary.mediumCount++;
          summary.securityScore -= 10;
          break;
        case 'Low':
          summary.lowCount++;
          summary.securityScore -= 5;
          break;
      }
    }

    summary.securityScore = Math.max(0, summary.securityScore);
    return summary;
  }

  async crawlSite() {
    const maxDepth = Math.min(this.scanConfig.scanDepth || 2, 3);
    const includeSubdomains = this.scanConfig.includeSubdomains || false;
    let currentDepth = 0;
    
    let targetUrlObj;
    try {
      targetUrlObj = new URL(this.targetUrl);
    } catch (e) {
      console.error('Invalid target URL:', this.targetUrl);
      return;
    }
    
    const baseHostname = targetUrlObj.hostname;
    
    while (currentDepth < maxDepth && this.urlsToScan.size > 0 && !this.isTimeExceeded()) {
      // Limit URLs per depth level
      const currentUrls = Array.from(this.urlsToScan).slice(0, 10);
      this.urlsToScan = new Set();
      
      for (const currentUrl of currentUrls) {
        // Check limits
        if (this.scannedUrls.length >= this.maxUrls || this.isTimeExceeded()) {
          break;
        }
        
        if (this.scannedUrls.includes(currentUrl)) continue;
        
        try {
          // Navigate to the URL with shorter timeout
          await this.page.goto(currentUrl, { 
            waitUntil: 'domcontentloaded', 
            timeout: this.pageTimeout 
          });
          
          this.scannedUrls.push(currentUrl);
          console.log(`  Scanned: ${currentUrl}`);
          
          // Find all links (with timeout protection)
          const links = await Promise.race([
            this.page.$$eval('a', (links) => 
              links.map(link => link.href).filter(href => href && !href.startsWith('javascript:') && !href.startsWith('mailto:'))
            ),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Link extraction timeout')), 5000))
          ]).catch(() => []);
          
          // Process links
          for (const link of links) {
            try {
              const linkUrl = new URL(link);
              
              // Skip non-http links
              if (!linkUrl.protocol.startsWith('http')) continue;
              
              // Check if we should include this URL
              if (!includeSubdomains && linkUrl.hostname !== baseHostname) {
                continue;
              }
              
              // Add to scan queue if not already scanned
              if (!this.scannedUrls.includes(link) && this.urlsToScan.size < 20) {
                this.urlsToScan.add(link);
              }
            } catch (e) {
              // Invalid URL, skip
            }
          }
          
          // Find and collect forms (with timeout protection)
          const forms = await this.collectForms().catch(() => []);
          this.forms = [...this.forms, ...forms];
          
        } catch (error) {
          console.error(`Error crawling ${currentUrl}:`, error.message);
        }
      }
      
      currentDepth++;
    }
  }

  async collectForms() {
    try {
      // Get all forms on the page
      const forms = await this.page.evaluate(() => {
        const formElements = document.querySelectorAll('form');
        return Array.from(formElements).slice(0, 5).map(form => {
          const inputs = Array.from(form.querySelectorAll('input, textarea, select'))
            .slice(0, 10)
            .map(input => ({
              name: input.name || '',
              type: input.type || '',
              id: input.id || '',
            }));
          
          return {
            action: form.action || '',
            method: form.method || 'get',
            inputs,
            id: form.id || '',
            name: form.name || '',
          };
        });
      });
      
      // Add page URL to each form for reference
      const url = await this.page.url();
      return forms.map(form => ({ ...form, pageUrl: url }));
    } catch (error) {
      return [];
    }
  }

  async testSqlInjection() {
    // Simplified test - just check for basic SQL injection indicators
    const sqlPayloads = ["' OR '1'='1' --", "1' OR '1'='1"];
    
    // Only test first 3 forms
    const formsToTest = this.forms.slice(0, 3);
    
    for (const form of formsToTest) {
      if (this.isTimeExceeded()) break;
      
      // Only test one payload per form
      const payload = sqlPayloads[0];
      
      try {
        await this.page.goto(form.pageUrl, { 
          waitUntil: 'domcontentloaded', 
          timeout: this.pageTimeout 
        });
        
        // Fill text inputs with the payload
        for (const input of form.inputs) {
          if (input.type === 'text' || input.type === 'password' || input.type === '' || input.type === 'email') {
            try {
              const selector = input.name ? `[name="${input.name}"]` : (input.id ? `#${input.id}` : null);
              if (selector) {
                await this.page.type(selector, payload, { delay: 0 });
              }
            } catch (e) {
              // Input not found, skip
            }
          }
        }
        
        // Try to submit the form
        try {
          await Promise.race([
            Promise.all([
              this.page.waitForNavigation({ timeout: 5000 }).catch(() => {}),
              this.page.evaluate(() => {
                const form = document.forms[0];
                if (form) form.submit();
              })
            ]),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Submit timeout')), 6000))
          ]);
        } catch (e) {
          // Navigation timeout, continue
        }
        
        // Check for SQL error messages
        const pageContent = await this.page.content();
        const hasSqlError = this.checkForSqlErrors(pageContent);
        
        if (hasSqlError) {
          this.vulnerabilities.push({
            type: 'SQL Injection',
            severity: 'Critical',
            description: 'Possible SQL injection vulnerability detected. SQL error messages were found in the response.',
            location: `${form.pageUrl} - Form: ${form.id || form.name || 'unnamed form'}`,
            remediation: 'Use prepared statements or parameterized queries. Validate and sanitize all user inputs. Never display SQL errors to users.',
            evidence: `SQL error detected when testing with payload`
          });
        }
      } catch (error) {
        console.error(`Error testing SQL injection:`, error.message);
      }
    }
  }

  checkForSqlErrors(content) {
    const sqlErrorPatterns = [
      'sql syntax',
      'mysql_fetch',
      'ora-01756',
      'ora-00933',
      'sqlstate',
      'mysql error',
      'postgresql error',
      'sqlite3::',
      'microsoft sql server',
      'syntax error at',
      'unclosed quotation',
      'unterminated string',
      'you have an error in your sql'
    ];
    
    const lowerContent = content.toLowerCase();
    return sqlErrorPatterns.some(pattern => lowerContent.includes(pattern));
  }

  async testXSS() {
    // Simplified XSS test
    const xssPayload = "<script>alert('XSS')</script>";
    
    // Only test first 3 forms
    const formsToTest = this.forms.slice(0, 3);
    
    for (const form of formsToTest) {
      if (this.isTimeExceeded()) break;
      
      try {
        await this.page.goto(form.pageUrl, { 
          waitUntil: 'domcontentloaded', 
          timeout: this.pageTimeout 
        });
        
        // Fill text inputs with the payload
        for (const input of form.inputs) {
          if (input.type === 'text' || input.type === 'textarea' || input.type === '' || input.type === 'search') {
            try {
              const selector = input.name ? `[name="${input.name}"]` : (input.id ? `#${input.id}` : null);
              if (selector) {
                await this.page.type(selector, xssPayload, { delay: 0 });
              }
            } catch (e) {
              // Input not found, skip
            }
          }
        }
        
        // Try to submit the form
        try {
          await Promise.race([
            Promise.all([
              this.page.waitForNavigation({ timeout: 5000 }).catch(() => {}),
              this.page.evaluate(() => {
                const form = document.forms[0];
                if (form) form.submit();
              })
            ]),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Submit timeout')), 6000))
          ]);
        } catch (e) {
          // Navigation timeout, continue
        }
        
        // Check if the payload is reflected in the response unencoded
        const pageContent = await this.page.content();
        const isReflected = pageContent.includes(xssPayload) || 
                           pageContent.includes("<script>alert(") ||
                           pageContent.includes("onerror=");
        
        if (isReflected) {
          this.vulnerabilities.push({
            type: 'Cross-Site Scripting (XSS)',
            severity: 'High',
            description: 'Cross-Site Scripting vulnerability detected. User input is reflected without proper encoding.',
            location: `${form.pageUrl} - Form: ${form.id || form.name || 'unnamed form'}`,
            remediation: 'Sanitize and encode all user inputs before displaying. Implement Content Security Policy (CSP). Use modern frameworks that auto-escape output.',
            evidence: `XSS payload reflected in response`
          });
        }
      } catch (error) {
        console.error(`Error testing XSS:`, error.message);
      }
    }
  }

  async testCSRF() {
    // Check forms for CSRF protection
    for (const form of this.forms) {
      if (this.isTimeExceeded()) break;
      
      // Skip GET forms
      if (form.method.toLowerCase() === 'get') continue;
      
      // Check for CSRF token indicators
      const hasCSRFToken = form.inputs.some(input => {
        const name = input.name.toLowerCase();
        return name.includes('csrf') || 
               name.includes('token') || 
               name.includes('_token') ||
               name.includes('authenticity') ||
               name.includes('nonce');
      });
      
      if (!hasCSRFToken) {
        this.vulnerabilities.push({
          type: 'Cross-Site Request Forgery (CSRF)',
          severity: 'Medium',
          description: 'Form lacks CSRF protection. An attacker could trick users into submitting malicious requests.',
          location: `${form.pageUrl} - Form: ${form.id || form.name || 'unnamed form'}`,
          remediation: 'Implement CSRF tokens for all state-changing forms. Use SameSite cookie attribute. Verify Origin/Referer headers.',
          evidence: 'No CSRF token found in form inputs'
        });
      }
    }
  }

  async testAuthentication() {
    // Check each scanned URL for authentication issues
    for (const urlStr of this.scannedUrls.slice(0, 5)) {
      if (this.isTimeExceeded()) break;
      
      try {
        // Check if using HTTP instead of HTTPS
        if (urlStr.startsWith('http://')) {
          await this.page.goto(urlStr, { 
            waitUntil: 'domcontentloaded', 
            timeout: this.pageTimeout 
          });
          
          // Check for password fields
          const hasPasswordField = await this.page.evaluate(() => {
            return document.querySelectorAll('input[type="password"]').length > 0;
          });
          
          if (hasPasswordField) {
            this.vulnerabilities.push({
              type: 'Insecure Authentication',
              severity: 'High',
              description: 'Login form found on non-HTTPS page. Credentials could be intercepted.',
              location: urlStr,
              remediation: 'Always use HTTPS for pages with login forms. Implement HSTS. Redirect all HTTP to HTTPS.',
              evidence: 'Password input field found on HTTP page'
            });
          }
        }
      } catch (error) {
        console.error(`Error testing authentication:`, error.message);
      }
    }
  }

  async testSecurityMisconfigurations() {
    // Test only the main URL for security headers
    try {
      const response = await axios.get(this.targetUrl, {
        validateStatus: () => true,
        timeout: 10000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      const headers = response.headers;
      
      // Check for missing security headers
      const missingHeaders = [];
      
      if (!headers['x-content-type-options']) {
        missingHeaders.push('X-Content-Type-Options');
      }
      if (!headers['x-frame-options'] && !headers['content-security-policy']?.includes('frame-ancestors')) {
        missingHeaders.push('X-Frame-Options');
      }
      if (!headers['content-security-policy']) {
        missingHeaders.push('Content-Security-Policy');
      }
      if (!headers['strict-transport-security'] && this.targetUrl.startsWith('https://')) {
        missingHeaders.push('Strict-Transport-Security');
      }
      
      if (missingHeaders.length > 0) {
        this.vulnerabilities.push({
          type: 'Missing Security Headers',
          severity: 'Medium',
          description: 'Important security headers are missing from the response.',
          location: this.targetUrl,
          remediation: 'Add security headers: Content-Security-Policy, X-Content-Type-Options, X-Frame-Options, Strict-Transport-Security.',
          evidence: `Missing headers: ${missingHeaders.join(', ')}`
        });
      }
      
      // Check for server information disclosure
      const serverHeader = headers['server'] || '';
      const xPoweredBy = headers['x-powered-by'] || '';
      
      if (serverHeader || xPoweredBy) {
        const disclosed = [serverHeader, xPoweredBy].filter(Boolean).join(', ');
        this.vulnerabilities.push({
          type: 'Information Disclosure',
          severity: 'Low',
          description: 'Server technology information is disclosed in HTTP headers.',
          location: this.targetUrl,
          remediation: 'Remove or obfuscate Server and X-Powered-By headers to prevent technology fingerprinting.',
          evidence: `Disclosed: ${disclosed}`
        });
      }
      
    } catch (error) {
      console.error(`Error testing security headers:`, error.message);
    }
  }
}

module.exports = Scanner;
