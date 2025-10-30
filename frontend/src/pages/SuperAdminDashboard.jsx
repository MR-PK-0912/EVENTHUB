import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'

export default function SuperAdminDashboard() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [regsByEvent, setRegsByEvent] = useState({})
  const [openEventIds, setOpenEventIds] = useState(new Set())
  const [loadingEventId, setLoadingEventId] = useState(null)
  const [sendTo, setSendTo] = useState({})
  const [overview, setOverview] = useState({ totalEvents: 0, totalRegistrations: 0, totalCheckedIn: 0 })
  const [popup, setPopup] = useState({ open: false, text: '' })
  const [deletingId, setDeletingId] = useState(null)
  const [expandedAnswers, setExpandedAnswers] = useState(new Set())
  const [departmentFilters, setDepartmentFilters] = useState({})
  const [capForm, setCapForm] = useState({})
  const [perAdminStats, setPerAdminStats] = useState([])
  const [systemStats, setSystemStats] = useState({
    totalUsers: 0,
    totalAdmins: 0,
    eventsToday: 0,
    recentRegistrations: 0,
    totalUniqueUsers: 0
  })
  const [recentActivity, setRecentActivity] = useState([])
  const [topEvents, setTopEvents] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterBy, setFilterBy] = useState('all')
  const [sortBy, setSortBy] = useState('date')
  
  const user = (() => { 
    try { 
      return JSON.parse(localStorage.getItem('auth_user')||'null') 
    } catch { 
      return null 
    }
  })()
  const navigate = useNavigate()

  const DEPT_MAP = {
    '66': 'AIML',
    '24': 'AE',
    '01': 'Civil',
    '32': 'CSBS',
    '05': 'CSE',
    '62': 'Cys',
    '67': 'CSE-DS',
    '04': 'ECE',
    '02': 'EEE',
    '10': 'EIE',
    '69': 'IoT',
    '03': 'ME',
    '12': 'IT',
  }

  const getDeptFromEmail = (email) => {
    if (!email) return { code: '', name: 'Unknown' }
    const local = String(email).split('@')[0] || ''
    const m = local.match(/A(\\d{2})/i)
    const code = m ? m[1] : ''
    const name = code && DEPT_MAP[code] ? DEPT_MAP[code] : 'Unknown'
    return { code, name }
  }

  const load = async () => {
    setLoading(true)
    try {
      const [allEvents, perAdmin, systemData, recentAct, topEvs, allRegs] = await Promise.all([
        api.get('/api/events/all'),
        api.get('/api/events/overview/all'),
        api.get('/api/admin/system-stats').catch(() => ({ data: systemStats })),
        api.get('/api/admin/recent-activity').catch(() => ({ data: [] })),
        api.get('/api/admin/top-events').catch(() => ({ data: [] })),
        api.get('/api/registration/all').catch(() => ({ data: [] }))
      ])
      
      setEvents(allEvents.data || [])
      const rows = Array.isArray(perAdmin.data) ? perAdmin.data : []
      setPerAdminStats(rows)
      
      const totals = rows.reduce((acc, r) => {
        acc.totalEvents += Number(r.totalEvents || 0)
        acc.totalRegistrations += Number(r.totalRegistrations || 0)
        acc.totalCheckedIn += Number(r.totalCheckedIn || 0)
        return acc
      }, { totalEvents: 0, totalRegistrations: 0, totalCheckedIn: 0 })
      
      // Calculate unique users from all registrations
      const allRegistrations = allRegs.data || []
      const uniqueEmails = new Set(allRegistrations.map(r => r.email?.toLowerCase()).filter(Boolean))
      const enhancedSystemStats = {
        ...systemData.data,
        totalUniqueUsers: uniqueEmails.size,
        totalRegistrations: allRegistrations.length,
        totalAdmins: rows.length
      }
      
      setOverview(totals)
      setSystemStats(enhancedSystemStats)
      setRecentActivity(recentAct.data || [])
      setTopEvents(topEvs.data || [])
    } catch (e) {
      setMessage('Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }

  const saveCapacity = async (ev) => {
    try {
      const form = capForm[ev.id] || {
        enforced: Number(ev.regCapEnforced || 0) === 1,
        cap: Number(ev.regCap || 0)
      }
      await api.post(`/api/events/${ev.id}/reg-cap`, {
        enforced: form.enforced,
        cap: form.cap
      })
      setMessage('Capacity settings saved')
      setEvents(prev => prev.map(event => 
        event.id === ev.id ? { 
          ...event, 
          regCapEnforced: form.enforced ? 1 : 0,
          regCap: form.cap
        } : event
      ))
    } catch (e) {
      setMessage('Failed to save capacity settings')
    }
  }

  const toggleQr = async (ev) => {
    try {
      const nextEnabled = !(Number(ev.regQrEnabled) === 1)
      await api.post(`/api/events/${ev.id}/qr-toggle`, { enabled: nextEnabled })
      setEvents(prev => prev.map(event => 
        event.id === ev.id ? { ...event, regQrEnabled: nextEnabled ? 1 : 0 } : event
      ))
    } catch (e) {
      setMessage(e?.response?.data?.error || 'Failed to toggle QR')
    }
  }

  const toggleRegistration = async (ev) => {
    try {
      const nextClosed = Number(ev.regClosed || 0) === 1 ? false : true
      await api.post(`/api/events/${ev.id}/reg-toggle`, { closed: nextClosed })
      setMessage(nextClosed ? 'Registrations closed' : 'Registrations opened')
      setEvents(prev => prev.map(event => 
        event.id === ev.id ? { ...event, regClosed: nextClosed ? 1 : 0 } : event
      ))
    } catch (e) {
      setMessage('Failed to toggle registrations')
    }
  }

  const downloadQRCode = async (eventId, eventName) => {
    try {
      const registrationLink = getRegistrationLink(eventId)
      const { data } = await api.post('/api/registration/qr', {
        url: registrationLink
      })

      if (!data?.dataUrl) {
        throw new Error('Failed to generate QR code')
      }
      
      const link = document.createElement('a')
      link.href = data.dataUrl
      link.download = `${eventName.replace(/\\s+/g, '_')}_qr.png`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      setMessage('QR code downloaded successfully')
    } catch (e) {
      setMessage('Failed to download QR code')
    }
  }

  const getRegistrationLink = (eventId) => {
    return `https://events.vjstartup.com/register/${eventId}`
  }

  const copyRegistrationLink = async (eventId) => {
    const link = getRegistrationLink(eventId)
    try {
      await navigator.clipboard.writeText(link)
      setMessage('Registration link copied to clipboard')
    } catch (e) {
      const textArea = document.createElement('textarea')
      textArea.value = link
      document.body.appendChild(textArea)
      textArea.select()
      document.execCommand('copy')
      document.body.removeChild(textArea)
      setMessage('Registration link copied to clipboard')
    }
  }

  useEffect(() => { load() }, [])

  const remove = async (id) => {
    if (!confirm('Are you sure you want to delete this event?')) return
    try {
      setDeletingId(id)
      await api.delete(`/api/events/${id}`)
      setMessage('Event deleted successfully')
      setEvents(prev => prev.filter(event => event.id !== id))
      setRegsByEvent(prev => {
        const { [id]: removed, ...rest } = prev
        return rest
      })
    } catch (e) {
      setMessage('Delete failed')
    } finally { 
      setDeletingId(null) 
    }
  }

  const reloadRegs = async (eventId) => {
    try {
      setLoadingEventId(eventId)
      const { data } = await api.get(`/api/registration/event/${eventId}`)
      setRegsByEvent(prev => ({ ...prev, [eventId]: data }))
    } catch (e) {
      setMessage('Failed to load registrations')
    } finally {
      setLoadingEventId(null)
    }
  }

  const toggleRegs = async (eventId) => {
    const next = new Set(openEventIds)
    if (next.has(eventId)) {
      next.delete(eventId)
      setOpenEventIds(next)
      return
    }
    next.add(eventId)
    setOpenEventIds(next)
    await reloadRegs(eventId)
  }

  const sendAttendance = async (eventId) => {
    const raw = (sendTo[eventId] || '').split(',').map(s => s.trim()).filter(Boolean)
    if (raw.length === 0) {
      setMessage('Please enter at least one recipient')
      return
    }
    try {
      const res = await api.post(`/api/registration/event/${eventId}/send-attendance`, { recipients: raw })
      const cnt = res?.data?.count
      setPopup({ 
        open: true, 
        text: `Attendance sent to ${raw.length} recipient(s).${typeof cnt==='number' ? ` Checked-in rows: ${cnt}.` : ''}` 
      })
      setSendTo(prev => ({ ...prev, [eventId]: '' }))
    } catch (e) {
      setMessage('Failed to send attendance list')
    }
  }

  const clearMessage = () => setMessage('')

  const filteredAndSortedEvents = events
    .filter(event => {
      const matchesSearch = event.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           event.venue.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           (event.createdBy || '').toLowerCase().includes(searchTerm.toLowerCase())
      
      if (filterBy === 'all') return matchesSearch
      if (filterBy === 'open') return matchesSearch && !event.regClosed
      if (filterBy === 'closed') return matchesSearch && event.regClosed
      if (filterBy === 'qr-enabled') return matchesSearch && event.regQrEnabled
      if (filterBy === 'convergence') return matchesSearch && event.isConvergenceEvent
      return matchesSearch
    })
    .sort((a, b) => {
      if (sortBy === 'date') return new Date(b.date) - new Date(a.date)
      if (sortBy === 'name') return a.name.localeCompare(b.name)
      if (sortBy === 'registrations') {
        const aRegs = regsByEvent[a.id]?.length || 0
        const bRegs = regsByEvent[b.id]?.length || 0
        return bRegs - aRegs
      }
      return 0
    })

  return (
    <div className="super-admin-container">
      {popup.open && (
        <div className="modal-overlay" onClick={() => setPopup({ open:false, text:'' })}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>✅ Success</h3>
              <button className="close-btn" onClick={() => setPopup({ open:false, text:'' })}>
                ❌
              </button>
            </div>
            <div className="modal-body">
              <p>{popup.text}</p>
            </div>
            <div className="modal-footer">
              <button className="super-btn" onClick={() => setPopup({ open:false, text:'' })}>
                🚀 Continue
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="super-header">
        <div className="super-header-bg"></div>
        <div className="super-header-content">
          <div className="super-title-section">
            <h1 className="super-title">⚡ SUPER ADMIN CONTROL CENTER ⚡</h1>
            <p className="super-subtitle">🎯 Master Control • System-Wide Management • Advanced Analytics</p>
          </div>
          <div className="super-actions">
            <button className="super-btn refresh-btn" onClick={load}>
              🔄 REFRESH ALL
            </button>
          </div>
        </div>
      </div>

      {message && (
        <div className="super-alert">
          <span>⚠️ {message}</span>
          <button onClick={clearMessage} className="super-alert-close">❌</button>
        </div>
      )}

      {/* SUPER ADMIN STATS DASHBOARD */}
      <div className="super-stats-grid">
        <div className="super-stat-card events">
          <div className="super-stat-header">
            <span className="super-stat-emoji">🎪</span>
            <span className="super-stat-title">TOTAL EVENTS</span>
          </div>
          <div className="super-stat-number">{overview.totalEvents}</div>
          <div className="super-stat-trend">📈 System Wide</div>
        </div>
        
        <div className="super-stat-card registrations">
          <div className="super-stat-header">
            <span className="super-stat-emoji">📝</span>
            <span className="super-stat-title">REGISTRATIONS</span>
          </div>
          <div className="super-stat-number">{systemStats.totalRegistrations || overview.totalRegistrations}</div>
          <div className="super-stat-trend">🔥 All Events</div>
        </div>
        
        <div className="super-stat-card checkins">
          <div className="super-stat-header">
            <span className="super-stat-emoji">✅</span>
            <span className="super-stat-title">CHECK-INS</span>
          </div>
          <div className="super-stat-number">{overview.totalCheckedIn}</div>
          <div className="super-stat-trend">⚡ Live Count</div>
        </div>
        
        <div className="super-stat-card users">
          <div className="super-stat-header">
            <span className="super-stat-emoji">👥</span>
            <span className="super-stat-title">UNIQUE USERS</span>
          </div>
          <div className="super-stat-number">{systemStats.totalUniqueUsers}</div>
          <div className="super-stat-trend">🌟 Platform Wide</div>
        </div>
        
        <div className="super-stat-card admins">
          <div className="super-stat-header">
            <span className="super-stat-emoji">👨💼</span>
            <span className="super-stat-title">ADMIN COUNT</span>
          </div>
          <div className="super-stat-number">{systemStats.totalAdmins || perAdminStats.length}</div>
          <div className="super-stat-trend">🛡️ System Admins</div>
        </div>
      </div>

      {/* SUPER ADMIN EXCLUSIVE CONTROL PANEL */}
      <div className="super-control-panel">
        <h2 className="super-section-title">🎛️ SUPER ADMIN EXCLUSIVE CONTROLS</h2>
        <div className="super-controls-grid">
          <div className="super-control-card system">
            <div className="super-control-header">
              <span className="super-control-icon">🛠️</span>
              <h3>SYSTEM MANAGEMENT</h3>
            </div>
            <p>🔧 Manage all admins, system settings, and platform configuration</p>
            <button className="super-control-btn" onClick={() => navigate('/admin-management')}>
              🚀 MANAGE SYSTEM
            </button>
          </div>
          
          <div className="super-control-card analytics">
            <div className="super-control-header">
              <span className="super-control-icon">📊</span>
              <h3>ANALYTICS CENTER</h3>
            </div>
            <p>📈 Advanced system-wide analytics and performance metrics</p>
            <button className="super-control-btn" onClick={() => navigate('/analytics')}>
              📊 VIEW ANALYTICS
            </button>
          </div>
          
          <div className="super-control-card payments">
            <div className="super-control-header">
              <span className="super-control-icon">💳</span>
              <h3>PAYMENT CONTROL</h3>
            </div>
            <p>💰 Verify payments, manage transactions, and financial oversight</p>
            <button className="super-control-btn" onClick={() => navigate('/payment-verification')}>
              💳 VERIFY PAYMENTS
            </button>
          </div>
          
          <div className="super-control-card reports">
            <div className="super-control-header">
              <span className="super-control-icon">📋</span>
              <h3>MASTER REPORTS</h3>
            </div>
            <p>📄 Generate comprehensive system-wide reports and exports</p>
            <button className="super-control-btn" onClick={() => {
              const allRegs = Object.values(regsByEvent).flat()
              if (allRegs.length === 0) {
                setMessage('⚠️ No registrations available for export')
                return
              }
              
              const rows = [
                ['Name', 'Email', 'Event', 'Admin', 'Checked In', 'Registration Time'].join(','),
                ...allRegs.map(r => [
                  `"${r.name || ''}"`,
                  `"${r.email || ''}"`,
                  `"${r.eventName || ''}"`,
                  `"${r.adminEmail || ''}"`,
                  r.checkedIn ? 'Yes' : 'No',
                  new Date(r.createdAt).toLocaleString()
                ].join(','))
              ].join('\\n')

              const blob = new Blob([rows], { type: 'text/csv' })
              const url = window.URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = `SUPER_ADMIN_EXPORT_${new Date().toISOString().split('T')[0]}.csv`
              document.body.appendChild(a)
              a.click()
              document.body.removeChild(a)
              window.URL.revokeObjectURL(url)
              setMessage('✅ System-wide data exported successfully!')
            }}>
              📋 EXPORT ALL DATA
            </button>
          </div>
        </div>
      </div>

      <style jsx>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        
        * {
          box-sizing: border-box;
        }

        .super-admin-container {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          max-width: 1600px;
          margin: 0 auto;
          padding: 20px;
          background: linear-gradient(135deg, #0f0f23 0%, #1a1a2e 50%, #16213e 100%);
          min-height: 100vh;
          position: relative;
          color: #ffffff;
        }

        .super-header {
          position: relative;
          margin-bottom: 30px;
          padding: 40px;
          border-radius: 20px;
          overflow: hidden;
          background: linear-gradient(135deg, #ff6b6b 0%, #4ecdc4 50%, #45b7d1 100%);
          box-shadow: 0 20px 60px rgba(255, 107, 107, 0.3);
        }

        .super-header-bg {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="0.5"/></pattern></defs><rect width="100" height="100" fill="url(%23grid)"/></svg>');
          opacity: 0.3;
        }

        .super-header-content {
          position: relative;
          display: flex;
          justify-content: space-between;
          align-items: center;
          z-index: 2;
        }

        .super-title {
          font-size: 3rem;
          font-weight: 900;
          margin: 0 0 10px 0;
          text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
          letter-spacing: -0.02em;
        }

        .super-subtitle {
          font-size: 1.2rem;
          margin: 0;
          opacity: 0.9;
          font-weight: 600;
        }

        .super-actions {
          display: flex;
          gap: 15px;
        }

        .super-btn {
          padding: 15px 30px;
          border: none;
          border-radius: 15px;
          font-weight: 800;
          font-size: 1rem;
          cursor: pointer;
          transition: all 0.3s ease;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          box-shadow: 0 8px 25px rgba(0,0,0,0.2);
        }

        .create-btn {
          background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
          color: #000;
        }

        .refresh-btn {
          background: linear-gradient(135deg, #ff9500 0%, #ff6b00 100%);
          color: #fff;
        }

        .super-btn:hover {
          transform: translateY(-3px) scale(1.05);
          box-shadow: 0 15px 35px rgba(0,0,0,0.3);
        }

        .super-alert {
          background: linear-gradient(135deg, #ff4757 0%, #ff3742 100%);
          color: white;
          padding: 20px;
          border-radius: 15px;
          margin-bottom: 25px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-weight: 600;
          box-shadow: 0 10px 30px rgba(255, 71, 87, 0.3);
        }

        .super-alert-close {
          background: none;
          border: none;
          color: white;
          cursor: pointer;
          font-size: 1.2rem;
          padding: 5px 10px;
          border-radius: 8px;
          transition: all 0.2s ease;
        }

        .super-alert-close:hover {
          background: rgba(255,255,255,0.2);
        }

        .super-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 25px;
          margin-bottom: 40px;
        }

        .super-stat-card {
          background: linear-gradient(135deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0.05) 100%);
          backdrop-filter: blur(20px);
          border: 2px solid rgba(255,255,255,0.1);
          border-radius: 20px;
          padding: 30px;
          transition: all 0.4s ease;
          position: relative;
          overflow: hidden;
        }

        .super-stat-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 4px;
        }

        .super-stat-card.events::before {
          background: linear-gradient(90deg, #ff6b6b, #ff8e8e);
        }

        .super-stat-card.registrations::before {
          background: linear-gradient(90deg, #4ecdc4, #44a08d);
        }

        .super-stat-card.checkins::before {
          background: linear-gradient(90deg, #45b7d1, #2196f3);
        }

        .super-stat-card.users::before {
          background: linear-gradient(90deg, #f093fb, #f5576c);
        }

        .super-stat-card.admins::before {
          background: linear-gradient(90deg, #ffecd2, #fcb69f);
        }

        .super-stat-card:hover {
          transform: translateY(-8px) scale(1.02);
          box-shadow: 0 25px 50px rgba(0,0,0,0.3);
          border-color: rgba(255,255,255,0.3);
        }

        .super-stat-header {
          display: flex;
          align-items: center;
          gap: 15px;
          margin-bottom: 20px;
        }

        .super-stat-emoji {
          font-size: 2.5rem;
        }

        .super-stat-title {
          font-size: 1rem;
          font-weight: 800;
          letter-spacing: 1px;
          color: rgba(255,255,255,0.9);
        }

        .super-stat-number {
          font-size: 3.5rem;
          font-weight: 900;
          margin-bottom: 10px;
          background: linear-gradient(135deg, #ffffff 0%, #f0f0f0 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          line-height: 1;
        }

        .super-stat-trend {
          font-size: 0.9rem;
          font-weight: 600;
          color: rgba(255,255,255,0.7);
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .super-control-panel {
          margin-bottom: 40px;
        }

        .super-section-title {
          font-size: 2rem;
          font-weight: 900;
          margin-bottom: 25px;
          text-align: center;
          background: linear-gradient(135deg, #ff6b6b 0%, #4ecdc4 50%, #45b7d1 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .super-controls-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
          gap: 25px;
        }

        .super-control-card {
          background: linear-gradient(135deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0.05) 100%);
          backdrop-filter: blur(20px);
          border: 2px solid rgba(255,255,255,0.1);
          border-radius: 20px;
          padding: 30px;
          text-align: center;
          transition: all 0.4s ease;
          position: relative;
          overflow: hidden;
        }

        .super-control-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 4px;
        }

        .super-control-card.system::before {
          background: linear-gradient(90deg, #ff9a9e, #fecfef);
        }

        .super-control-card.analytics::before {
          background: linear-gradient(90deg, #a8edea, #fed6e3);
        }

        .super-control-card.payments::before {
          background: linear-gradient(90deg, #ffecd2, #fcb69f);
        }

        .super-control-card.reports::before {
          background: linear-gradient(90deg, #d299c2, #fef9d7);
        }

        .super-control-card:hover {
          transform: translateY(-8px) scale(1.02);
          box-shadow: 0 25px 50px rgba(0,0,0,0.3);
          border-color: rgba(255,255,255,0.3);
        }

        .super-control-header {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 15px;
          margin-bottom: 20px;
        }

        .super-control-icon {
          font-size: 3rem;
        }

        .super-control-header h3 {
          font-size: 1.3rem;
          font-weight: 800;
          margin: 0;
          letter-spacing: 1px;
          color: rgba(255,255,255,0.9);
        }

        .super-control-card p {
          color: rgba(255,255,255,0.7);
          margin-bottom: 25px;
          font-size: 1rem;
          line-height: 1.5;
        }

        .super-control-btn {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          padding: 15px 25px;
          border-radius: 12px;
          font-weight: 800;
          font-size: 0.9rem;
          cursor: pointer;
          transition: all 0.3s ease;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          width: 100%;
          box-shadow: 0 8px 25px rgba(0,0,0,0.2);
        }

        .super-control-btn:hover {
          transform: translateY(-3px);
          box-shadow: 0 15px 35px rgba(0,0,0,0.3);
        }

        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.8);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          backdrop-filter: blur(10px);
        }

        .modal-content {
          background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
          border: 2px solid rgba(255,255,255,0.1);
          border-radius: 20px;
          width: 90%;
          max-width: 400px;
          box-shadow: 0 25px 60px rgba(0,0,0,0.5);
          color: white;
        }

        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 25px 0;
        }

        .modal-header h3 {
          margin: 0;
          font-size: 1.3rem;
          font-weight: 800;
        }

        .close-btn {
          background: none;
          border: none;
          color: white;
          cursor: pointer;
          font-size: 1.2rem;
          padding: 5px 10px;
          border-radius: 8px;
          transition: all 0.2s ease;
        }

        .close-btn:hover {
          background: rgba(255,255,255,0.1);
        }

        .modal-body {
          padding: 20px 25px;
        }

        .modal-body p {
          margin: 0;
          line-height: 1.6;
        }

        .modal-footer {
          padding: 0 25px 25px;
          display: flex;
          justify-content: center;
        }

        @media (max-width: 768px) {
          .super-admin-container {
            padding: 15px;
          }

          .super-header {
            padding: 25px;
          }

          .super-header-content {
            flex-direction: column;
            gap: 20px;
            text-align: center;
          }

          .super-title {
            font-size: 2rem;
          }

          .super-stats-grid {
            grid-template-columns: 1fr;
          }

          .super-controls-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  )
}