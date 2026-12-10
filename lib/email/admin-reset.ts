import 'server-only'
import { sendEmail } from './send'

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export async function sendAdminPasswordResetEmail(toEmail: string, resetUrl: string): Promise<boolean> {
  const subject = 'Reset your Tina Like Minds Admin password'

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #F6F1E9; color: #1B1416; padding: 24px 12px; margin: 0;">
  <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #D5CBB9; overflow: hidden;">
    <div style="background-color: #5E1F2B; padding: 24px; color: #ffffff;">
      <span style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #A9803B;">Tina Like Minds Registry</span>
      <h1 style="margin: 8px 0 0; font-size: 22px; font-weight: 600; color: #ffffff;">Admin Password Reset</h1>
    </div>
    <div style="padding: 24px;">
      <p style="font-size: 15px; line-height: 1.6; color: #1B1416; margin: 0 0 16px;">
        A password reset was requested for your Tina Like Minds admin account.
      </p>
      <p style="font-size: 14px; line-height: 1.6; color: #5C4E52; margin: 0 0 24px;">
        Click the button below to answer your security question and choose a new password. This link expires in <strong>30 minutes</strong>.
      </p>

      <div style="margin: 28px 0; text-align: center;">
        <a href="${escapeHtml(resetUrl)}" style="display: inline-block; background-color: #5E1F2B; color: #F6F1E9; text-decoration: none; padding: 12px 28px; border-radius: 6px; font-weight: 600; font-size: 15px;">Reset Admin Password &rarr;</a>
      </div>

      <p style="font-size: 13px; color: #5C4E52; line-height: 1.5; margin: 20px 0 0;">
        If you did not request this reset, you can safely ignore this email. Your password will remain unchanged.
      </p>
    </div>
  </div>
</body>
</html>`

  const text = `TINA LIKE MINDS REGISTRY - ADMIN PASSWORD RESET

A password reset was requested for your admin account.

Open the link below within 30 minutes to answer your security question and set a new password:
${resetUrl}

If you did not request this reset, you can safely ignore this email.`

  return await sendEmail({
    to: toEmail,
    subject,
    html,
    text,
  })
}
