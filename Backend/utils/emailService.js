const nodemailer = require('nodemailer');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASSWORD = process.env.EMAIL_PASSWORD;
const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;
const REFRESH_TOKEN = process.env.REFRESH_TOKEN;
const EMAIL_FROM = process.env.EMAIL_FROM || (EMAIL_USER ? `AI Tutor <${EMAIL_USER}>` : undefined);

/**
 * Escapes HTML special characters in dynamic user or topic strings.
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formats quiz duration in seconds to a human-readable string (e.g., "3m 25s").
 */
function formatDuration(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  if (s < 60) return `${s}s`;
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}m ${rem}s`;
}

/**
 * Creates a Nodemailer transporter using Gmail OAuth2 when configured,
 * falling back to Gmail App Password SMTP.
 */
function createTransporter({ useOAuth = true } = {}) {
  if (!EMAIL_USER) {
    throw new Error('EMAIL_USER is not configured in Backend/.env');
  }

  if (useOAuth && CLIENT_ID && CLIENT_SECRET && REFRESH_TOKEN) {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        type: 'OAuth2',
        user: EMAIL_USER,
        clientId: CLIENT_ID,
        clientSecret: CLIENT_SECRET,
        refreshToken: REFRESH_TOKEN,
      },
    });
  }

  if (!EMAIL_PASSWORD) {
    throw new Error('EMAIL_PASSWORD is not configured in Backend/.env');
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASSWORD,
    },
  });
}

/**
 * Sends an email via Nodemailer, preferring Gmail App Password when configured
 * and falling back to OAuth2 (or vice versa).
 */
async function sendMail({ to, subject, text, html }) {
  if (!to) return null;

  const mailOptions = {
    from: EMAIL_FROM,
    to,
    subject,
    text,
    html,
  };

  const preferAppPassword = Boolean(EMAIL_PASSWORD);

  try {
    const primary = createTransporter({ useOAuth: !preferAppPassword });
    return await primary.sendMail(mailOptions);
  } catch (primaryErr) {
    const canFallbackToOAuth = preferAppPassword && CLIENT_ID && CLIENT_SECRET && REFRESH_TOKEN;
    const canFallbackToAppPass = !preferAppPassword && EMAIL_PASSWORD;

    if (canFallbackToOAuth || canFallbackToAppPass) {
      const fallback = createTransporter({ useOAuth: preferAppPassword });
      return await fallback.sendMail(mailOptions);
    }
    throw primaryErr;
  }
}

/**
 * Wraps email body content in a shared editorial HTML layout.
 */
function renderEmailLayout({ eyebrow, heading, intro, bodyHtml, footerNote, accentColor = '#d97757' }) {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#faf9f5;color:#141413;font-family:Lora,Georgia,serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf9f5;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #d8d5cb;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="padding:22px 32px;border-bottom:1px solid #d8d5cb;background-color:#e8e6dc;">
                <span style="display:inline-block;background-color:#141413;color:#faf9f5;font-family:Poppins,Arial,sans-serif;font-size:12px;font-weight:700;padding:6px 10px;border-radius:6px;letter-spacing:0.06em;">AT</span>
                <span style="margin-left:10px;font-family:Poppins,Arial,sans-serif;font-size:16px;font-weight:700;color:#141413;vertical-align:middle;">AI Tutor Studio</span>
                <span style="display:inline-block;width:8px;height:8px;border-radius:999px;background-color:${escapeHtml(accentColor)};margin-left:8px;vertical-align:middle;"></span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 10px;font-family:Poppins,Arial,sans-serif;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:${escapeHtml(accentColor)};">${escapeHtml(eyebrow)}</p>
                <h1 style="margin:0 0 14px;font-family:Poppins,Arial,sans-serif;font-size:24px;line-height:1.25;color:#141413;">${escapeHtml(heading)}</h1>
                <p style="margin:0 0 22px;font-family:Lora,Georgia,serif;font-size:15px;line-height:1.65;color:#141413;">${intro}</p>
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;border-top:1px solid #d8d5cb;background-color:#e8e6dc;font-family:Lora,Georgia,serif;font-size:12px;line-height:1.6;color:#57554e;">
                ${footerNote}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/**
 * 1. Account Creation / Welcome Email (Primary Orange Accent #d97757)
 */
async function sendWelcomeEmail({ to, name }) {
  const safeName = escapeHtml(name || 'Learner');
  const subject = 'Welcome to AI Tutor — Your Study Studio Is Ready';

  const bodyHtml = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #d8d5cb;border-left:4px solid #d97757;border-radius:8px;background-color:#faf9f5;margin-bottom:20px;">
      <tr>
        <td style="padding:18px 20px;">
          <p style="margin:0 0 10px;font-family:Poppins,Arial,sans-serif;font-size:13px;font-weight:700;color:#141413;">Here is how to get started:</p>
          <ul style="margin:0;padding-left:18px;font-family:Lora,Georgia,serif;font-size:14px;line-height:1.7;color:#141413;">
            <li>Pick any of the 8 core Computer Science tracks (DSA, Algorithms, OOP, DBMS, OS, CN, Web Dev, AI/ML).</li>
            <li>Complete an 8-question timed diagnostic sprint to unlock your Random Forest study recommendation.</li>
            <li>Use the streaming Gemini Doubt Chat whenever you want step-by-step concept breakdowns.</li>
          </ul>
        </td>
      </tr>
    </table>
    <p style="margin:0;font-family:Lora,Georgia,serif;font-size:13px;color:#57554e;">Your offline password recovery security question has also been saved safely to your profile.</p>
  `;

  const html = renderEmailLayout({
    eyebrow: 'Account Created',
    heading: `Welcome aboard, ${name || 'Learner'}!`,
    intro: `Hi ${safeName}, thank you for creating your account on <strong>AI Tutor</strong>. Your personal learning workspace is now active.`,
    bodyHtml,
    footerNote: 'You received this onboarding email because a new AI Tutor account was registered with this email address.',
    accentColor: '#d97757',
  });

  const text = [
    `Welcome to AI Tutor, ${name || 'Learner'}!`,
    '',
    'Your study studio account has been created successfully.',
    'Get started by taking an 8-question diagnostic quiz across any of our 8 Computer Science tracks,',
    'unlocking your ML study recommendation, and asking doubts in the Gemini AI Tutor.',
  ].join('\n');

  return sendMail({ to, subject, text, html });
}

