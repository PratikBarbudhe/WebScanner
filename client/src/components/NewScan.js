import React, { useState } from 'react';
import { Container, Form, Button, Card, Row, Col, Alert, ProgressBar } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const NewScan = () => {
  const [formData, setFormData] = useState({
    targetUrl: '',
    scanDepth: 2,
    includeSubdomains: false,
    enabledTests: {
      sqlInjection: true,
      xss: true,
      csrf: true,
      authentication: true,
      securityMisconfig: true,
    },
  });
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [scanId, setScanId] = useState('');
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStatus, setScanStatus] = useState('');
  const navigate = useNavigate();

  const { targetUrl, scanDepth, includeSubdomains, enabledTests } = formData;

  const onChange = (e) => {
    const { name, value, type, checked } = e.target;
    
    if (name.includes('.')) {
      // Handle nested properties (enabledTests)
      const [parent, child] = name.split('.');
      setFormData({
        ...formData,
        [parent]: {
          ...formData[parent],
          [child]: type === 'checkbox' ? checked : value,
        },
      });
    } else {
      // Handle normal properties
      setFormData({
        ...formData,
        [name]: type === 'checkbox' ? checked : value,
      });
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    // Basic validation
    if (!targetUrl) {
      setError('Please enter a target URL');
      return;
    }
    
    try {
      // Validate URL format
      new URL(targetUrl);
    } catch (err) {
      setError('Please enter a valid URL (e.g., https://example.com)');
      return;
    }
    
    try {
      setLoading(true);
      
      // Get token from local storage
      const token = localStorage.getItem('token');
      
      if (!token) {
        setError('Authentication error. Please login again.');
        setLoading(false);
        return;
      }
      
      const config = {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      };
      
      // Prepare scan configuration object
      const scanConfig = {
        scanDepth: parseInt(scanDepth),
        includeSubdomains,
        enabledTests,
      };
      
      // Start new scan
      const res = await axios.post(
        '/api/scan',
        { targetUrl, scanConfig },
        config
      );
      
      // Get scan ID from response
      const newScanId = res.data.data.scan._id;
      setScanId(newScanId);
      setScanStatus('pending');
      
      // Start polling for scan progress
      pollScanProgress(newScanId, token);
      
    } catch (err) {
      setError(
        err.response?.data?.message || 
        'Failed to start scan. Please try again.'
      );
      setLoading(false);
    }
  };

  // Poll for scan progress
  const pollScanProgress = async (id, token) => {
    try {
      const config = {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      };
      
      // Create polling interval
      const interval = setInterval(async () => {
        const res = await axios.get(`/api/scan/${id}/progress`, config);
        const { progress, status } = res.data.data;
        
        setScanProgress(progress);
        setScanStatus(status);
        
        // When scan is completed or failed, stop polling
        if (status === 'completed' || status === 'failed') {
          clearInterval(interval);
          setLoading(false);
          
          // If completed, redirect to scan results
          if (status === 'completed') {
            navigate(`/scans/${id}`);
          }
        }
      }, 2000);
      
      // Clean up interval when component unmounts
      return () => clearInterval(interval);
    } catch (err) {
      setError('Error checking scan progress');
      setLoading(false);
    }
  };

  // Cancel scan
  const cancelScan = async () => {
    if (!scanId) return;
    
    try {
      // Get token from local storage
      const token = localStorage.getItem('token');
      
      const config = {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      };
      
      await axios.patch(`/api/scan/${scanId}/cancel`, {}, config);
      
      setScanStatus('failed');
      setLoading(false);
      setError('Scan cancelled by user');
    } catch (err) {
      setError('Failed to cancel scan');
    }
  };

  return (
    <Container className="mt-4">
      <h1 className="mb-4">New Vulnerability Scan</h1>
      
      <Card className="mb-4">
        <Card.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          
          {scanId ? (
            <div className="scan-progress">
              <h3>Scan in Progress</h3>
              <p>Status: {scanStatus}</p>
              <ProgressBar 
                animated 
                variant={scanStatus === 'failed' ? 'danger' : 'primary'} 
                now={scanProgress} 
                label={`${scanProgress}%`} 
                className="mb-3"
              />
              
              {scanStatus === 'in-progress' && (
                <Button 
                  variant="danger" 
                  onClick={cancelScan}
                >
                  Cancel Scan
                </Button>
              )}
              
              {scanStatus === 'completed' && (
                <div className="text-center">
                  <p className="text-success">Scan completed successfully!</p>
                  <Button 
                    variant="primary" 
                    onClick={() => navigate(`/scans/${scanId}`)}
                  >
                    View Results
                  </Button>
                </div>
              )}
              
              {scanStatus === 'failed' && (
                <div className="text-center">
                  <p className="text-danger">Scan failed or was cancelled.</p>
                  <Button 
                    variant="primary" 
                    onClick={() => {
                      setScanId('');
                      setLoading(false);
                    }}
                  >
                    Start New Scan
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <Form onSubmit={onSubmit}>
              <Form.Group className="mb-4">
                <Form.Label>Target URL</Form.Label>
                <Form.Control
                  type="text"
                  name="targetUrl"
                  value={targetUrl}
                  onChange={onChange}
                  placeholder="https://example.com"
                  required
                />
                <Form.Text className="text-muted">
                  Enter the full URL of the website you want to scan
                </Form.Text>
              </Form.Group>
              
              <Row className="mb-3">
                <Col md={6}>
                  <Form.Group>
                    <Form.Label>Scan Depth</Form.Label>
                    <Form.Control
                      as="select"
                      name="scanDepth"
                      value={scanDepth}
                      onChange={onChange}
                    >
                      <option value="1">Low (1 level deep)</option>
                      <option value="2">Medium (2 levels deep)</option>
                      <option value="3">High (3 levels deep)</option>
                    </Form.Control>
                    <Form.Text className="text-muted">
                      How deep to crawl the website. Higher depth means longer scan time.
                    </Form.Text>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mt-2">
                    <Form.Check
                      type="checkbox"
                      label="Include subdomains"
                      name="includeSubdomains"
                      checked={includeSubdomains}
                      onChange={onChange}
                    />
                    <Form.Text className="text-muted">
                      Scan subdomains of the target URL as well
                    </Form.Text>
                  </Form.Group>
                </Col>
              </Row>
              
              <h5 className="mt-4 mb-3">Vulnerability Tests</h5>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-2">
                    <Form.Check
                      type="checkbox"
                      label="SQL Injection"
                      name="enabledTests.sqlInjection"
                      checked={enabledTests.sqlInjection}
                      onChange={onChange}
                    />
                  </Form.Group>
                  <Form.Group className="mb-2">
                    <Form.Check
                      type="checkbox"
                      label="Cross-Site Scripting (XSS)"
                      name="enabledTests.xss"
                      checked={enabledTests.xss}
                      onChange={onChange}
                    />
                  </Form.Group>
                  <Form.Group className="mb-2">
                    <Form.Check
                      type="checkbox"
                      label="Cross-Site Request Forgery (CSRF)"
                      name="enabledTests.csrf"
                      checked={enabledTests.csrf}
                      onChange={onChange}
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-2">
                    <Form.Check
                      type="checkbox"
                      label="Authentication Vulnerabilities"
                      name="enabledTests.authentication"
                      checked={enabledTests.authentication}
                      onChange={onChange}
                    />
                  </Form.Group>
                  <Form.Group className="mb-2">
                    <Form.Check
                      type="checkbox"
                      label="Security Misconfigurations"
                      name="enabledTests.securityMisconfig"
                      checked={enabledTests.securityMisconfig}
                      onChange={onChange}
                    />
                  </Form.Group>
                </Col>
              </Row>
              
              <div className="d-grid gap-2 mt-4">
                <Button
                  variant="primary"
                  type="submit"
                  size="lg"
                  disabled={loading}
                >
                  {loading ? 'Starting Scan...' : 'Start Scan'}
                </Button>
              </div>
            </Form>
          )}
        </Card.Body>
      </Card>
      
      <Card className="mb-4">
        <Card.Header>Security Notice</Card.Header>
        <Card.Body>
          <p className="mb-2">
            <strong>Important:</strong> Only scan websites that you own or have explicit permission to test.
          </p>
          <p className="mb-0">
            Unauthorized scanning of websites may be illegal and could result in legal consequences.
            This tool is intended for security professionals, developers, and legitimate security testing only.
          </p>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default NewScan; 