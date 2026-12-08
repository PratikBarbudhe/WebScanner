import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Badge, Button, Table, Alert, Spinner } from 'react-bootstrap';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';

const ScanDetails = () => {
  const [scan, setScan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { id } = useParams();

  useEffect(() => {
    const fetchScanData = async () => {
      try {
        // Get token from local storage
        const token = localStorage.getItem('token');
        
        if (!token) {
          setError('Authentication error. Please login again.');
          setLoading(false);
          return;
        }
        
        const config = {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        };
        
        const res = await axios.get(`/api/scan/${id}`, config);
        setScan(res.data.data.scan);
        setLoading(false);
      } catch (err) {
        setError(
          err.response?.data?.message || 
          'Error fetching scan details. Please try again.'
        );
        setLoading(false);
      }
    };

    fetchScanData();
  }, [id]);

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
  };

  // Get status badge
  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return <Badge bg="success">Completed</Badge>;
      case 'in-progress':
        return <Badge bg="primary">In Progress</Badge>;
      case 'pending':
        return <Badge bg="warning" text="dark">Pending</Badge>;
      case 'failed':
        return <Badge bg="danger">Failed</Badge>;
      default:
        return <Badge bg="secondary">Unknown</Badge>;
    }
  };

  // Get severity badge
  const getSeverityBadge = (severity) => {
    switch (severity) {
      case 'Critical':
        return <Badge bg="danger">Critical</Badge>;
      case 'High':
        return <Badge bg="warning" text="dark">High</Badge>;
      case 'Medium':
        return <Badge bg="info">Medium</Badge>;
      case 'Low':
        return <Badge bg="success">Low</Badge>;
      default:
        return <Badge bg="secondary">Unknown</Badge>;
    }
  };

  if (loading) {
    return (
      <Container className="mt-5 text-center">
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading...</span>
        </Spinner>
        <p className="mt-2">Loading scan details...</p>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className="mt-5">
        <Alert variant="danger">{error}</Alert>
      </Container>
    );
  }

  if (!scan) {
    return (
      <Container className="mt-5">
        <Alert variant="warning">Scan not found</Alert>
      </Container>
    );
  }

  return (
    <Container className="mt-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1>Scan Results</h1>
        <div>
          {scan.status === 'completed' && (
            <Link to={`/reports/generate/${scan._id}`}>
              <Button variant="success" className="me-2">
                Generate Report
              </Button>
            </Link>
          )}
          <Link to="/scans">
            <Button variant="outline-secondary">Back to Scans</Button>
          </Link>
        </div>
      </div>
      
      {/* Overview Card */}
      <Card className="mb-4">
        <Card.Header>
          <h4 className="mb-0">Scan Overview</h4>
        </Card.Header>
        <Card.Body>
          <Row>
            <Col md={6}>
              <p><strong>Target URL:</strong> {scan.targetUrl}</p>
              <p><strong>Status:</strong> {getStatusBadge(scan.status)}</p>
              <p><strong>Start Time:</strong> {formatDate(scan.startTime)}</p>
              <p><strong>End Time:</strong> {scan.endTime ? formatDate(scan.endTime) : 'N/A'}</p>
            </Col>
            <Col md={6}>
              <p><strong>Duration:</strong> {scan.scanDuration ? `${scan.scanDuration} seconds` : 'N/A'}</p>
              <p><strong>Pages Scanned:</strong> {scan.scannedPages || 0}</p>
              <p>
                <strong>Vulnerabilities Found:</strong>{' '}
                {scan.vulnerabilities?.length || 0}
              </p>
              <p>
                <strong>Security Score:</strong>{' '}
                <span className={scan.summary?.securityScore > 80 ? 'text-success' : scan.summary?.securityScore > 60 ? 'text-warning' : 'text-danger'}>
                  {scan.summary?.securityScore || 'N/A'}
                </span>
              </p>
            </Col>
          </Row>
        </Card.Body>
      </Card>
      
      {/* Vulnerability Summary */}
      <Card className="mb-4">
        <Card.Header>
          <h4 className="mb-0">Vulnerability Summary</h4>
        </Card.Header>
        <Card.Body>
          <Row className="text-center">
            <Col>
              <div className="p-3 border rounded mb-3">
                <h2 className="text-danger">{scan.summary?.criticalCount || 0}</h2>
                <p className="mb-0">Critical</p>
              </div>
            </Col>
            <Col>
              <div className="p-3 border rounded mb-3">
                <h2 className="text-warning">{scan.summary?.highCount || 0}</h2>
                <p className="mb-0">High</p>
              </div>
            </Col>
            <Col>
              <div className="p-3 border rounded mb-3">
                <h2 className="text-info">{scan.summary?.mediumCount || 0}</h2>
                <p className="mb-0">Medium</p>
              </div>
            </Col>
            <Col>
              <div className="p-3 border rounded mb-3">
                <h2 className="text-success">{scan.summary?.lowCount || 0}</h2>
                <p className="mb-0">Low</p>
              </div>
            </Col>
          </Row>
        </Card.Body>
      </Card>
      
      {/* Vulnerabilities Table */}
      <Card className="mb-4">
        <Card.Header>
          <h4 className="mb-0">Detected Vulnerabilities</h4>
        </Card.Header>
        <Card.Body>
          {scan.vulnerabilities && scan.vulnerabilities.length > 0 ? (
            <Table hover responsive className="mt-2">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Severity</th>
                  <th>Description</th>
                  <th>Location</th>
                </tr>
              </thead>
              <tbody>
                {scan.vulnerabilities.map((vuln, index) => (
                  <React.Fragment key={index}>
                    <tr>
                      <td>{vuln.type}</td>
                      <td>{getSeverityBadge(vuln.severity)}</td>
                      <td>{vuln.description}</td>
                      <td className="text-truncate" style={{ maxWidth: "200px" }}>{vuln.location}</td>
                    </tr>
                    <tr>
                      <td colSpan="4" className="bg-light">
                        <strong>Remediation:</strong> {vuln.remediation}
                        {vuln.evidence && (
                          <div className="mt-2">
                            <strong>Evidence:</strong>
                            <pre className="p-2 bg-dark text-light rounded mt-1" style={{ fontSize: '0.8rem' }}>
                              {vuln.evidence}
                            </pre>
                          </div>
                        )}
                      </td>
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </Table>
          ) : (
            <Alert variant="success">
              No vulnerabilities were detected in this scan.
            </Alert>
          )}
        </Card.Body>
      </Card>
      
      {/* Scanned URLs */}
      <Card className="mb-4">
        <Card.Header>
          <h4 className="mb-0">Scanned URLs</h4>
        </Card.Header>
        <Card.Body>
          {scan.scannedUrls && scan.scannedUrls.length > 0 ? (
            <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
              <ul className="list-group">
                {scan.scannedUrls.map((url, index) => (
                  <li key={index} className="list-group-item">
                    {url}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Alert variant="info">
              No URLs were scanned or URL information is not available.
            </Alert>
          )}
        </Card.Body>
      </Card>
    </Container>
  );
};

export default ScanDetails; 