/**
 * 2. Account Sign-In Notification Email (Secondary Blue Accent #6a9bcc)
 */
async function sendLoginAlertEmail({ to, name, loginTime = new Date(), ipAddress = 'Unknown' }) {
  const safeName = escapeHtml(name || 'Learner');
  const formattedTime = new Date(loginTime).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const subject = 'New Sign-In to Your AI Tutor Account';

  const bodyHtml = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #d8d5cb;border-left:4px solid #6a9bcc;border-radius:8px;background-color:#faf9f5;margin-bottom:20px;">
      <tr>
        <td style="padding:16px 20px;font-family:Lora,Georgia,serif;font-size:13px;line-height:1.7;color:#141413;">
          <div><strong style="font-family:Poppins,Arial,sans-serif;">Account:</strong> ${escapeHtml(to)}</div>
          <div><strong style="font-family:Poppins,Arial,sans-serif;">Signed in at:</strong> ${escapeHtml(formattedTime)}</div>
          <div><strong style="font-family:Poppins,Arial,sans-serif;">Source IP:</strong> ${escapeHtml(ipAddress)}</div>
        </td>
      </tr>
    </table>
    <p style="margin:0;font-family:Lora,Georgia,serif;font-size:13px;line-height:1.6;color:#57554e;">If this was you, no action is needed — enjoy your study session! If you did not recognize this sign-in, please update your password immediately from Profile Settings or Forgot Password.</p>
  `;

  const html = renderEmailLayout({
    eyebrow: 'Security Notice',
    heading: 'New sign-in detected',
    intro: `Hi ${safeName}, we noticed a successful login to your AI Tutor workspace.`,
    bodyHtml,
    footerNote: 'This is an automated security notification triggered when your account signs in.',
    accentColor: '#6a9bcc',
  });

  const text = [
    `Hi ${name || 'Learner'},`,
    '',
    'A new sign-in to your AI Tutor account was detected.',
    `Time: ${formattedTime}`,
    `Source IP: ${ipAddress}`,
    '',
    'If this was you, you can safely ignore this email. Otherwise, reset your password right away.',
  ].join('\n');

  return sendMail({ to, subject, text, html });
}

/**
 * 3. Quiz Completion & Score Summary Email (Tertiary Green Accent #788c5d)
 */
async function sendQuizCompletedEmail({
  to,
  name,
  topicName,
  score,
  totalQuestions,
  percentage,
  timeTakenSeconds,
}) {
  const safeName = escapeHtml(name || 'Learner');
  const safeTopic = escapeHtml(topicName || 'Computer Science');
  const pct = Number(percentage) || 0;
  const durationLabel = formatDuration(timeTakenSeconds);

  let guidance;
  let badgeColor;
  if (pct < 50) {
    guidance = `You scored ${pct}% on ${topicName}. Our ML study advisor recommends revisiting ${topicName} fundamentals and reviewing the question explanations before advancing.`;
    badgeColor = '#d97757';
  } else if (pct < 80) {
    guidance = `Solid work! You scored ${pct}% on ${topicName}. You are ready to reinforce weak spots or move forward to the next sequential CS track on your dashboard.`;
    badgeColor = '#6a9bcc';
  } else {
    guidance = `Outstanding mastery — ${pct}% on ${topicName}! You are ready to accelerate ahead to the next advanced topic in your study path.`;
    badgeColor = '#788c5d';
  }

  const subject = `Quiz Completed: ${topicName} — ${pct}% (${score}/${totalQuestions})`;

  const bodyHtml = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #d8d5cb;border-left:4px solid #788c5d;border-radius:8px;background-color:#faf9f5;margin-bottom:20px;">
      <tr>
        <td style="padding:20px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td style="padding-bottom:12px;border-bottom:1px solid #d8d5cb;">
                <span style="font-family:Poppins,Arial,sans-serif;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#57554e;">Topic</span><br/>
                <strong style="font-family:Poppins,Arial,sans-serif;font-size:17px;color:#141413;">${safeTopic}</strong>
              </td>
              <td align="right" style="padding-bottom:12px;border-bottom:1px solid #d8d5cb;">
                <span style="display:inline-block;padding:4px 10px;border-radius:999px;font-family:Poppins,Arial,sans-serif;font-size:12px;font-weight:700;color:#141413;background-color:${badgeColor};">${pct}% Accuracy</span>
              </td>
            </tr>
            <tr>
              <td style="padding-top:14px;font-family:Lora,Georgia,serif;font-size:13px;color:#141413;">
                <strong style="font-family:Poppins,Arial,sans-serif;">Score:</strong> ${escapeHtml(score)} / ${escapeHtml(totalQuestions)} correct
              </td>
              <td align="right" style="padding-top:14px;font-family:Lora,Georgia,serif;font-size:13px;color:#141413;">
                <strong style="font-family:Poppins,Arial,sans-serif;">Time Taken:</strong> ${escapeHtml(durationLabel)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
    <p style="margin:0;font-family:Lora,Georgia,serif;font-size:14px;line-height:1.65;color:#141413;">${escapeHtml(guidance)}</p>
  `;

  const html = renderEmailLayout({
    eyebrow: 'Quiz Summary',
    heading: `${topicName} results are in`,
    intro: `Hi ${safeName}, here is your performance breakdown from your latest quiz session.`,
    bodyHtml,
    footerNote: 'Open your AI Tutor Dashboard or Analytics page to view updated skill bars and your next ML recommendation.',
    accentColor: '#788c5d',
  });

  const text = [
    `Hi ${name || 'Learner'},`,
    '',
    `You just completed the ${topicName} quiz on AI Tutor!`,
    `Score: ${score}/${totalQuestions} (${pct}%)`,
    `Time Taken: ${durationLabel}`,
    '',
    guidance,
  ].join('\n');

  return sendMail({ to, subject, text, html });
}

module.exports = {
  createTransporter,
  sendWelcomeEmail,
  sendLoginAlertEmail,
  sendQuizCompletedEmail,
};
