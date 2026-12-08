const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;

function isEmailConfigured() {
  return Boolean(env.email.host && env.email.user && env.email.pass);
}

function getTransporter() {
  if (!isEmailConfigured()) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.email.host,
      port: env.email.port,
      secure: env.email.secure,
      auth: {
        user: env.email.user,
        pass: env.email.pass,
      },
    });
  }
  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  const client = getTransporter();
  if (!client) {
    if (!env.isTest) {
      console.warn(
        `[EmailService] SMTP not configured (SMTP_HOST/SMTP_USER/SMTP_PASS). Skipping email "${subject}" to ${to}.`
      );
    }
    return { delivered: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  await client.sendMail({
    from: env.email.from,
    to,
    subject,
    text,
    html,
  });

  return { delivered: true };
}

async function sendVerificationEmail({ to, fullName, token }) {
  const verifyUrl = `${env.webAppUrl}/verify-email?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: 'Verify your Munsi email address',
    text: `Hello ${fullName},\n\nVerify your Munsi account using this link: ${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `<p>Hello ${fullName},</p><p>Verify your Munsi account by clicking <a href="${verifyUrl}">Verify Email</a>.</p><p>This link expires in 24 hours.</p>`,
  });
}

async function sendPasswordResetEmail({ to, fullName, token }) {
  const resetUrl = `${env.webAppUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: 'Reset your Munsi password',
    text: `Hello ${fullName},\n\nReset your Munsi password using this link: ${resetUrl}\n\nThis link expires in 1 hour.`,
    html: `<p>Hello ${fullName},</p><p>Reset your password by clicking <a href="${resetUrl}">Reset Password</a>.</p><p>This link expires in 1 hour.</p>`,
  });
}

module.exports = {
  isEmailConfigured,
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
};
