const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendVerificationEmail(toEmail, verificationLink, discordUsername) {
  const mailOptions = {
    from: `"HostBot Panel" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: '✅ Verify Your Discord Account - HostBot',
    html: `
      <!DOCTYPE html>
      <html>
      <head><meta charset="UTF-8"></head>
      <body style="margin:0;padding:0;background:#0f0f1a;font-family:'Segoe UI',sans-serif;">
        <div style="max-width:560px;margin:40px auto;background:#1a1a2e;border-radius:16px;overflow:hidden;border:1px solid #2a2a4a;">
          <div style="background:linear-gradient(135deg,#5865f2,#7c3aed);padding:32px;text-align:center;">
            <h1 style="color:#fff;margin:0;font-size:28px;letter-spacing:-0.5px;">⚡ HostBot</h1>
            <p style="color:rgba(255,255,255,0.8);margin:8px 0 0;font-size:14px;">Discord Hosting Panel</p>
          </div>
          <div style="padding:36px;">
            <h2 style="color:#e2e8f0;margin:0 0 12px;font-size:22px;">Hey ${discordUsername}! 👋</h2>
            <p style="color:#94a3b8;line-height:1.7;margin:0 0 28px;">
              You requested to verify your Discord account on HostBot. Click the button below to complete your verification and unlock all features.
            </p>
            <div style="text-align:center;margin:32px 0;">
              <a href="${verificationLink}" style="background:linear-gradient(135deg,#5865f2,#7c3aed);color:#fff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:16px;font-weight:600;display:inline-block;letter-spacing:0.3px;">
                ✅ Verify My Account
              </a>
            </div>
            <p style="color:#64748b;font-size:13px;text-align:center;margin:24px 0 0;">
              This link expires in 24 hours. If you didn't request this, ignore this email.
            </p>
          </div>
          <div style="background:#0f0f1a;padding:16px;text-align:center;">
            <p style="color:#334155;font-size:12px;margin:0;">© 2024 HostBot Panel · Powered by Discord</p>
          </div>
        </div>
      </body>
      </html>
    `,
  };

  return transporter.sendMail(mailOptions);
}

async function sendServerCredentials(toEmail, discordUsername, serverName, credentials) {
  const mailOptions = {
    from: `"HostBot Panel" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: `🖥️ Your Server "${serverName}" is Ready - HostBot`,
    html: `
      <!DOCTYPE html>
      <html>
      <head><meta charset="UTF-8"></head>
      <body style="margin:0;padding:0;background:#0f0f1a;font-family:'Segoe UI',sans-serif;">
        <div style="max-width:560px;margin:40px auto;background:#1a1a2e;border-radius:16px;overflow:hidden;border:1px solid #2a2a4a;">
          <div style="background:linear-gradient(135deg,#059669,#0891b2);padding:32px;text-align:center;">
            <h1 style="color:#fff;margin:0;font-size:28px;">🖥️ Server Ready!</h1>
            <p style="color:rgba(255,255,255,0.8);margin:8px 0 0;">${serverName}</p>
          </div>
          <div style="padding:36px;">
            <h2 style="color:#e2e8f0;margin:0 0 8px;">Your hosting panel is live, ${discordUsername}!</h2>
            <p style="color:#94a3b8;margin:0 0 28px;">Here are your login credentials. Keep them safe and private.</p>
            
            <div style="background:#0f0f1a;border-radius:12px;padding:24px;border:1px solid #1e293b;">
              <h3 style="color:#5865f2;margin:0 0 16px;font-size:14px;text-transform:uppercase;letter-spacing:1px;">🔐 Panel Credentials</h3>
              <table style="width:100%;border-collapse:collapse;">
                <tr>
                  <td style="color:#64748b;padding:8px 0;font-size:13px;width:120px;">Panel URL</td>
                  <td style="color:#e2e8f0;font-family:monospace;font-size:13px;"><a href="${credentials.panelUrl}" style="color:#5865f2;">${credentials.panelUrl}</a></td>
                </tr>
                <tr>
                  <td style="color:#64748b;padding:8px 0;font-size:13px;">Username</td>
                  <td style="color:#e2e8f0;font-family:monospace;font-size:13px;">${credentials.username}</td>
                </tr>
                <tr>
                  <td style="color:#64748b;padding:8px 0;font-size:13px;">Password</td>
                  <td style="color:#10b981;font-family:monospace;font-size:14px;font-weight:600;">${credentials.password}</td>
                </tr>
                <tr>
                  <td style="color:#64748b;padding:8px 0;font-size:13px;">Server ID</td>
                  <td style="color:#e2e8f0;font-family:monospace;font-size:13px;">${credentials.serverId}</td>
                </tr>
                <tr>
                  <td style="color:#64748b;padding:8px 0;font-size:13px;">Created</td>
                  <td style="color:#e2e8f0;font-size:13px;">${credentials.createdAt}</td>
                </tr>
              </table>
            </div>

            <p style="color:#ef4444;font-size:13px;margin:20px 0 0;text-align:center;">
              ⚠️ Never share your password with anyone, including staff.
            </p>
          </div>
        </div>
      </body>
      </html>
    `,
  };

  return transporter.sendMail(mailOptions);
}

module.exports = { sendVerificationEmail, sendServerCredentials };
