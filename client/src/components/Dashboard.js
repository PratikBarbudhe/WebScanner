import React, { useState, useEffect, useCallback } from 'react';
import { Container, Row, Col, Card, Button, Table, Modal } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';

// Register ChartJS components
ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const Dashboard = () => {
  const [dashboardData, setDashboardData] = useState({
    scanStats: {
      total: 0,
      completed: 0,
      pending: 0,
      failed: 0,
    },
    vulnerabilityStats: {
      total: 0,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    },
    recentScans: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteModal, setDeleteModal] = useState({ show: false, scanId: null, scanUrl: '' });
  const [deleting, setDeleting] = useState(false);

  const fetchDashboardData = useCallback(async () => {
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
      
      const res = await axios.get('/api/users/dashboard', config);
      setDashboardData(res.data.data);
      setLoading(false);
    } catch (err) {
      setError('Error fetching dashboard data');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Handle delete confirmation modal
  const handleDeleteClick = (scanId, scanUrl) => {
    setDeleteModal({ show: true, scanId, scanUrl });
  };

  const handleDeleteClose = () => {
    setDeleteModal({ show: false, scanId: null, scanUrl: '' });
  };

  const handleDeleteConfirm = async () => {
    try {
      setDeleting(true);
      const token = localStorage.getItem('token');
      
      const config = {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      };
      
      await axios.delete(`/api/scan/${deleteModal.scanId}`, config);
      
      // Close modal and refresh data
      setDeleteModal({ show: false, scanId: null, scanUrl: '' });
      setDeleting(false);
      
      // Refresh dashboard data
      fetchDashboardData();
    } catch (err) {
      setError(err.response?.data?.message || 'Error deleting scan');
      setDeleting(false);
      setDeleteModal({ show: false, scanId: null, scanUrl: '' });
    }
  };

  // Chart data for vulnerability statistics
  const chartData = {
    labels: ['Critical', 'High', 'Medium', 'Low'],
    datasets: [
      {
        label: 'Vulnerabilities by Severity',
        data: [
          dashboardData.vulnerabilityStats.critical,
          dashboardData.vulnerabilityStats.high,
          dashboardData.vulnerabilityStats.medium,
          dashboardData.vulnerabilityStats.low,
        ],
        backgroundColor: [
          'rgba(220, 53, 69, 0.7)',
          'rgba(253, 126, 20, 0.7)',
          'rgba(255, 193, 7, 0.7)',
          'rgba(40, 167, 69, 0.7)',
        ],
        borderWidth: 1,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          precision: 0,
        },
      },
    },
    plugins: {
      legend: {
        display: false,
      },
      title: {
        display: true,
        text: 'Vulnerability Distribution',
      },
    },
  };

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
        return <span className="badge bg-success">Completed</span>;
      case 'in-progress':
        return <span className="badge bg-primary">In Progress</span>;
      case 'pending':
        return <span className="badge bg-warning text-dark">Pending</span>;
      case 'failed':
        return <span className="badge bg-danger">Failed</span>;
      default:
        return <span className="badge bg-secondary">Unknown</span>;
    }
  };

  if (loading) {
    return (
      <Container className="mt-5">
        <div className="text-center">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="mt-2">Loading dashboard data...</p>
        </div>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className="mt-5">
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      </Container>
    );
  }

  return (
    <Container className="mt-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1>Dashboard</h1>
        <Link to="/newscan">
          <Button variant="primary">New Scan</Button>
        </Link>
      </div>
      
      {/* Stats Cards */}
      <Row className="mb-4">
        <Col md={3}>
          <Card className="mb-3 text-center h-100">
            <Card.Body>
              <h1 className="display-4">{dashboardData.scanStats.total}</h1>
              <Card.Title>Total Scans</Card.Title>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="mb-3 text-center bg-success text-white h-100">
            <Card.Body>
              <h1 className="display-4">{dashboardData.scanStats.completed}</h1>
              <Card.Title>Completed</Card.Title>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="mb-3 text-center bg-warning h-100">
            <Card.Body>
              <h1 className="display-4">{dashboardData.scanStats.pending}</h1>
              <Card.Title>Pending</Card.Title>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="mb-3 text-center bg-danger text-white h-100">
            <Card.Body>
              <h1 className="display-4">{dashboardData.scanStats.failed}</h1>
              <Card.Title>Failed</Card.Title>
            </Card.Body>
          </Card>
        </Col>
      </Row>
      
      {/* Vulnerability Chart */}
      <Row className="mb-4">
        <Col md={6}>
          <Card className="h-100">
            <Card.Header>Vulnerability Statistics</Card.Header>
            <Card.Body>
              <div style={{ height: '300px' }}>
                <Bar data={chartData} options={chartOptions} />
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={6}>
          <Card className="h-100">
            <Card.Header>Summary</Card.Header>
            <Card.Body>
              <Row>
                <Col xs={6} className="mb-3">
                  <h5>Total Vulnerabilities</h5>
                  <h3>{dashboardData.vulnerabilityStats.total}</h3>
                </Col>
                <Col xs={6} className="mb-3">
                  <h5>Critical Issues</h5>
                  <h3 className="text-danger">{dashboardData.vulnerabilityStats.critical}</h3>
                </Col>
                <Col xs={6} className="mb-3">
                  <h5>High Issues</h5>
                  <h3 className="text-warning">{dashboardData.vulnerabilityStats.high}</h3>
                </Col>
                <Col xs={6} className="mb-3">
                  <h5>Medium Issues</h5>
                  <h3 className="text-info">{dashboardData.vulnerabilityStats.medium}</h3>
                </Col>
              </Row>
            </Card.Body>
          </Card>
        </Col>
      </Row>
      
      {/* Recent Scans Table */}
      <Card className="mb-4">
        <Card.Header>Recent Scans</Card.Header>
        <Card.Body>
          {dashboardData.recentScans && dashboardData.recentScans.length > 0 ? (
            <Table hover responsive>
              <thead>
                <tr>
                  <th>Target URL</th>
                  <th>Start Time</th>
                  <th>Status</th>
                  <th>Vulnerabilities</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {dashboardData.recentScans.map((scan) => (
                  <tr key={scan._id}>
                    <td>{scan.targetUrl}</td>
                    <td>{formatDate(scan.startTime)}</td>
                    <td>{getStatusBadge(scan.status)}</td>
                    <td>{scan.summary?.totalVulnerabilities || 0}</td>
                    <td>
                      <Link to={`/scans/${scan._id}`}>
                        <Button variant="outline-primary" size="sm" className="me-2">
                          View
                        </Button>
                      </Link>
                      {scan.status === 'completed' && (
                        <Link to={`/reports/generate/${scan._id}`}>
                          <Button variant="outline-success" size="sm" className="me-2">
                            Report
                          </Button>
                        </Link>
                      )}
                      <Button 
                        variant="outline-danger" 
                        size="sm"
                        onClick={() => handleDeleteClick(scan._id, scan.targetUrl)}
                        disabled={scan.status === 'in-progress'}
                        title={scan.status === 'in-progress' ? 'Cannot delete while scan is in progress' : 'Delete scan'}
                      >
                        Delete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <div className="text-center py-4">
              <p className="mb-0">No scans found. Start your first scan now!</p>
            </div>
          )}
        </Card.Body>
        <Card.Footer className="text-end">
          <Link to="/scans">View All Scans</Link>
        </Card.Footer>
      </Card>

      {/* Delete Confirmation Modal */}
      <Modal show={deleteModal.show} onHide={handleDeleteClose} centered>
        <Modal.Header closeButton>
          <Modal.Title>Confirm Delete</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>Are you sure you want to delete this scan?</p>
          <p className="text-muted mb-0">
            <strong>Target:</strong> {deleteModal.scanUrl}
          </p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleDeleteClose} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDeleteConfirm} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete'}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default Dashboard; 