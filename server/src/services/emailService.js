import nodemailer from "nodemailer";

const testOutbox = [];
const isTestEnv = () => process.env.NODE_ENV === "test";

const emailFrom = () =>
  process.env.EMAIL_FROM || "SevaSphere <no-reply@sevasphere.org>";

const hasResend = () => Boolean(process.env.RESEND_API_KEY);
const hasSmtp = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

export const isEmailConfigured = () => hasResend() || hasSmtp();

let smtpTransport = null;
const getSmtpTransport = () => {
  if (!smtpTransport) {
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE === "true"
      : port === 465;
    smtpTransport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return smtpTransport;
};

const sendEmail = async ({ to, subject, html, text }) => {
  if (hasResend()) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: emailFrom(),
        to: [to],
        subject,
        html,
        text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Resend email failed (${res.status}): ${body}`);
    }
    return { provider: "resend", delivered: true };
  }

  if (hasSmtp()) {
    const info = await getSmtpTransport().sendMail({
      from: emailFrom(),
      to,
      subject,
      html,
      text,
    });
    return { provider: "smtp", delivered: true, messageId: info.messageId };
  }

  if (isTestEnv()) {
    testOutbox.push({ to, subject, html, text, sentAt: new Date().toISOString() });
    return { provider: "test-outbox", delivered: false };
  }

  console.warn(
    `[email] No email provider configured (set RESEND_API_KEY or SMTP_*). Would send "${subject}" to ${to}.`
  );
  return { provider: "console-fallback", delivered: false };
};

export const sendVerificationEmail = async ({ to, name, verifyUrl }) => {
  const safeName = name || "there";
  return sendEmail({
    to,
    subject: "Verify your SevaSphere email address",
    text: `Hi ${safeName},\n\nPlease verify your email address by opening this link (valid for 24 hours):\n${verifyUrl}\n\nIf you did not create a SevaSphere account, you can safely ignore this message.`,
    html: `<p>Hi ${safeName},</p><p>Please verify your email address by clicking the link below (valid for 24 hours):</p><p><a href="${verifyUrl}">Verify email address</a></p><p>If you did not create a SevaSphere account, you can safely ignore this message.</p>`,
  });
};

export const sendPasswordResetEmail = async ({ to, name, resetUrl }) => {
  const safeName = name || "there";
  return sendEmail({
    to,
    subject: "Reset your SevaSphere password",
    text: `Hi ${safeName},\n\nWe received a request to reset your password. Open this link within 30 minutes to set a new password:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `<p>Hi ${safeName},</p><p>We received a request to reset your password. Click the link below within 30 minutes to set a new password:</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
  });
};

export const getTestOutbox = () => (isTestEnv() ? [...testOutbox] : []);
export const clearTestOutbox = () => {
  if (isTestEnv()) testOutbox.length = 0;
};
