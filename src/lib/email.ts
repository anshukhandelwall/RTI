import nodemailer from 'nodemailer';
import { AuditLog } from '@/models/AuditLog';

const recentEmailCache = new Map<string, number>();
const DEDUP_WINDOW_MS = 2 * 60 * 1000; // 2 minutes

export function isEmailConfigured(): boolean {
  return Boolean(
    process.env.EMAIL_USER?.trim() && process.env.EMAIL_PASSWORD?.trim()
  );
}

function getTransporter() {
  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASSWORD?.trim();
  if (!user || !pass) return null;

  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
}

function wrapHtmlTemplate(title: string, bodyHtml: string): string {
  return `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 8px; overflow: hidden;">
    <div style="background-color: #12345A; color: #FFFFFF; padding: 18px 24px;">
      <h2 style="margin: 0; font-size: 18px;">RTI Auto-Responder Portal</h2>
      <p style="margin: 4px 0 0; font-size: 12px; color: #F59E0B;">Demonstration Project &bull; Automated Notification</p>
    </div>
    <div style="padding: 24px; color: #1E293B; font-size: 14px; line-height: 1.6;">
      <h3 style="margin-top: 0; color: #12345A;">${title}</h3>
      ${bodyHtml}
    </div>
    <div style="background-color: #F8FAFC; padding: 14px 24px; font-size: 11px; color: #64748B; border-top: 1px solid #E2E8F0;">
      This is an automated message from the RTI Auto-Responder demonstration portal. Do not reply directly to this email.
    </div>
  </div>`;
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  title: string;
  bodyHtml: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const dedupKey = `${params.to.toLowerCase()}::${params.subject}`;
  const now = Date.now();
  const lastSent = recentEmailCache.get(dedupKey);
  if (lastSent && now - lastSent < DEDUP_WINDOW_MS) {
    return { sent: false, reason: 'DUPLICATE_SUPPRESSED' };
  }

  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
  }

  try {
    await transporter.sendMail({
      from: `"RTI Auto-Responder" <${process.env.EMAIL_USER}>`,
      to: params.to,
      subject: params.subject,
      html: wrapHtmlTemplate(params.title, params.bodyHtml),
    });
    recentEmailCache.set(dedupKey, now);
    return { sent: true };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Email delivery failed';
    console.error('Nodemailer delivery error:', errMsg);
    try {
      await AuditLog.create({
        actorRole: 'SYSTEM',
        action: 'EMAIL_DELIVERY_FAILED',
        resourceType: 'Notification',
        details: { to: params.to, subject: params.subject, error: errMsg },
      });
    } catch {
      // ignore audit failure
    }
    return { sent: false, reason: errMsg };
  }
}

export async function sendRegistrationEmail(to: string, name: string) {
  return sendEmail({
    to,
    subject: 'Welcome to RTI Auto-Responder Portal',
    title: 'Registration Confirmed',
    bodyHtml: `<p>Dear ${name},</p><p>Your citizen account has been successfully created. You can now submit RTI applications online and track their progress.</p>`,
  });
}

export async function sendRTISubmissionEmail(
  to: string,
  name: string,
  rtiNumber: string,
  subject: string
) {
  return sendEmail({
    to,
    subject: `RTI Application Submitted: ${rtiNumber}`,
    title: `Application Received (${rtiNumber})`,
    bodyHtml: `<p>Dear ${name},</p><p>Your RTI application <strong>${rtiNumber}</strong> regarding <em>${subject}</em> has been submitted.</p>`,
  });
}

export async function sendStatusUpdateEmail(
  to: string,
  rtiNumber: string,
  status: string,
  note?: string
) {
  return sendEmail({
    to,
    subject: `RTI Status Update: ${rtiNumber} (${status.replace(/_/g, ' ')})`,
    title: `Application Status Updated`,
    bodyHtml: `<p>Your RTI application <strong>${rtiNumber}</strong> status is now <strong>${status.replace(/_/g, ' ')}</strong>.</p>${note ? `<p>Note: ${note}</p>` : ''}`,
  });
}

export async function sendOfficerAssignmentEmail(
  to: string,
  officerName: string,
  rtiNumber: string,
  subject: string
) {
  return sendEmail({
    to,
    subject: `New RTI Assigned for Review: ${rtiNumber}`,
    title: `RTI Assigned (${rtiNumber})`,
    bodyHtml: `<p>Dear ${officerName},</p><p>You have been assigned RTI application <strong>${rtiNumber}</strong>: <em>${subject}</em>. Please log in to the Officer Portal to review.</p>`,
  });
}

export async function sendOfficialResponseEmail(
  to: string,
  name: string,
  rtiNumber: string
) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return sendEmail({
    to,
    subject: `Official RTI Response Dispatched: ${rtiNumber}`,
    title: `Official Response Available (${rtiNumber})`,
    bodyHtml: `<p>Dear ${name},</p><p>An authorized officer has approved and dispatched the official response to your RTI application <strong>${rtiNumber}</strong>.</p><p>Log in to view or download the response: <a href="${appUrl}/login">${appUrl}/login</a></p>`,
  });
}

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  return sendEmail({
    to,
    subject: 'Password Reset Request — RTI Auto-Responder',
    title: 'Reset Your Password',
    bodyHtml: `<p>We received a request to reset your password. This link is valid for 15 minutes and can be used once:</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
  });
}
