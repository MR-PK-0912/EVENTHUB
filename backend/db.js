import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbFile = process.env.DATABASE_URL || 'eventhub.sqlite';
const dbPath = path.resolve(__dirname, dbFile);

sqlite3.verbose();
export const db = new sqlite3.Database(dbPath);

export function initDb() {
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      date TEXT NOT NULL,
      venue TEXT NOT NULL,
      speaker TEXT,
      food TEXT,
      whatsappGroup TEXT,
      whatsappEnabled INTEGER DEFAULT 0
    );`);

    db.run(`CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      contact TEXT,
      eventId INTEGER NOT NULL,
      checkedIn INTEGER DEFAULT 0,
      FOREIGN KEY(eventId) REFERENCES events(id)
    );`);

    // Ads table for admin-managed advertisements
    db.run(`CREATE TABLE IF NOT EXISTS ads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      image TEXT, -- data URL or hosted URL
      link TEXT,
      active INTEGER DEFAULT 1,
      createdAt TEXT DEFAULT (datetime('now'))
    );`);

    // Add WhatsApp fields to events table if they don't exist
    db.all(`PRAGMA table_info(events)`, (err, rows) => {
      if (err) return;
      const hasWhatsappGroup = Array.isArray(rows) && rows.some(r => r.name === 'whatsappGroup');
      const hasWhatsappEnabled = Array.isArray(rows) && rows.some(r => r.name === 'whatsappEnabled');
      
      if (!hasWhatsappGroup) {
        db.run(`ALTER TABLE events ADD COLUMN whatsappGroup TEXT`);
      }
      if (!hasWhatsappEnabled) {
        db.run(`ALTER TABLE events ADD COLUMN whatsappEnabled INTEGER DEFAULT 0`);
      }
    });

    // Payment verifications table for storing uploaded roll/payment pairs.
    // Keep a minimal schema: id, rollNumber, paymentId. Older DBs may have snake_case
    // or extra columns; if so, rebuild the table and migrate values into the minimal shape.
    db.run(`CREATE TABLE IF NOT EXISTS payment_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rollNumber TEXT COLLATE NOCASE CHECK(rollNumber IS NULL OR typeof(rollNumber) = 'text'),
      paymentId TEXT
    );`);

    // Migration: if existing table has other columns (e.g. roll_number, payment_id,
    // uploaded_at, uploadedAt), copy the relevant values into a clean table and
    // replace the old table. This makes the DB consistent with the app expectation
    // of only storing rollNumber and paymentId.
    db.all(`PRAGMA table_info(payment_verifications)`, (err, rows) => {
      if (err || !Array.isArray(rows)) return;
      // collect current column names
      const cols = rows.map(r => r.name);
      const expected = ['id', 'rollNumber', 'paymentId'];
      const hasExtra = cols.some(c => !expected.includes(c));
      if (hasExtra) {
        db.serialize(() => {
          try {
            db.run('BEGIN TRANSACTION');
            db.run(`CREATE TABLE IF NOT EXISTS payment_verifications_new (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              rollNumber TEXT COLLATE NOCASE CHECK(rollNumber IS NULL OR typeof(rollNumber) = 'text'),
              paymentId TEXT
            );`);
            // Copy data: prefer camelCase when present, else fall back to snake_case
            db.run(`INSERT INTO payment_verifications_new (id, rollNumber, paymentId)
              SELECT id,
                     COALESCE(rollNumber, roll_number, '') as rollNumber,
                     COALESCE(paymentId, payment_id, '') as paymentId
              FROM payment_verifications;`);
            db.run(`DROP TABLE payment_verifications;`);
            db.run(`ALTER TABLE payment_verifications_new RENAME TO payment_verifications;`);
            db.run('COMMIT');
          } catch (e) {
            try { db.run('ROLLBACK'); } catch (e) {}
          }
        });
      }
    });

    // Add payment verification fields to registrations table
    db.all(`PRAGMA table_info(registrations)`, (err, rows) => {
      if (err) return;
      const hasVerificationStatus = Array.isArray(rows) && rows.some(r => r.name === 'paymentVerificationStatus');
      const hasVerifiedBy = Array.isArray(rows) && rows.some(r => r.name === 'paymentVerifiedBy');
      
      const hasRejectionReason = Array.isArray(rows) && rows.some(r => r.name === 'rejectionReason');
      
      if (!hasVerificationStatus) {
        db.run(`ALTER TABLE registrations ADD COLUMN paymentVerificationStatus TEXT DEFAULT 'pending'`);
      }
      if (!hasVerifiedBy) {
        db.run(`ALTER TABLE registrations ADD COLUMN paymentVerifiedBy TEXT`);
      }
      if (!hasRejectionReason) {
        db.run(`ALTER TABLE registrations ADD COLUMN rejectionReason TEXT`);
      }
    });

    // Migration: ensure additional columns exist on registrations
    db.all(`PRAGMA table_info(registrations)`, (err, rows) => {
      if (err) return; // ignore silently
      const hasQr = Array.isArray(rows) && rows.some(r => r.name === 'qrCode');
      const hasAnswers = Array.isArray(rows) && rows.some(r => r.name === 'answers');
      const hasCheckedInAt = Array.isArray(rows) && rows.some(r => r.name === 'checkedInAt');
      if (!hasQr) {
        db.run(`ALTER TABLE registrations ADD COLUMN qrCode TEXT`, () => {});
      }
      if (!hasAnswers) {
        db.run(`ALTER TABLE registrations ADD COLUMN answers TEXT`, () => {});
      }
      if (!hasCheckedInAt) {
        db.run(`ALTER TABLE registrations ADD COLUMN checkedInAt TEXT`, () => {});
      }
    });

    // Cleanup duplicates before adding unique index (keep earliest id per event+email)
    db.run(
      `DELETE FROM registrations
       WHERE id NOT IN (
         SELECT MIN(id) FROM registrations GROUP BY eventId, email
       )`
    );

    // Migration: unique index to prevent duplicate registration per event per email
    db.run(
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_event_email
       ON registrations (eventId, email)`
    );

    // Migration: ensure formSchema on events
    db.all(`PRAGMA table_info(events)`, (err, rows) => {
      if (err) return;
      const hasFormSchema = Array.isArray(rows) && rows.some(r => r.name === 'formSchema');
      const hasPoster = Array.isArray(rows) && rows.some(r => r.name === 'poster');
      const hasCreatedBy = Array.isArray(rows) && rows.some(r => r.name === 'createdBy');
      const hasDescription = Array.isArray(rows) && rows.some(r => r.name === 'description');
      const hasQrEnabled = Array.isArray(rows) && rows.some(r => r.name === 'qrEnabled');
      const hasArchived = Array.isArray(rows) && rows.some(r => r.name === 'archived');
      const hasStartAt = Array.isArray(rows) && rows.some(r => r.name === 'startAt');
      const hasEndAt = Array.isArray(rows) && rows.some(r => r.name === 'endAt');
      const hasRegCap = Array.isArray(rows) && rows.some(r => r.name === 'regCap');
      const hasRegCapEnforced = Array.isArray(rows) && rows.some(r => r.name === 'regCapEnforced');
      const hasAllowAfterStart = Array.isArray(rows) && rows.some(r => r.name === 'allowAfterStart');
      if (!hasFormSchema) {
        db.run(`ALTER TABLE events ADD COLUMN formSchema TEXT`, () => {});
      }
      if (!hasPoster) {
        db.run(`ALTER TABLE events ADD COLUMN poster TEXT`, () => {});
      }
      if (!hasCreatedBy) {
        db.run(`ALTER TABLE events ADD COLUMN createdBy TEXT`, () => {});
      }
      if (!hasDescription) {
        db.run(`ALTER TABLE events ADD COLUMN description TEXT`, () => {});
      }
      if (!hasQrEnabled) {
        db.run(`ALTER TABLE events ADD COLUMN qrEnabled INTEGER DEFAULT 0`, () => {});
      }
      if (!hasArchived) {
        db.run(`ALTER TABLE events ADD COLUMN archived INTEGER DEFAULT 0`, () => {});
      }
      if (!hasStartAt) {
        db.run(`ALTER TABLE events ADD COLUMN startAt TEXT`, () => {});
      }
      if (!hasEndAt) {
        db.run(`ALTER TABLE events ADD COLUMN endAt TEXT`, () => {});
      }
      if (!hasRegCap) {
        db.run(`ALTER TABLE events ADD COLUMN regCap INTEGER`, () => {});
      }
      if (!hasRegCapEnforced) {
        db.run(`ALTER TABLE events ADD COLUMN regCapEnforced INTEGER DEFAULT 0`, () => {});
      }
      if (!hasAllowAfterStart) {
        // Default to 1 so registrations remain open after event start unless admin manually closes them.
        db.run(`ALTER TABLE events ADD COLUMN allowAfterStart INTEGER DEFAULT 1`, () => {});
        // Ensure existing rows have allowAfterStart = 1 to disable automatic time-based closure.
        try { db.run(`UPDATE events SET allowAfterStart = 1 WHERE allowAfterStart IS NULL OR allowAfterStart = 0`, () => {}); } catch (e) {}
      } else {
        // Column already exists: ensure all events have allowAfterStart = 1 so registrations don't auto-close by time.
        try { db.run(`UPDATE events SET allowAfterStart = 1 WHERE allowAfterStart IS NULL OR allowAfterStart = 0`, () => {}); } catch (e) {}
      }
    });

    // QR logs: track all QR generation attempts
    db.run(`CREATE TABLE IF NOT EXISTS qr_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      eventId INTEGER,
      regId INTEGER,
      userEmail TEXT,
      status TEXT,
      detail TEXT,
      createdAt TEXT DEFAULT (datetime('now'))
    );`);

    // Audit logs: track admin actions
    db.run(`CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actorEmail TEXT,
      action TEXT,
      targetType TEXT,
      targetId INTEGER,
      meta TEXT,
      createdAt TEXT DEFAULT (datetime('now'))
    );`);
  });
}

export function runAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

export function allAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

export function getAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}
