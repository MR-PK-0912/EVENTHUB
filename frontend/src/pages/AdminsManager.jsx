import { useEffect, useState } from 'react'
import { api } from '../api'

export default function AdminsManager() {
  const [data, setData] = useState({ super_admins: [], admins: [] })
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('admin')
  const [msg, setMsg] = useState('')
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get('/api/admins')
      setData(res.data || { super_admins: [], admins: [] })
    } catch (e) {
      setData({ super_admins: [], admins: [] })
      setMsg('Failed to load admins')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const add = async (e) => {
    e.preventDefault()
    if (!email) return setMsg('Email required')
    setAdding(true)
    try {
      const res = await api.post('/api/admins', { email, role })
      setData(res.data || data)
      setEmail('')
      setMsg('Admin added successfully')
      setTimeout(() => setMsg(''), 3000)
    } catch (err) {
      setMsg(err?.response?.data?.error || 'Failed to add admin')
    } finally {
      setAdding(false)
    }
  }

  const remove = async (eMail) => {
    if (!confirm(`Remove ${eMail} from admins?`)) return
    setRemoving(eMail)
    try {
      const res = await api.delete('/api/admins', { data: { email: eMail } })
      setData(res.data || { super_admins: [], admins: [] })
      setMsg('Admin removed successfully')
      setTimeout(() => setMsg(''), 3000)
    } catch (err) {
      setMsg(err?.response?.data?.error || 'Failed to remove admin')
    } finally {
      setRemoving('')
    }
  }

  const totalAdmins = (data.super_admins?.length || 0) + (data.admins?.length || 0)

  return (
    <div className="admins-manager">
      <div className="header-section">
        <div className="header-content">
          <div className="header-title">
            <div className="header-icon">👥</div>
            <div>
              <h1>Manage Admins</h1>
              <div className="header-subtitle">Add and manage system administrators</div>
            </div>
          </div>
          <div className="stats-badge">
            {totalAdmins} Total Admins
          </div>
        </div>
      </div>

      <div className="main-content">
        {msg && (
          <div className={`alert ${msg.includes('success') ? 'success' : 'error'}`}>
            <div className="alert-content">
              <div className="alert-icon">
                {msg.includes('success') ? '✅' : '⚠️'}
              </div>
              <span>{msg}</span>
              <button className="alert-close" onClick={() => setMsg('')}>×</button>
            </div>
          </div>
        )}

        <section className="add-admin-section">
          <div className="section-header">
            <div className="section-icon">➕</div>
            <div>
              <div className="section-title">Add New Admin</div>
              <div className="section-subtitle">Grant admin access to users</div>
            </div>
          </div>

          <form onSubmit={add} className="add-admin-form">
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input 
                type="email"
                className="form-input"
                placeholder="admin@example.com" 
                value={email} 
                onChange={e => setEmail(e.target.value)}
                disabled={adding}
              />
            </div>
            
            <div className="form-group">
              <label className="form-label">Role</label>
              <select 
                className="form-select" 
                value={role} 
                onChange={e => setRole(e.target.value)}
                disabled={adding}
              >
                <option value="admin">Admin</option>
                <option value="superadmin">Super Admin</option>
              </select>
            </div>

            <button type="submit" className="add-btn" disabled={adding || !email}>
              {adding ? (
                <>
                  <div className="loading-spinner"></div>
                  Adding...
                </>
              ) : (
                <>
                  ➕ Add Admin
                </>
              )}
            </button>
          </form>
        </section>

        {loading ? (
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Loading administrators...</p>
          </div>
        ) : (
          <div className="admins-grid">
            <section className="admin-section">
              <div className="section-card">
                <div className="card-header">
                  <div className="card-icon super">👑</div>
                  <div>
                    <h3 className="card-title">Super Admins</h3>
                    <p className="card-subtitle">Full system access</p>
                  </div>
                  <div className="count-badge super">
                    {data.super_admins?.length || 0}
                  </div>
                </div>

                <div className="admin-list">
                  {(data.super_admins || []).length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-icon">👑</div>
                      <p>No super admins found</p>
                    </div>
                  ) : (
                    (data.super_admins || []).map(e => (
                      <div key={e} className="admin-item">
                        <div className="admin-info">
                          <div className="admin-avatar">
                            {e.charAt(0).toUpperCase()}
                          </div>
                          <div className="admin-details">
                            <div className="admin-email">{e}</div>
                            <div className="admin-role">Super Administrator</div>
                          </div>
                        </div>
                        <button 
                          className="remove-btn"
                          onClick={() => remove(e)}
                          disabled={removing === e}
                        >
                          {removing === e ? (
                            <div className="loading-spinner-sm"></div>
                          ) : (
                            '🗑️'
                          )}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>

            <section className="admin-section">
              <div className="section-card">
                <div className="card-header">
                  <div className="card-icon admin">👤</div>
                  <div>
                    <h3 className="card-title">Admins</h3>
                    <p className="card-subtitle">Event management access</p>
                  </div>
                  <div className="count-badge admin">
                    {data.admins?.length || 0}
                  </div>
                </div>

                <div className="admin-list">
                  {(data.admins || []).length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-icon">👤</div>
                      <p>No admins found</p>
                    </div>
                  ) : (
                    (data.admins || []).map(e => (
                      <div key={e} className="admin-item">
                        <div className="admin-info">
                          <div className="admin-avatar">
                            {e.charAt(0).toUpperCase()}
                          </div>
                          <div className="admin-details">
                            <div className="admin-email">{e}</div>
                            <div className="admin-role">Administrator</div>
                          </div>
                        </div>
                        <button 
                          className="remove-btn"
                          onClick={() => remove(e)}
                          disabled={removing === e}
                        >
                          {removing === e ? (
                            <div className="loading-spinner-sm"></div>
                          ) : (
                            '🗑️'
                          )}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
        
        * {
          box-sizing: border-box;
        }
        
        .admins-manager {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          padding: 0;
          margin: 0;
          background: #fafbfc;
          min-height: 100vh;
          position: relative;
        }

        .admins-manager::before {
          content: '';
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: 
            radial-gradient(circle at 25% 25%, rgba(99, 102, 241, 0.05) 0%, transparent 50%),
            radial-gradient(circle at 75% 75%, rgba(236, 72, 153, 0.05) 0%, transparent 50%);
          pointer-events: none;
          z-index: 0;
        }

        .header-section {
          background: rgba(255, 255, 255, 0.8);
          backdrop-filter: blur(20px);
          border-bottom: 1px solid rgba(0, 0, 0, 0.06);
          padding: 24px 32px;
          position: sticky;
          top: 0;
          z-index: 100;
        }

        .header-content {
          max-width: 1200px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .header-title {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .header-icon {
          width: 40px;
          height: 40px;
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 18px;
        }

        h1 {
          font-size: 28px;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
          letter-spacing: -0.02em;
        }

        .header-subtitle {
          color: #64748b;
          font-size: 14px;
          margin-top: 2px;
        }

        .stats-badge {
          background: #f1f5f9;
          color: #475569;
          padding: 8px 16px;
          border-radius: 20px;
          font-size: 14px;
          font-weight: 500;
        }

        .main-content {
          max-width: 1200px;
          margin: 0 auto;
          padding: 32px;
          position: relative;
          z-index: 1;
        }

        .alert {
          padding: 16px 20px;
          border-radius: 12px;
          margin-bottom: 24px;
          animation: slideIn 0.3s ease-out;
        }

        .alert.success {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
        }

        .alert.error {
          background: #fef2f2;
          border: 1px solid #fecaca;
        }

        .alert-content {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .alert-icon {
          font-size: 16px;
        }

        .alert-close {
          background: none;
          border: none;
          color: inherit;
          cursor: pointer;
          font-size: 18px;
          margin-left: auto;
          padding: 4px;
          border-radius: 4px;
          transition: all 0.2s ease;
        }

        .alert-close:hover {
          background: rgba(0, 0, 0, 0.1);
        }

        .add-admin-section {
          background: white;
          border: 1px solid rgba(0, 0, 0, 0.06);
          border-radius: 16px;
          padding: 24px;
          margin-bottom: 24px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
        }

        .section-header {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
        }

        .section-icon {
          width: 32px;
          height: 32px;
          background: #f1f5f9;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #6366f1;
          font-size: 16px;
        }

        .section-title {
          font-size: 18px;
          font-weight: 600;
          color: #0f172a;
          margin: 0;
        }

        .section-subtitle {
          color: #64748b;
          font-size: 14px;
          margin-top: 2px;
        }

        .add-admin-form {
          display: grid;
          grid-template-columns: 1fr auto auto;
          gap: 16px;
          align-items: end;
        }

        .form-group {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .form-label {
          font-size: 14px;
          font-weight: 500;
          color: #374151;
        }

        .form-input,
        .form-select {
          padding: 12px 16px;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          font-size: 14px;
          transition: all 0.2s ease;
          background: white;
        }

        .form-input:focus,
        .form-select:focus {
          outline: none;
          border-color: #6366f1;
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
        }

        .add-btn {
          background: #6366f1;
          color: white;
          border: none;
          padding: 12px 24px;
          border-radius: 8px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          gap: 8px;
          white-space: nowrap;
        }

        .add-btn:hover:not(:disabled) {
          background: #5856eb;
          transform: translateY(-1px);
        }

        .add-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none;
        }

        .loading-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 48px;
          text-align: center;
          background: white;
          border: 1px solid rgba(0, 0, 0, 0.06);
          border-radius: 12px;
        }

        .loading-container p {
          color: #64748b;
          margin-top: 16px;
          font-size: 14px;
        }

        .admins-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
          gap: 24px;
        }

        .section-card {
          background: white;
          border: 1px solid rgba(0, 0, 0, 0.06);
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
        }

        .card-header {
          padding: 20px 24px;
          border-bottom: 1px solid #f1f5f9;
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .card-icon {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
        }

        .card-icon.super {
          background: linear-gradient(135deg, #f59e0b, #d97706);
        }

        .card-icon.admin {
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
        }

        .card-title {
          font-size: 18px;
          font-weight: 600;
          color: #0f172a;
          margin: 0;
        }

        .card-subtitle {
          color: #64748b;
          font-size: 14px;
          margin: 2px 0 0 0;
        }

        .count-badge {
          margin-left: auto;
          padding: 4px 12px;
          border-radius: 12px;
          font-size: 12px;
          font-weight: 600;
        }

        .count-badge.super {
          background: #fef3c7;
          color: #92400e;
        }

        .count-badge.admin {
          background: #e0e7ff;
          color: #3730a3;
        }

        .admin-list {
          padding: 0 24px 24px;
        }

        .empty-state {
          text-align: center;
          padding: 32px 16px;
          color: #64748b;
        }

        .empty-icon {
          font-size: 32px;
          margin-bottom: 8px;
          opacity: 0.5;
        }

        .admin-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 0;
          border-bottom: 1px solid #f1f5f9;
        }

        .admin-item:last-child {
          border-bottom: none;
        }

        .admin-info {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .admin-avatar {
          width: 40px;
          height: 40px;
          background: #f1f5f9;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          color: #6366f1;
        }

        .admin-email {
          font-size: 14px;
          font-weight: 500;
          color: #0f172a;
        }

        .admin-role {
          font-size: 12px;
          color: #64748b;
        }

        .remove-btn {
          background: #fef2f2;
          color: #dc2626;
          border: 1px solid #fecaca;
          padding: 8px;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
        }

        .remove-btn:hover:not(:disabled) {
          background: #fee2e2;
          transform: translateY(-1px);
        }

        .remove-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .loading-spinner {
          width: 20px;
          height: 20px;
          border: 2px solid #e2e8f0;
          border-top-color: #6366f1;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .loading-spinner-sm {
          width: 16px;
          height: 16px;
          border: 2px solid #fecaca;
          border-top-color: #dc2626;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (max-width: 768px) {
          .header-section {
            padding: 16px 20px;
          }

          .main-content {
            padding: 20px 16px;
          }

          .header-content {
            flex-direction: column;
            gap: 12px;
            text-align: center;
          }

          h1 {
            font-size: 24px;
          }

          .add-admin-form {
            grid-template-columns: 1fr;
            gap: 16px;
          }

          .admins-grid {
            grid-template-columns: 1fr;
          }

          .admin-item {
            padding: 12px 0;
          }

          .admin-avatar {
            width: 36px;
            height: 36px;
          }
        }
      `}</style>
    </div>
  )
}