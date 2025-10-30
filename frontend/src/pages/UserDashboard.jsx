import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'

export default function UserDashboard() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [expandedCard, setExpandedCard] = useState(null)
  const [qrState, setQrState] = useState({})
  const [qrBusy, setQrBusy] = useState({})

  useEffect(() => {
    const token = localStorage.getItem('auth_token')
    if (!token) {
      setMessage('Please login to view your events.')
      setLoading(false)
      return
    }
    
    const fetchRegistrations = async () => {
      try {
        const { data } = await api.get('/api/registration/mine')
        setItems(Array.isArray(data) ? data : [])
      } catch (e) {
        setMessage('Failed to load your registrations')
      } finally {
        setLoading(false)
      }
    }

    fetchRegistrations()
  }, [])

  // Countdown effect for QR codes
  useEffect(() => {
    const timer = setInterval(() => {
      setQrState(prev => {
        const now = Date.now()
        const newState = { ...prev }
        
        Object.keys(newState).forEach(id => {
          if (newState[id].expiresAt <= now) {
            delete newState[id]
          } else {
            newState[id] = {
              ...newState[id],
              countdown: Math.ceil((newState[id].expiresAt - now) / 1000)
            }
          }
        })
        
        return newState
      })
    }, 1000)
    
    return () => clearInterval(timer)
  }, [])

  const toggleExpand = (id) => {
    setExpandedCard(expandedCard === id ? null : id)
  }

  const generateQr = async (registration) => {
    const { id } = registration
    if (qrBusy[id]) return
    
    setQrBusy(prev => ({ ...prev, [id]: true }))
    
    try {
      const response = await api.post(`/api/registration/${id}/generate-qr`)
      const { dataUrl, expiresAt, remaining, limit } = response.data
      
      setQrState(prev => ({
        ...prev,
        [id]: {
          url: dataUrl,
          expiresAt: new Date(expiresAt).getTime(),
          remaining,
          limit,
          countdown: Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)
        }
      }))
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Failed to generate QR code'
      setMessage(errorMessage)
    } finally {
      setQrBusy(prev => ({ ...prev, [id]: false }))
    }
  }

  if (loading) {
    return (
      <div className="dashboard-container">
        <div className="loading-state">
          <div className="spinner"></div>
          <span>Loading your events...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <div className="header-content">
          <h1>My Events</h1>
          <p className="header-subtitle">Manage your event registrations and check-ins</p>
        </div>
        <Link to="/register" className="btn btn-primary">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Browse Events
        </Link>
      </div>

      {message && (
        <div className="alert alert-error">
          <div className="alert-content">
            <span>{message}</span>
            <button className="alert-close" onClick={() => setMessage('')}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M13 1L1 13M1 1L13 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </button>
          </div>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon total">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M8 2V5M16 2V5M3.5 9.09H20.5M21 8.5V17C21 20 19.5 22 16 22H8C4.5 22 3 20 3 17V8.5C3 5.5 4.5 3.5 8 3.5H16C19.5 3.5 21 5.5 21 8.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div className="stat-content">
            <div className="stat-number">{items.length}</div>
            <div className="stat-label">Total Events</div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="stat-icon attended">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M9 12L11 14L15 10M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div className="stat-content">
            <div className="stat-number">{items.filter(r => r.checkedIn).length}</div>
            <div className="stat-label">Attended</div>
          </div>
        </div>
        
        <div className="stat-card">
          <div className="stat-icon upcoming">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M12 8V12L15 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
            </svg>
          </div>
          <div className="stat-content">
            <div className="stat-number">{items.filter(r => !r.checkedIn).length}</div>
            <div className="stat-label">Upcoming</div>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
              <path d="M8 2V5M16 2V5M3.5 9.09H20.5M21 8.5V17C21 20 19.5 22 16 22H8C4.5 22 3 20 3 17V8.5C3 5.5 4.5 3.5 8 3.5H16C19.5 3.5 21 5.5 21 8.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h3>No events registered yet</h3>
          <p>Register for events to see them listed here and manage your check-ins.</p>
          <Link to="/register" className="btn btn-primary">
            Browse Available Events
          </Link>
        </div>
      ) : (
        <div className="events-grid">
          {items.map((registration) => {
            const eventDate = new Date(registration.eventDate)
            const isExpanded = expandedCard === registration.id
            const qrInfo = qrState[registration.id]
            const isVerified = String(registration.paymentVerificationStatus) === 'verified'
            
            return (
              <div key={registration.id} className={`event-card ${isExpanded ? 'expanded' : ''}`}>
                <div className="event-card-header" onClick={() => toggleExpand(registration.id)}>
                  <div className="event-info">
                    <h3 className="event-title">{registration.eventName}</h3>
                    <div className="event-meta">
                      <div className="event-date">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                          <path d="M12 8V12L15 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                        </svg>
                        {eventDate.toLocaleDateString()}
                      </div>
                      <div className="event-venue">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                          <path d="M21 10C21 17 12 23 12 23S3 17 3 10C3 5.02944 7.02944 1 12 1C16.9706 1 21 5.02944 21 10Z" stroke="currentColor" strokeWidth="1.5"/>
                          <circle cx="12" cy="10" r="3" stroke="currentColor" strokeWidth="1.5"/>
                        </svg>
                        {registration.eventVenue}
                      </div>
                    </div>
                  </div>
                  
                  <div className="event-badges">
                    <span className={`status-badge ${registration.checkedIn ? 'checked-in' : 'pending'}`}>
                      {registration.checkedIn ? (
                        <>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                            <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                          Attended
                        </>
                      ) : (
                        <>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                          </svg>
                          Registered
                        </>
                      )}
                    </span>
                    
                    <span className={`verification-badge ${registration.paymentVerificationStatus || 'pending'}`}>
                      {(() => {
                        const status = registration.paymentVerificationStatus || 'pending'
                        switch (status) {
                          case 'verified':
                            return (
                              <>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                  <path d="M9 12L11 14L15 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                                Verified
                              </>
                            )
                          case 'rejected':
                            return (
                              <>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                  <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                                Rejected
                              </>
                            )
                          default:
                            return (
                              <>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                                  <path d="M12 6V12L16 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                                Pending
                              </>
                            )
                        }
                      })()}
                    </span>
                    
                    <button className="expand-btn">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className={isExpanded ? 'rotated' : ''}>
                        <path d="M6 9L12 15L18 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </button>
                  </div>
                </div>
                
                {isExpanded && (
                  <div className="event-card-details">
                    <div className="details-grid">
                      <div className="details-section">
                        <h4>Event Information</h4>
                        <div className="detail-items">
                          <div className="detail-item">
                            <span className="detail-label">Date & Time</span>
                            <span className="detail-value">{eventDate.toLocaleString()}</span>
                          </div>
                          <div className="detail-item">
                            <span className="detail-label">Venue</span>
                            <span className="detail-value">{registration.eventVenue}</span>
                          </div>
                          {registration.eventSpeaker && (
                            <div className="detail-item">
                              <span className="detail-label">Speaker</span>
                              <span className="detail-value">{registration.eventSpeaker}</span>
                            </div>
                          )}
                          {registration.eventFood && (
                            <div className="detail-item">
                              <span className="detail-label">Food</span>
                              <span className="detail-value">{registration.eventFood}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      
                      <div className="details-section">
                        <h4>Registration Details</h4>
                        <div className="detail-items">
                          <div className="detail-item">
                            <span className="detail-label">Registration ID</span>
                            <span className="detail-value mono">{registration.id}</span>
                          </div>
                          <div className="detail-item">
                            <span className="detail-label">Payment ID</span>
                            <span className="detail-value">{(() => {
                              try {
                                const answers = registration.answers ? (typeof registration.answers === 'string' ? JSON.parse(registration.answers) : registration.answers) : {}
                                return answers['Payment ID'] || answers['paymentId'] || '—'
                              } catch { return '—' }
                            })()}</span>
                          </div>
                          <div className="detail-item">
                            <span className="detail-label">Payment Status</span>
                            <span className="detail-value">
                              {(() => {
                                const status = registration.paymentVerificationStatus || 'pending'
                                switch (status) {
                                  case 'verified': return 'Payment verified and approved'
                                  case 'rejected': return 'Payment verification rejected'
                                  default: return 'Awaiting payment verification'
                                }
                              })()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* WhatsApp Group Link */}
                    {isVerified && registration.whatsappEnabled && registration.whatsappGroup && (
                      <div className="whatsapp-section">
                        <h4>WhatsApp Group</h4>
                        <p>Join the event WhatsApp group to stay updated and connect with other participants.</p>
                        <a 
                          href={registration.whatsappGroup}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="whatsapp-link"
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                            <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                          Join WhatsApp Group
                        </a>
                      </div>
                    )}
                    
                    {/* QR Code Section */}
                    <div className="qr-section">
                      <h4>Check-in QR Code</h4>
                      
                      {isVerified ? (
                        <>
                          <p className="qr-info">Generate a temporary QR code for event check-in. Valid for 10 seconds with limited attempts.</p>
                          
                          {qrInfo?.url ? (
                            <div className="qr-container">
                              <div className="qr-code">
                                <img src={qrInfo.url} alt="Check-in QR Code" />
                              </div>
                              <div className="qr-meta">
                                <div className="qr-timer">
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                                    <path d="M12 6V12L16 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                  </svg>
                                  Expires in {qrInfo.countdown}s
                                </div>
                                <div className="qr-attempts">
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                                    <path d="M9 12L11 14L15 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                  </svg>
                                  {qrInfo.remaining} / {qrInfo.limit} attempts
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="qr-generate">
                              <p>Generate a QR code when you're ready to check in at the event.</p>
                              <button 
                                className="btn btn-primary"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  generateQr(registration)
                                }}
                                disabled={qrBusy[registration.id]}
                              >
                                {qrBusy[registration.id] ? (
                                  <>
                                    <div className="spinner-small"></div>
                                    Generating...
                                  </>
                                ) : (
                                  <>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                      <rect x="3" y="3" width="5" height="5" stroke="currentColor" strokeWidth="2"/>
                                      <rect x="16" y="3" width="5" height="5" stroke="currentColor" strokeWidth="2"/>
                                      <rect x="3" y="16" width="5" height="5" stroke="currentColor" strokeWidth="2"/>
                                      <path d="M21 16H16V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                      <path d="M21 21L16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    </svg>
                                    Generate QR Code
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="qr-unavailable">
                          <div className="unavailable-icon">
                            <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                              <path d="M15 9L9 15M9 9L15 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          </div>
                          <p>QR code will be available after your payment is verified by the admin.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <style jsx>{`
        .dashboard-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 20px;
        }

        .dashboard-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 32px;
          gap: 24px;
        }

        .header-content h1 {
          font-size: 2.25rem;
          font-weight: 800;
          color: var(--text);
          margin: 0 0 8px 0;
          background: linear-gradient(135deg, var(--primary), var(--primary-600));
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .header-subtitle {
          color: var(--muted);
          font-size: 1rem;
          margin: 0;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 24px;
          margin-bottom: 32px;
        }

        .stat-card {
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 24px;
          display: flex;
          align-items: center;
          gap: 16px;
          transition: var(--transition);
        }

        .stat-card:hover {
          transform: translateY(-2px);
          box-shadow: var(--shadow);
        }

        .stat-icon {
          width: 48px;
          height: 48px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
        }

        .stat-icon.total {
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
        }

        .stat-icon.attended {
          background: linear-gradient(135deg, #10b981, #059669);
        }

        .stat-icon.upcoming {
          background: linear-gradient(135deg, #f59e0b, #d97706);
        }

        .stat-content {
          flex: 1;
        }

        .stat-number {
          font-size: 2rem;
          font-weight: 800;
          color: var(--text);
          line-height: 1;
        }

        .stat-label {
          color: var(--muted);
          font-size: 0.875rem;
          font-weight: 500;
          margin-top: 4px;
        }

        .empty-state {
          text-align: center;
          padding: 80px 20px;
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 20px;
        }

        .empty-icon {
          width: 80px;
          height: 80px;
          margin: 0 auto 24px;
          background: var(--bg-secondary);
          border-radius: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--muted);
        }

        .empty-state h3 {
          font-size: 1.5rem;
          font-weight: 600;
          color: var(--text);
          margin: 0 0 8px 0;
        }

        .empty-state p {
          color: var(--muted);
          margin: 0 0 24px 0;
          line-height: 1.6;
        }

        .events-grid {
          display: grid;
          gap: 24px;
        }

        .event-card {
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 16px;
          overflow: hidden;
          transition: var(--transition);
        }

        .event-card:hover {
          box-shadow: var(--shadow-md);
          border-color: rgba(99, 102, 241, 0.3);
        }

        .event-card.expanded {
          box-shadow: var(--shadow-lg);
        }

        .event-card-header {
          padding: 24px;
          cursor: pointer;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
        }

        .event-info {
          flex: 1;
        }

        .event-title {
          font-size: 1.375rem;
          font-weight: 700;
          color: var(--text);
          margin: 0 0 12px 0;
          line-height: 1.3;
        }

        .event-meta {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .event-date, .event-venue {
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--muted);
          font-size: 0.875rem;
        }

        .event-badges {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .status-badge, .verification-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 20px;
          font-size: 0.75rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .status-badge.checked-in {
          background: rgba(16, 185, 129, 0.15);
          color: #059669;
          border: 1px solid rgba(16, 185, 129, 0.3);
        }

        .status-badge.pending {
          background: rgba(245, 158, 11, 0.15);
          color: #d97706;
          border: 1px solid rgba(245, 158, 11, 0.3);
        }

        .verification-badge.verified {
          background: rgba(16, 185, 129, 0.15);
          color: #059669;
          border: 1px solid rgba(16, 185, 129, 0.3);
        }

        .verification-badge.pending {
          background: rgba(245, 158, 11, 0.15);
          color: #d97706;
          border: 1px solid rgba(245, 158, 11, 0.3);
        }

        .verification-badge.rejected {
          background: rgba(239, 68, 68, 0.15);
          color: #dc2626;
          border: 1px solid rgba(239, 68, 68, 0.3);
        }

        .expand-btn {
          padding: 8px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid var(--border);
          border-radius: 8px;
          cursor: pointer;
          transition: var(--transition);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .expand-btn:hover {
          background: rgba(255, 255, 255, 0.1);
          border-color: var(--primary);
        }

        .expand-btn svg.rotated {
          transform: rotate(180deg);
        }

        .event-card-details {
          padding: 24px;
          border-top: 1px solid var(--border-light);
          background: rgba(255, 255, 255, 0.02);
        }

        .details-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 32px;
          margin-bottom: 32px;
        }

        .details-section h4 {
          font-size: 1.125rem;
          font-weight: 600;
          color: var(--text);
          margin: 0 0 16px 0;
        }

        .detail-items {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .detail-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .detail-label {
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .detail-value {
          color: var(--text);
          font-weight: 500;
        }

        .detail-value.mono {
          font-family: 'Courier New', monospace;
          background: rgba(255, 255, 255, 0.05);
          padding: 4px 8px;
          border-radius: 6px;
          font-size: 0.875rem;
          display: inline-block;
        }

        .whatsapp-section {
          margin-bottom: 32px;
          padding: 24px;
          background: rgba(37, 211, 102, 0.05);
          border: 1px solid rgba(37, 211, 102, 0.2);
          border-radius: 12px;
        }

        .whatsapp-section h4 {
          font-size: 1.125rem;
          font-weight: 600;
          color: var(--text);
          margin: 0 0 8px 0;
        }

        .whatsapp-section p {
          color: var(--muted);
          margin: 0 0 16px 0;
          line-height: 1.6;
        }

        .whatsapp-link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 12px 20px;
          background: #25D366;
          color: white;
          text-decoration: none;
          border-radius: 10px;
          font-weight: 600;
          transition: var(--transition);
        }

        .whatsapp-link:hover {
          background: #128C7E;
          transform: translateY(-1px);
        }

        .qr-section {
          padding: 24px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid var(--border);
          border-radius: 12px;
        }

        .qr-section h4 {
          font-size: 1.125rem;
          font-weight: 600;
          color: var(--text);
          margin: 0 0 8px 0;
        }

        .qr-info {
          color: var(--muted);
          margin: 0 0 20px 0;
          line-height: 1.6;
          font-size: 0.875rem;
        }

        .qr-container {
          text-align: center;
        }

        .qr-code {
          display: inline-block;
          padding: 16px;
          background: white;
          border-radius: 12px;
          margin-bottom: 16px;
        }

        .qr-code img {
          width: 200px;
          height: 200px;
          display: block;
        }

        .qr-meta {
          display: flex;
          justify-content: center;
          gap: 24px;
          font-size: 0.875rem;
        }

        .qr-timer, .qr-attempts {
          display: flex;
          align-items: center;
          gap: 6px;
          color: var(--muted);
        }

        .qr-generate {
          text-align: center;
          padding: 32px 20px;
        }

        .qr-generate p {
          color: var(--muted);
          margin: 0 0 20px 0;
          line-height: 1.6;
        }

        .qr-unavailable {
          text-align: center;
          padding: 32px 20px;
        }

        .unavailable-icon {
          width: 64px;
          height: 64px;
          margin: 0 auto 16px;
          background: rgba(239, 68, 68, 0.1);
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--error);
        }

        .qr-unavailable p {
          color: var(--muted);
          margin: 0;
          line-height: 1.6;
        }

        .loading-state {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 80px 20px;
          color: var(--muted);
          font-weight: 500;
        }

        .spinner {
          width: 32px;
          height: 32px;
          border: 3px solid var(--border);
          border-left: 3px solid var(--primary);
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .spinner-small {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-left: 2px solid currentColor;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .alert {
          background: rgba(239, 68, 68, 0.12);
          color: #991b1b;
          border: 1px solid rgba(239, 68, 68, 0.28);
          padding: 16px;
          border-radius: 12px;
          margin-bottom: 24px;
        }

        .alert-content {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .alert-close {
          background: none;
          border: none;
          color: inherit;
          cursor: pointer;
          padding: 4px;
          border-radius: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background-color 0.2s;
        }

        .alert-close:hover {
          background: rgba(0, 0, 0, 0.1);
        }

        @media (max-width: 768px) {
          .dashboard-container {
            padding: 0 16px;
          }

          .dashboard-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 16px;
          }

          .stats-grid {
            grid-template-columns: 1fr;
          }

          .event-card-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 16px;
          }

          .event-badges {
            width: 100%;
            justify-content: space-between;
          }

          .details-grid {
            grid-template-columns: 1fr;
            gap: 24px;
          }

          .qr-meta {
            flex-direction: column;
            gap: 12px;
          }
        }

        @media (max-width: 480px) {
          .event-badges {
            flex-direction: column;
            align-items: flex-start;
            gap: 8px;
          }

          .qr-code img {
            width: 150px;
            height: 150px;
          }
        }
      `}</style>
    </div>
  )
}