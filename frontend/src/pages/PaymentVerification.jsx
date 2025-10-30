import { useState, useEffect } from 'react';
import { api } from '../api';
import { useNavigate, useLocation } from 'react-router-dom';

export default function PaymentVerification() {
  const navigate = useNavigate();
  const location = useLocation();
  const [uploadStatus, setUploadStatus] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [verifications, setVerifications] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [activeTab, setActiveTab] = useState('registrations'); // 'registrations' or 'verifications'
  const [sortField, setSortField] = useState('id');
  const [sortOrder, setSortOrder] = useState('desc');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuthAndLoad = async () => {
      setIsLoading(true);
      try {
        const user = JSON.parse(localStorage.getItem('auth_user') || 'null');
        if (!user || user.role !== 'superadmin') {
          navigate('/login', { state: { from: location.pathname } });
          return;
        }
        await loadData();
      } catch (err) {
        console.error('Auth check error:', err);
        navigate('/login', { state: { from: location.pathname } });
      } finally {
        setIsLoading(false);
      }
    };
    checkAuthAndLoad();
  }, [navigate, location.pathname]);

  const loadData = async () => {
    try {
      // Load registrations first
      const regRes = await api.get('/api/payments/registrations');
      setRegistrations(regRes.data || []);
      
      // Then load verifications
      const verfRes = await api.get('/api/payments/verifications');
      setVerifications(verfRes.data || []);
    } catch (err) {
      console.error('Load data error:', err);
      if (err.response?.status === 401) {
        // Check if token exists
        const token = localStorage.getItem('auth_token');
        if (!token) {
          navigate('/login', { state: { from: location.pathname } });
          return;
        }
        
        // If token exists but we get 401, check if it's valid
        try {
          const user = JSON.parse(localStorage.getItem('auth_user') || 'null');
          if (!user || user.role !== 'superadmin') {
            localStorage.removeItem('auth_token');
            localStorage.removeItem('auth_user');
            navigate('/login', { state: { from: location.pathname } });
            return;
          }
        } catch {
          localStorage.removeItem('auth_token');
          localStorage.removeItem('auth_user');
          navigate('/login', { state: { from: location.pathname } });
          return;
        }
      }
      setUploadStatus(
        err.response?.status === 403 ? 'You do not have permission to access this page.' :
        err.response?.data?.error || 'Failed to load payment data'
      );
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'xlsx' && ext !== 'csv') {
      setUploadStatus('Only .xlsx and .csv files are allowed');
      return;
    }

    setIsUploading(true);
    setUploadStatus('');

    try {
      const formData = new FormData();
      formData.append('file', file);

      await api.post('/api/payments/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setUploadStatus('Upload successful');
      loadData();
    } catch (err) {
      console.error('Upload error:', err);
      if (err.response?.status === 401) {
        navigate('/login', { state: { from: location.pathname } });
        return;
      }
      setUploadStatus(err.response?.data?.error || 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleApprove = async (id) => {
    try {
      await api.post(`/api/payments/approve/${id}`);
      setRegistrations(prev => 
        prev.map(r => r.id === id ? { ...r, paymentVerificationStatus: 'verified' } : r)
      );
    } catch (err) {
      console.error('Approve error:', err);
      if (err.response?.status === 401) {
        navigate('/login', { state: { from: location.pathname } });
        return;
      }
      setUploadStatus(err.response?.data?.error || 'Failed to approve registration');
    }
  };

  const handleReject = async (id) => {
    try {
      await api.post(`/api/payments/reject/${id}`);
      setRegistrations(prev => 
        prev.map(r => r.id === id ? { ...r, paymentVerificationStatus: 'rejected' } : r)
      );
    } catch (err) {
      console.error('Reject error:', err);
      if (err.response?.status === 401) {
        navigate('/login', { state: { from: location.pathname } });
        return;
      }
      setUploadStatus(err.response?.data?.error || 'Failed to reject registration');
    }
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const handleClearVerifications = async () => {
    if (!window.confirm('This will permanently remove all uploaded verification entries and reset registration verification statuses. Continue?')) return;
    setIsUploading(true);
    setUploadStatus('Clearing verifications...');
    try {
      await api.delete('/api/payments/verifications');
      setUploadStatus('Verification list cleared');
      await loadData();
    } catch (err) {
      console.error('Clear verifications error:', err);
      setUploadStatus(err.response?.data?.error || 'Failed to clear verifications');
    } finally {
      setIsUploading(false);
    }
  };

  const sortedRegistrations = [...registrations].sort((a, b) => {
    let aVal = a[sortField];
    let bVal = b[sortField];

    if (typeof aVal === 'string') aVal = aVal.toLowerCase();
    if (typeof bVal === 'string') bVal = bVal.toLowerCase();

    if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  if (isLoading) {
    return (
      <div className="payment-verification">
        <h1>Payment Verification</h1>
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Loading payment data...</p>
        </div>
      </div>
    );
  }

  if (uploadStatus && uploadStatus !== 'Upload successful') {
    return (
      <div className="payment-verification">
        <h1>Payment Verification</h1>
        <div className="error-container">
          <div className="error-message">{uploadStatus}</div>
          <button onClick={() => { setUploadStatus(''); loadData(); }}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="payment-verification">
      <h1>Payment Verification</h1>

      {/* Upload Section */}
      <section className="upload-section">
        <h2>Upload Payment Data</h2>
        <p className="help-text">Upload an Excel file (.xlsx) or CSV file with Roll Numbers and Payment IDs</p>
            
        <div className="upload-controls">
          <input
            type="file"
            accept=".xlsx,.csv"
            onChange={handleFileUpload}
            disabled={isUploading}
          />
          {isUploading && <div className="loading-spinner"></div>}
        </div>

        {uploadStatus && (
          <div className={`upload-status ${uploadStatus.includes('success') ? 'success' : 'error'}`}>
            {uploadStatus}
          </div>
        )}
      </section>

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === 'registrations' ? 'active' : ''}`}
          onClick={() => setActiveTab('registrations')}
        >
          Registrations
        </button>
        <button
          className={`tab-btn ${activeTab === 'verifications' ? 'active' : ''}`}
          onClick={() => setActiveTab('verifications')}
        >
          Verifications List
        </button>
      </div>

      {/* Registrations Table */}
      {activeTab === 'registrations' && (
        <section className="registrations-section">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th onClick={() => handleSort('id')}>
                    ID {sortField === 'id' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('name')}>
                    Name {sortField === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('eventName')}>
                    Event {sortField === 'eventName' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th onClick={() => handleSort('answers')}>Roll Number</th>
                  <th onClick={() => handleSort('answers')}>Payment ID</th>
                  <th onClick={() => handleSort('paymentVerificationStatus')}>
                    Status {sortField === 'paymentVerificationStatus' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedRegistrations.map(reg => {
                  const answers = typeof reg.answers === 'string' ? JSON.parse(reg.answers) : reg.answers;
                  return (
                    <tr key={reg.id}>
                      <td>{reg.id}</td>
                      <td>{reg.name}</td>
                      <td>{reg.eventName}</td>
                      <td>{answers?.['Roll Number'] || '—'}</td>
                      <td>{answers?.['Payment ID'] || '—'}</td>
                      <td>
                        <span className={`status-badge ${reg.paymentVerificationStatus}`}>
                          {reg.paymentVerificationStatus || 'pending'}
                        </span>
                      </td>
                      <td>
                        {reg.paymentVerificationStatus !== 'verified' && (
                          <button 
                            className="approve-btn"
                            onClick={() => handleApprove(reg.id)}
                          >
                            Approve
                          </button>
                        )}
                        {reg.paymentVerificationStatus !== 'rejected' && (
                          <button 
                            className="reject-btn"
                            onClick={() => handleReject(reg.id)}
                          >
                            Reject
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Verifications Table */}
      {activeTab === 'verifications' && (
        <section className="verifications-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Uploaded Verifications</h3>
            <div>
              <button className="danger-btn" onClick={handleClearVerifications} disabled={isUploading}>Clear Verifications</button>
            </div>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Roll Number</th>
                  <th>Payment ID</th>
                  <th>Student Name</th>
                  <th>Event</th>
                  <th>Uploaded At</th>
                </tr>
              </thead>
              <tbody>
                {verifications.map(v => (
                  <tr key={v.id}>
                    <td>{v.rollNumber}</td>
                    <td>{v.paymentId}</td>
                    <td>{v.studentName || '—'}</td>
                    <td>{v.eventName || '—'}</td>
                    <td>{new Date(v.uploadedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <style>{`
        .payment-verification {
          padding: 20px;
          max-width: 1200px;
          margin: 0 auto;
        }

        h1 {
          margin-bottom: 24px;
          color: var(--text);
        }

        .upload-section {
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 20px;
          margin-bottom: 24px;
        }

        .help-text {
          color: var(--muted);
          margin-bottom: 16px;
          font-size: 14px;
        }

        .upload-controls {
          display: flex;
          gap: 12px;
          align-items: center;
        }

        .upload-status {
          margin-top: 12px;
          padding: 8px 12px;
          border-radius: 6px;
          font-size: 14px;
        }

        .upload-status.success {
          background: rgba(34, 197, 94, 0.1);
          color: #22c55e;
          border: 1px solid rgba(34, 197, 94, 0.2);
        }

        .upload-status.error {
          background: rgba(239, 68, 68, 0.1);
          color: #ef4444;
          border: 1px solid rgba(239, 68, 68, 0.2);
        }

        .tabs {
          display: flex;
          gap: 8px;
          margin-bottom: 20px;
        }

        .tab-btn {
          padding: 8px 16px;
          border: 1px solid var(--border);
          border-radius: 8px;
          background: var(--card);
          color: var(--text);
          cursor: pointer;
          transition: all 0.2s;
        }

        .tab-btn:hover {
          border-color: var(--primary);
        }

        .tab-btn.active {
          background: var(--primary);
          color: white;
          border-color: var(--primary);
        }

        .table-wrapper {
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 14px;
          overflow-x: auto;
        }

        table {
          width: 100%;
          border-collapse: collapse;
        }

        th {
          background: var(--bg);
          padding: 12px;
          text-align: left;
          color: var(--muted);
          font-weight: 600;
          cursor: pointer;
        }

        th:hover {
          color: var(--primary);
        }

        td {
          padding: 12px;
          border-top: 1px solid var(--border);
        }

        .loading-spinner {
          width: 24px;
          height: 24px;
          border: 2px solid var(--primary);
          border-top-color: transparent;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .status-badge {
          display: inline-block;
          padding: 4px 8px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 500;
        }

        .status-badge.verified {
          background: rgba(34, 197, 94, 0.1);
          color: #22c55e;
        }

        .status-badge.rejected {
          background: rgba(239, 68, 68, 0.1);
          color: #ef4444;
        }

        .status-badge.pending {
          background: rgba(234, 179, 8, 0.1);
          color: #eab308;
        }

        .approve-btn,
        .reject-btn {
          padding: 4px 8px;
          border-radius: 6px;
          font-size: 12px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .approve-btn {
          background: rgba(34, 197, 94, 0.1);
          color: #22c55e;
          border: 1px solid rgba(34, 197, 94, 0.2);
        }

        .reject-btn {
          background: rgba(239, 68, 68, 0.1);
          color: #ef4444;
          border: 1px solid rgba(239, 68, 68, 0.2);
          margin-left: 8px;
        }

        .approve-btn:hover {
          background: rgba(34, 197, 94, 0.2);
          transform: translateY(-1px);
        }

        .reject-btn:hover {
          background: rgba(239, 68, 68, 0.2);
          transform: translateY(-1px);
        }

        .danger-btn {
          padding: 8px 12px;
          border-radius: 8px;
          background: rgba(239,68,68,0.08);
          color: #ef4444;
          border: 1px solid rgba(239,68,68,0.18);
          cursor: pointer;
        }

        .danger-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .loading-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 40px;
          text-align: center;
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 14px;
          margin: 20px 0;
        }

        .loading-container p {
          color: var(--muted);
          margin-top: 16px;
        }

        .error-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 40px;
          text-align: center;
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 14px;
          margin: 20px 0;
        }

        .error-message {
          color: #ef4444;
          margin-bottom: 16px;
        }

        .error-container button {
          padding: 8px 16px;
          border: 1px solid var(--border);
          border-radius: 8px;
          background: var(--card);
          color: var(--text);
          cursor: pointer;
          transition: all 0.2s;
        }

        .error-container button:hover {
          border-color: var(--primary);
          transform: translateY(-1px);
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 768px) {
          .payment-verification {
            padding: 16px;
          }

          .tabs {
            overflow-x: auto;
            padding-bottom: 8px;
          }

          td, th {
            padding: 8px;
            font-size: 14px;
          }
        }
      `}</style>
    </div>
  );
}