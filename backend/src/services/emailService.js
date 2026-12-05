import nodemailer from 'nodemailer'

export async function sendOtpEmail({ to, code, purpose }) {
  const smtpUser = (process.env.SMTP_USER || '').trim()
  const smtpPass = (process.env.SMTP_PASS || '').trim()
  const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim()
  const smtpPort = Number(process.env.SMTP_PORT || 465)

  const subject =
    purpose === 'founder_login'
      ? 'nPulse Founder Portal — Login OTP Code (5 min)'
      : 'nPulse Commerce — Password Reset OTP Code (5 min)'

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="color: #4f46e5; margin: 0 0 8px;">nPulse Commerce</h2>
      <p style="color: #334155; font-size: 14px;">
        ${
          purpose === 'founder_login'
            ? 'Your 6-digit OTP code to sign in to the Founder Control Center:'
            : 'Your 6-digit OTP code to reset your password:'
        }
      </p>
      <div style="margin: 18px 0; padding: 14px; background: #eef2ff; border-radius: 10px; text-align: center; font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #1e1b4b;">
        ${code}
      </div>
      <p style="color: #64748b; font-size: 12px; margin: 0;">
        This code expires in <strong>5 minutes</strong>. Do not share this code with anyone.
      </p>
    </div>
  `

  if (!smtpUser || !smtpPass) {
    console.log(
      `\n[nPulse Email Preview] To: ${to} | Purpose: ${purpose} | OTP: ${code} (expires in 5 minutes)\n`,
    )
    return { delivered: false, previewLogged: true }
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  })

  await transporter.sendMail({
    from: `"nPulse Commerce" <${smtpUser}>`,
    to,
    subject,
    html,
  })

  return { delivered: true, previewLogged: false }
}
