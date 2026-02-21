/**
 * Email sending for notifications (e.g. task assignment).
 * Prefers SMTP when SMTP_HOST + SMTP_USER + SMTP_PASS are set (app password).
 * Otherwise uses Resend API when RESEND_API_KEY is set.
 * No-op if neither is configured.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

const RESEND_API_URL = 'https://api.resend.com/emails';

/** Fetch job and process display labels for a job_process_id (for assignment emails). */
export async function getJobProcessLabels(
  supabase: SupabaseClient,
  jobProcessId: string
): Promise<{ jobLabel: string; processName: string }> {
  const { data: jp } = await supabase
    .from('job_processes')
    .select('job_id, process_lookup_id, process_id')
    .eq('id', jobProcessId)
    .single();

  let jobLabel = 'Job';
  let processName = 'Process';

  if (jp?.job_id) {
    const { data: job } = await supabase
      .from('jobs')
      .select('job_number, job_name')
      .eq('id', jp.job_id)
      .single();
    if (job) jobLabel = [job.job_number, job.job_name].filter(Boolean).join(' – ') || job.job_name || 'Job';
  }

  const processId = jp?.process_lookup_id ?? jp?.process_id;
  if (processId) {
    const { data: proc } = await supabase
      .from('processes')
      .select('name')
      .eq('id', processId)
      .single();
    if (proc?.name) processName = proc.name;
  }

  return { jobLabel, processName };
}

export interface SendAssignmentEmailParams {
  to: string;
  recipientName: string;
  jobLabel: string;
  processName: string;
  appUrl: string;
  fromName?: string;
}

/**
 * Send "You've been assigned a task" email.
 * Uses SMTP if SMTP_HOST + SMTP_USER + SMTP_PASS are set; else Resend if RESEND_API_KEY + EMAIL_FROM set; else no-op.
 */
export async function sendAssignmentEmail(params: SendAssignmentEmailParams): Promise<{ ok: boolean; error?: string }> {
  const from = process.env.EMAIL_FROM; // e.g. "TMS <noreply@yourdomain.com>" or just the address
  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS; // app password
  const resendKey = process.env.RESEND_API_KEY;

  const useSmtp = smtpHost && smtpUser && smtpPass;
  const useResend = resendKey && from;

  if (!from) {
    console.warn('Email skipped: EMAIL_FROM not set');
    return { ok: true };
  }
  if (!useSmtp && !useResend) {
    console.warn('Email skipped: set either SMTP_HOST+SMTP_USER+SMTP_PASS or RESEND_API_KEY');
    return { ok: true };
  }

  const { to, recipientName, jobLabel, processName, appUrl, fromName } = params;
  const displayName = recipientName || 'there';
  const subject = "You've been assigned a task";
  const link = `${appUrl.replace(/\/$/, '')}/contributor_dashboard/assigned-processes`;
  const html = `
    <p>Hi ${displayName},</p>
    <p>You've been assigned to a task.</p>
    <p><strong>Job:</strong> ${jobLabel}</p>
    <p><strong>Process:</strong> ${processName}</p>
    <p><a href="${link}">View your assigned tasks</a></p>
    <p>— ${fromName || 'Task Management System'}</p>
  `;

  if (useSmtp) {
    return sendViaSmtp({ to, from, subject, html });
  }

  try {
    const res = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('Resend API error:', res.status, data);
      return { ok: false, error: (data as { message?: string }).message || res.statusText };
    }
    return { ok: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('Failed to send assignment email:', message);
    return { ok: false, error: message };
  }
}

async function sendViaSmtp(opts: { to: string; from: string; subject: string; html: string }): Promise<{ ok: boolean; error?: string }> {
  try {
    const nodemailer = await import('nodemailer');
    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;
    const transporter = nodemailer.default.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from: opts.from,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
    });
    return { ok: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('SMTP send failed:', message);
    return { ok: false, error: message };
  }
}
