import express from 'express';
import { allAsync } from '../db.js';
import { authMiddleware, isSuperAdmin } from '../utils/auth.js';

const router = express.Router();

// GET /api/admin/system-stats → system-wide statistics
router.get('/system-stats', authMiddleware, isSuperAdmin, async (_req, res) => {
  try {
    const [
      totalUsersRow,
      totalAdminsRow,
      eventsTodayRow,
      recentRegsRow
    ] = await Promise.all([
      allAsync('SELECT COUNT(DISTINCT email) as count FROM registrations'),
      allAsync('SELECT COUNT(DISTINCT createdBy) as count FROM events WHERE createdBy IS NOT NULL'),
      allAsync('SELECT COUNT(*) as count FROM events WHERE DATE(date) = DATE("now")'),
      allAsync('SELECT COUNT(*) as count FROM registrations WHERE DATE(createdAt) >= DATE("now", "-7 days")')
    ]);

    const stats = {
      totalUsers: totalUsersRow[0]?.count || 0,
      totalAdmins: totalAdminsRow[0]?.count || 0,
      eventsToday: eventsTodayRow[0]?.count || 0,
      recentRegistrations: recentRegsRow[0]?.count || 0
    };

    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/recent-activity → recent system activity
router.get('/recent-activity', authMiddleware, isSuperAdmin, async (_req, res) => {
  try {
    const activities = await allAsync(`
      SELECT 
        'registration' as type,
        r.name as userName,
        r.email as userEmail,
        e.name as eventName,
        r.createdAt as timestamp
      FROM registrations r
      JOIN events e ON e.id = r.eventId
      ORDER BY r.createdAt DESC
      LIMIT 20
    `);

    res.json(activities);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/top-events → events with most registrations
router.get('/top-events', authMiddleware, isSuperAdmin, async (_req, res) => {
  try {
    const topEvents = await allAsync(`
      SELECT 
        e.id,
        e.name,
        e.date,
        e.venue,
        e.createdBy,
        COUNT(r.id) as registrationCount,
        SUM(CASE WHEN r.checkedIn = 1 THEN 1 ELSE 0 END) as checkedInCount
      FROM events e
      LEFT JOIN registrations r ON r.eventId = e.id
      GROUP BY e.id, e.name, e.date, e.venue, e.createdBy
      ORDER BY registrationCount DESC
      LIMIT 10
    `);

    res.json(topEvents);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;