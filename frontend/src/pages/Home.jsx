import { Link } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'

export default function Home() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const isAuthed = !!localStorage.getItem('auth_token')
  const isAdmin = (() => { try { return JSON.parse(localStorage.getItem('auth_user')||'null')?.role === 'admin' } catch { return false } })()
  const [overview, setOverview] = useState({ totalEvents: 0, totalRegistrations: 0, totalCheckedIn: 0 })
  const [ovLoading, setOvLoading] = useState(false)
  const [events, setEvents] = useState([])
  const [eventsLoading, setEventsLoading] = useState(true)

  useEffect(() => {
    let mounted = true;
    
    const fetchData = async () => {
      setEventsLoading(true);
      if (isAuthed) {
        setLoading(true);
        setOvLoading(true);
      }
      
      try {
        const promises = [api.get('/api/events')];
        
        if (isAuthed && !isAdmin) {
          promises.push(api.get('/api/registration/mine'));
        }
        
        if (isAuthed && isAdmin) {
          promises.push(api.get('/api/events/overview'));
        }
        
        const results = await Promise.all(promises);
        
        if (!mounted) return;
        
        setEvents(Array.isArray(results[0].data) ? results[0].data : []);
        
        if (isAuthed && !isAdmin && results[1]) {
          setItems(Array.isArray(results[1].data) ? results[1].data : []);
        }
        
        if (isAuthed && isAdmin && results[1]) {
          setOverview(results[1].data || { totalEvents: 0, totalRegistrations: 0, totalCheckedIn: 0 });
        }
      } catch (error) {
        if (!mounted) return;
        setEvents([]);
        setItems([]);
        setOverview({ totalEvents: 0, totalRegistrations: 0, totalCheckedIn: 0 });
      } finally {
        if (mounted) {
          setEventsLoading(false);
          setLoading(false);
          setOvLoading(false);
        }
      }
    };

    const timeoutId = setTimeout(fetchData, 100);

    return () => {
      mounted = false;
      clearTimeout(timeoutId);
    };
  }, [isAuthed, isAdmin])

  const topItems = useMemo(() => items.slice(0, 3), [items])

  return (
    <div className="home-container">
      {/* Hero Section */}
      <section className="hero">
        <div className="hero-content">
          <div className="hero-text">
            <h1 className="hero-title">Welcome to Event Hub</h1>
            <p className="hero-subtitle">
              Plan, register, and manage campus events with ease. Discover amazing events and connect with your community.
            </p>
            <div className="hero-actions">
              {!isAuthed && (
                <Link to="/login" className="btn btn-secondary">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M15 3H19C19.5304 3 20.0391 3.21071 20.4142 3.58579C20.7893 3.96086 21 4.46957 21 5V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H15M10 17L15 12M15 12L10 7M15 12H3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  Login
                </Link>
              )}
              <Link to="/register" className="btn btn-primary">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M12 6V18M6 12H18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                Browse Events
              </Link>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-card">
              <div className="card-header">
                <div className="card-icon">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path d="M8 2V5M16 2V5M3.5 9.09H20.5M21 8.5V17C21 20 19.5 22 16 22H8C4.5 22 3 20 3 17V8.5C3 5.5 4.5 3.5 8 3.5H16C19.5 3.5 21 5.5 21 8.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <h3>Campus Events</h3>
              </div>
              <div className="card-stats">
                <div className="stat">
                  <span className="stat-number">{events.length}</span>
                  <span className="stat-label">Active Events</span>
                </div>
                <div className="stat">
                  <span className="stat-number">{items.length}</span>
                  <span className="stat-label">My Registrations</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Admin Overview */}
      {isAuthed && isAdmin && (
        <section className="section">
          <div className="section-header">
            <h2>Admin Overview</h2>
          </div>
          {ovLoading ? (
            <div className="loading-state">
              <div className="spinner"></div>
              <span>Loading overview...</span>
            </div>
          ) : (
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon events">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path d="M8 2V5M16 2V5M3.5 9.09H20.5M21 8.5V17C21 20 19.5 22 16 22H8C4.5 22 3 20 3 17V8.5C3 5.5 4.5 3.5 8 3.5H16C19.5 3.5 21 5.5 21 8.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <div className="stat-content">
                  <div className="stat-number">{overview.totalEvents}</div>
                  <div className="stat-label">Total Events</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon registrations">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path d="M17 21V19C17 16.7909 15.2091 15 13 15H5C2.79086 15 1 16.7909 1 19V21M9 11C11.2091 11 13 9.20914 13 7C13 4.79086 11.2091 3 9 3C6.79086 3 5 4.79086 5 7C5 9.20914 6.79086 11 9 11ZM23 21V19C22.9993 17.1137 21.9284 15.4226 20.2 14.8C21.9284 14.1774 22.9993 12.4863 23 10.6V9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <div className="stat-content">
                  <div className="stat-number">{overview.totalRegistrations}</div>
                  <div className="stat-label">Registrations</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon checkins">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path d="M9 12L11 14L15 10M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <div className="stat-content">
                  <div className="stat-number">{overview.totalCheckedIn}</div>
                  <div className="stat-label">Checked In</div>
                </div>
              </div>
            </div>
          )}
        </section>
      )}



      {/* Upcoming Events */}
      <section className="section">
        <div className="section-header">
          <h2>Upcoming Events</h2>
          <Link to="/register" className="view-all-btn">
            View All
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M7 17L17 7M17 7H7M17 7V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </Link>
        </div>
        {eventsLoading ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <span>Loading events...</span>
          </div>
        ) : events.length > 0 ? (
          <div className="events-grid">
            {events.slice(0, 3).map((event) => (
              <div key={event.id} className="event-card">
                {event.poster && (
                  <div className="event-poster">
                    <img src={event.poster} alt={event.title} />
                  </div>
                )}
                <div className="event-content">
                  <div className="event-header">
                    <h3>{event.title}</h3>
                  </div>
                  <p className="event-description">{event.description}</p>
                  <div className="event-meta">
                    <div className="event-date">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path d="M8 2V5M16 2V5M3.5 9.09H20.5M21 8.5V17C21 20 19.5 22 16 22H8C4.5 22 3 20 3 17V8.5C3 5.5 4.5 3.5 8 3.5H16C19.5 3.5 21 8.5 21 8.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                      {event.date ? new Date(event.date).toLocaleDateString() : 'TBD'}
                    </div>
                    <div className="event-location">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path d="M21 10C21 17 12 23 12 23S3 17 3 10C3 5.02944 7.02944 1 12 1C16.9706 1 21 5.02944 21 10Z" stroke="currentColor" strokeWidth="1.5"/>
                        <circle cx="12" cy="10" r="3" stroke="currentColor" strokeWidth="1.5"/>
                      </svg>
                      {event.location || 'Location TBD'}
                    </div>
                  </div>
                  <Link to={`/events/${event.id}`} className="event-link">
                    View Details
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M7 17L17 7M17 7H7M17 7V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                <path d="M8 2V5M16 2V5M3.5 9.09H20.5M21 8.5V17C21 20 19.5 22 16 22H8C4.5 22 3 20 3 17V8.5C3 5.5 4.5 3.5 8 3.5H16C19.5 3.5 21 8.5 21 8.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h3>No events available</h3>
            <p>Check back later for upcoming events</p>
          </div>
        )}
      </section>

      {/* Features Section */}
      <section className="features">
        <div className="section-header centered">
          <h2>Why Choose Event Hub?</h2>
          <p>Everything you need to manage campus events seamlessly</p>
        </div>
        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                <path d="M12 2L15.09 8.26L22 9L17 14L18.18 21L12 17.77L5.82 21L7 14L2 9L8.91 8.26L12 2Z" fill="currentColor"/>
              </svg>
            </div>
            <h3>Easy Registration</h3>
            <p>Quick and simple event registration process with instant confirmation and QR code generation.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                <path d="M3 7V17C3 18.1046 3.89543 19 5 19H19C20.1046 19 21 18.1046 21 17V7M3 7L12 13L21 7M3 7L5 5H19L21 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h3>Smart Notifications</h3>
            <p>Get timely email updates about event details, reminders, and important announcements.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" stroke="currentColor" strokeWidth="2"/>
                <path d="M7 8h10M7 12h4M7 16h6" stroke="currentColor" strokeWidth="2"/>
              </svg>
            </div>
            <h3>QR Check-in</h3>
            <p>Contactless event check-in using QR codes for a smooth and efficient attendance tracking.</p>
          </div>
        </div>
      </section>

      <style jsx>{`
        .home-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 20px;
        }

        .hero {
          padding: 80px 0;
          margin-bottom: 60px;
        }

        .hero-content {
          display: grid;
          grid-template-columns: 1fr 400px;
          gap: 60px;
          align-items: center;
        }

        .hero-title {
          font-size: 3.5rem;
          font-weight: 800;
          line-height: 1.1;
          margin: 0 0 24px 0;
          background: linear-gradient(135deg, var(--primary) 0%, #8b5cf6 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .hero-subtitle {
          font-size: 1.25rem;
          line-height: 1.6;
          color: var(--muted);
          margin: 0 0 32px 0;
        }

        .hero-actions {
          display: flex;
          gap: 16px;
        }

        .hero-visual {
          display: flex;
          justify-content: center;
        }

        .hero-card {
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 20px;
          padding: 32px;
          box-shadow: var(--shadow-lg);
          width: 100%;
          max-width: 350px;
        }

        .card-header {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 24px;
        }

        .card-icon {
          width: 48px;
          height: 48px;
          background: linear-gradient(135deg, var(--primary), #8b5cf6);
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
        }

        .card-header h3 {
          font-size: 1.25rem;
          font-weight: 600;
          color: var(--text);
          margin: 0;
        }

        .card-stats {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
        }

        .stat {
          text-align: center;
        }

        .stat-number {
          display: block;
          font-size: 2rem;
          font-weight: 800;
          color: var(--primary);
          line-height: 1;
        }

        .stat-label {
          display: block;
          font-size: 0.875rem;
          color: var(--muted);
          margin-top: 4px;
        }

        .section {
          margin-bottom: 60px;
        }

        .section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 32px;
        }

        .section-header.centered {
          flex-direction: column;
          text-align: center;
          gap: 12px;
        }

        .section-header h2 {
          font-size: 2rem;
          font-weight: 700;
          color: var(--text);
          margin: 0;
        }

        .section-header p {
          color: var(--muted);
          font-size: 1.125rem;
          margin: 0;
        }

        .view-all-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: var(--primary);
          background: rgba(99, 102, 241, 0.1);
          border: 2px solid transparent;
          padding: 8px 16px;
          border-radius: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: var(--transition);
          text-decoration: none;
        }

        .view-all-btn:hover {
          border-color: var(--primary);
          transform: translateY(-1px);
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 24px;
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

        .stat-icon.events {
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
        }

        .stat-icon.registrations {
          background: linear-gradient(135deg, #06b6d4, #0891b2);
        }

        .stat-icon.checkins {
          background: linear-gradient(135deg, #10b981, #059669);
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

        .events-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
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
          transform: translateY(-4px);
          box-shadow: var(--shadow-md);
          border-color: rgba(99, 102, 241, 0.3);
        }

        .event-poster {
          width: 100%;
          height: 200px;
          overflow: hidden;
        }

        .event-poster img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: var(--transition);
        }

        .event-card:hover .event-poster img {
          transform: scale(1.05);
        }

        .event-content {
          padding: 24px;
        }

        .event-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 16px;
          margin-bottom: 16px;
        }

        .event-header h3 {
          font-size: 1.25rem;
          font-weight: 600;
          color: var(--text);
          margin: 0;
          line-height: 1.3;
        }

        .event-description {
          color: var(--muted);
          line-height: 1.6;
          margin-bottom: 20px;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .event-meta {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-bottom: 20px;
        }

        .event-date, .event-location {
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--muted);
          font-size: 0.875rem;
        }

        .event-link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: var(--primary);
          font-weight: 600;
          text-decoration: none;
          font-size: 0.875rem;
          transition: var(--transition);
        }

        .event-link:hover {
          gap: 12px;
        }

        .empty-state {
          text-align: center;
          padding: 60px 20px;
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
          font-size: 1.25rem;
          font-weight: 600;
          color: var(--text);
          margin: 0 0 8px 0;
        }

        .empty-state p {
          color: var(--muted);
          margin: 0 0 24px 0;
        }

        .features {
          margin-bottom: 80px;
        }

        .features-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 32px;
          margin-top: 48px;
        }

        .feature-card {
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 20px;
          padding: 32px;
          text-align: center;
          transition: var(--transition-slow);
        }

        .feature-card:hover {
          transform: translateY(-8px);
          box-shadow: var(--shadow-lg);
          border-color: rgba(99, 102, 241, 0.3);
        }

        .feature-icon {
          width: 80px;
          height: 80px;
          margin: 0 auto 24px;
          background: linear-gradient(135deg, var(--primary), #8b5cf6);
          border-radius: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
        }

        .feature-card h3 {
          font-size: 1.375rem;
          font-weight: 700;
          color: var(--text);
          margin: 0 0 16px 0;
        }

        .feature-card p {
          color: var(--muted);
          line-height: 1.7;
          margin: 0;
        }

        @media (max-width: 1024px) {
          .hero-content {
            grid-template-columns: 1fr;
            gap: 48px;
          }

          .hero-title {
            font-size: 3rem;
          }
        }

        @media (max-width: 768px) {
          .home-container {
            padding: 0 16px;
          }

          .hero {
            padding: 60px 0;
          }

          .hero-title {
            font-size: 2.5rem;
            text-align: center;
          }

          .hero-subtitle {
            text-align: center;
          }

          .hero-actions {
            justify-content: center;
          }

          .section-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 16px;
          }

          .section-header.centered {
            align-items: center;
          }

          .section-header h2 {
            font-size: 1.75rem;
          }

          .stats-grid {
            grid-template-columns: 1fr;
          }

          .events-grid {
            grid-template-columns: 1fr;
          }

          .features-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 480px) {
          .hero-title {
            font-size: 2rem;
          }

          .hero-subtitle {
            font-size: 1.125rem;
          }

          .hero-actions {
            flex-direction: column;
            width: 100%;
          }

          .hero-card {
            padding: 24px;
          }

          .feature-card {
            padding: 24px;
          }

          .event-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 12px;
          }
        }
      `}</style>
    </div>
  )
}