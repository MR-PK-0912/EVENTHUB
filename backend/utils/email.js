import nodemailer from 'nodemailer';

// Configure email credentials (from environment variables)
const user = process.env.EMAIL_USER || 'events@vnrvjiet.in';
const pass = process.env.EMAIL_PASS;

// Create email transporter for Gmail
export const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { 
    user,
    pass
  }
});

/**
 * Send email with optional attachment
 */
export async function sendEmailWithAttachment(toList, subject, html, attachment) {
  const to = Array.isArray(toList) ? toList.join(', ') : toList;
  const attachments = attachment ? [attachment] : [];

  await transporter.sendMail({
    from: user,
    to,
    subject,
    html,
    attachments
  });
}

/**
 * Send email with QR code embedded
 */
export async function sendEmailWithQR(to, subject, text, qrDataUrl, event) {
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>${text}</h2>
      ${event ? `
        <div style="background: #f5f5f5; padding: 15px; border-radius: 5px; margin: 15px 0;">
          <p><strong>Event:</strong> ${event.name}</p>
          <p><strong>Date:</strong> ${event.date ? new Date(event.date).toLocaleString() : ''}</p>
          <p><strong>Venue:</strong> ${event.venue || ''}</p>
        </div>
      ` : ''}
      <p>Show this QR at entry:</p>
      <img src="cid:qrcode" alt="QR Code" style="max-width:280px;border:1px solid #e5e7eb;border-radius:8px"/>
    </div>
  `;

  // Convert data URL to buffer for email attachment
  function dataURLToBuffer(dataUrl) {
    if (!dataUrl) return null;
    const matches = dataUrl.match(/^data:([A-Za-z-+/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) return null;
    return Buffer.from(matches[2], 'base64');
  }

  const buf = dataURLToBuffer(qrDataUrl);
  const attachments = buf ? [{ filename: 'qrcode.png', content: buf, contentType: 'image/png', cid: 'qrcode' }] : [];

  await transporter.sendMail({
    from: user,
    to,
    subject,
    html,
    attachments
  });
}