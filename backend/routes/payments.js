import express from 'express';
import { allAsync, runAsync, getAsync } from '../db.js';
import { authMiddleware, isSuperAdmin } from '../utils/auth.js';
import { sendEmailWithAttachment, transporter } from '../utils/email.js';
import multer from 'multer';
import xlsx from 'xlsx';
import path from 'path';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// POST /api/payments/upload - Upload Excel file with payment verifications
router.post('/upload', authMiddleware, isSuperAdmin, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Check file type
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (ext !== '.xlsx' && ext !== '.csv') {
      return res.status(400).json({ error: 'Invalid file type. Only .xlsx and .csv files are allowed.' });
    }

    // Parse Excel/CSV file
    const workbook = xlsx.read(req.file.buffer);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = xlsx.utils.sheet_to_json(sheet);

    // Validate data structure
    if (!data.length) {
      return res.status(400).json({ error: 'File is empty' });
    }

    // Check required columns exist (accept either header variants: 'Roll Number' / 'rollNumber')
    const firstRow = data[0];
    const hasRoll = firstRow['Roll Number'] || firstRow['rollNumber'];
    const hasPay = firstRow['Payment ID'] || firstRow['paymentId'];
    if (!hasRoll || !hasPay) {
      return res.status(400).json({ error: 'File must contain Roll Number and Payment ID columns' });
    }

    // Clear old verifications
    await runAsync('DELETE FROM payment_verifications');

    // Insert new verifications (minimal schema: rollNumber, paymentId)
    for (const row of data) {
      const roll = String(row['rollNumber'] || row['Roll Number'] || '').trim().toUpperCase();
      const pay = String(row['paymentId'] || row['Payment ID'] || '').trim();
      
      // Skip empty rows or invalid roll numbers
      if (!roll || !pay) continue;
      
      // Validate roll number format (can customize this based on your requirements)
      if (!/^[0-9]{2}[A-Z0-9]{6,10}$/i.test(roll)) {
        console.warn(`[PAYMENT] Invalid roll number format: ${roll}`);
        continue;
      }

      await runAsync(
        'INSERT INTO payment_verifications (rollNumber, paymentId) VALUES (?, ?)',
        [roll, pay]
      );
    }

    // Update registration statuses based on new verifications
    const registrations = await allAsync(`
      WITH parsed_answers AS (
        SELECT 
          id,
          LOWER(json_extract(answers, '$.Roll Number')) as roll,
          LOWER(json_extract(answers, '$.Payment ID')) as payment
        FROM registrations
      )
      SELECT 
        r.*,
        pa.roll as submitted_roll,
        pa.payment as submitted_payment,
        pv.id as verificationId,
        CASE 
          WHEN pa.roll IS NULL OR pa.payment IS NULL THEN 'pending'
          WHEN pv.id IS NOT NULL THEN 'verified'
          WHEN EXISTS (
            SELECT 1 FROM payment_verifications 
            WHERE LOWER(rollNumber) = pa.roll AND paymentId != pa.payment
          ) THEN 'rejected'
          WHEN EXISTS (
            SELECT 1 FROM payment_verifications 
            WHERE LOWER(rollNumber) != pa.roll AND paymentId = pa.payment
          ) THEN 'rejected'
          ELSE 'pending'
        END as new_status
      FROM registrations r
      JOIN parsed_answers pa ON r.id = pa.id
      LEFT JOIN payment_verifications pv 
        ON LOWER(pv.rollNumber) = pa.roll
        AND LOWER(pv.paymentId) = pa.payment
    `);

    // Update statuses and log changes
    for (const reg of registrations) {
      const oldStatus = reg.paymentVerificationStatus || 'pending';
      const newStatus = reg.new_status;
      
      if (oldStatus !== newStatus) {
        console.log(`[PAYMENT] Registration ${reg.id} status change: ${oldStatus} -> ${newStatus}`);
        
        let reason = '';
        if (newStatus === 'rejected') {
          // Find conflicting verifications
          const conflicts = await allAsync(`
            SELECT rollNumber, paymentId 
            FROM payment_verifications 
            WHERE LOWER(rollNumber) = LOWER(?) OR paymentId = ?
          `, [reg.submitted_roll, reg.submitted_payment]);

          const rollConflict = conflicts.find(c => 
            c.rollNumber.toLowerCase() === reg.submitted_roll &&
            c.paymentId !== reg.submitted_payment
          );
          
          const paymentConflict = conflicts.find(c => 
            c.rollNumber.toLowerCase() !== reg.submitted_roll &&
            c.paymentId === reg.submitted_payment
          );

          if (rollConflict) {
            reason = `Roll number exists with different payment ID: ${rollConflict.paymentId}`;
          } else if (paymentConflict) {
            reason = `Payment ID exists with different roll number: ${paymentConflict.rollNumber}`;
          } else {
            reason = 'Invalid roll number or payment ID combination';
          }
          
          console.log(`[PAYMENT] Rejection reason for ${reg.id}: ${reason}`);
        }
        
        await runAsync(
          'UPDATE registrations SET paymentVerificationStatus = ?, rejectionReason = ? WHERE id = ?',
          [newStatus, reason || null, reg.id]
        );
      }
    }

    res.json({ success: true, count: data.length });
  } catch (err) {
    console.error('[payments/upload]', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payments/verifications - Get all payment verifications (robust to missing JSON1)
router.get('/verifications', authMiddleware, isSuperAdmin, async (req, res) => {
  try {
    // Select minimal verification info (id, rollNumber, paymentId)
    const paymentVerifications = await allAsync(`
      SELECT id, rollNumber, paymentId FROM payment_verifications ORDER BY id DESC
    `);
    const registrations = await allAsync('SELECT * FROM registrations');
    const events = await allAsync('SELECT id, name FROM events');
    // Build lookup for registrations by roll+payment
    const regMap = {};
    for (const reg of registrations) {
      let answers = {};
      try { answers = reg.answers ? JSON.parse(reg.answers) : {}; } catch { answers = {}; }
      const roll = (answers['Roll Number'] || '').toLowerCase();
      const pay = (answers['Payment ID'] || '').toLowerCase();
      if (roll && pay) regMap[`${roll}|${pay}`] = reg;
    }
    const eventMap = Object.fromEntries(events.map(e => [e.id, e.name]));
    const result = paymentVerifications.map(pv => {
      const key = `${(pv.rollNumber||'').toLowerCase()}|${(pv.paymentId||'').toLowerCase()}`;
      const reg = regMap[key];
      return {
        ...pv,
        registrationId: reg?.id || null,
        studentName: reg?.name || null,
        studentEmail: reg?.email || null,
        eventId: reg?.eventId || null,
        eventName: reg?.eventId ? eventMap[reg.eventId] : null
      };
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/payments/verifications - Clear all uploaded verifications (superadmin only)
router.delete('/verifications', authMiddleware, isSuperAdmin, async (req, res) => {
  try {
    // Remove all rows from payment_verifications and reset registration statuses
    await runAsync('DELETE FROM payment_verifications');
    // Reset registration statuses to pending and clear who verified
    await runAsync("UPDATE registrations SET paymentVerificationStatus = 'pending', paymentVerifiedBy = NULL");
    res.json({ success: true });
  } catch (err) {
    console.error('[payments/clear] error', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payments/registrations - Get all registrations with verification status (robust to missing JSON1)
router.get('/registrations', authMiddleware, isSuperAdmin, async (req, res) => {
  try {
    const registrations = await allAsync('SELECT * FROM registrations ORDER BY id DESC');
    const events = await allAsync('SELECT id, name, date FROM events');
    const paymentVerifications = await allAsync('SELECT * FROM payment_verifications');
    // Build lookup for payment verifications
    const pvMap = {};
    for (const pv of paymentVerifications) {
      const roll = (pv.rollNumber || '').toLowerCase();
      const pay = (pv.paymentId || '').toLowerCase();
      if (roll && pay) pvMap[`${roll}|${pay}`] = pv;
    }
    const eventMap = Object.fromEntries(events.map(e => [e.id, e]));
    const result = registrations.map(r => {
      let answers = {};
      try { answers = r.answers ? JSON.parse(r.answers) : {}; } catch { answers = {}; }
      const roll = (answers['Roll Number'] || '').toLowerCase();
      const pay = (answers['Payment ID'] || '').toLowerCase();
      const pv = (roll && pay) ? pvMap[`${roll}|${pay}`] : null;
      const event = eventMap[r.eventId] || {};
      return {
        ...r,
        eventName: event.name || null,
        eventDate: event.date || null,
        verificationId: pv?.id || null,
        uploadedRollNumber: pv?.rollNumber || null,
        uploadedPaymentId: pv?.paymentId || null
      };
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/payments/approve/:id - Approve a registration
router.post('/approve/:id', authMiddleware, isSuperAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid registration ID' });

    // Get registration details before updating
    const registration = await getAsync('SELECT r.*, e.name as eventName, e.date as eventDate, e.venue as eventVenue FROM registrations r LEFT JOIN events e ON r.eventId = e.id WHERE r.id = ?', [id]);
    if (!registration) {
      return res.status(404).json({ error: 'Registration not found' });
    }

    await runAsync(
      'UPDATE registrations SET paymentVerificationStatus = ?, paymentVerifiedBy = ? WHERE id = ?',
      ['verified', req.user?.email || '', id]
    );

    // Send email to user
    try {
      console.log('[EMAIL] Sending verification email to:', registration.email);
      const subject = 'Event Payment Verified';
      const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Payment Verification Successful</h2>
          <p>Your payment for the following event has been verified:</p>
          <div style="background: #f5f5f5; padding: 15px; border-radius: 5px; margin: 15px 0;">
            <p><strong>Event:</strong> ${registration.eventName}</p>
            <p><strong>Date:</strong> ${new Date(registration.eventDate).toLocaleString()}</p>
            <p><strong>Venue:</strong> ${registration.eventVenue}</p>
          </div>
          <p>You can now access your check-in QR code from your dashboard at https://events.vnrvjiet.in/me</p>
          <p>Please keep this email for your records.</p>
        </div>
      `;
      
      // Test transporter connection
      await transporter.verify();
      console.log('[EMAIL] SMTP connection verified');
      
      // Send the email
      const info = await sendEmailWithAttachment([registration.email], subject, html);
      console.log('[EMAIL] Verification email sent successfully:', info);
      
    } catch (emailErr) {
      console.error('[EMAIL] Failed to send verification email:', emailErr);
      console.error('[EMAIL] Error details:', {
        user: process.env.EMAIL_USER,
        error: emailErr.message,
        errorCode: emailErr.code,
        responseCode: emailErr.responseCode
      });
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/payments/reject/:id - Reject a registration
router.post('/reject/:id', authMiddleware, isSuperAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid registration ID' });

    await runAsync(
      'UPDATE registrations SET paymentVerificationStatus = ?, paymentVerifiedBy = ? WHERE id = ?',
      ['rejected', req.user?.email || '', id]
    );

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
