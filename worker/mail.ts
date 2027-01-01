import type { Bindings } from './sb';

interface BrevoResponse {
  messageId?: string;
  message?: string;
  code?: string;
}

/** Send transactional email via Brevo REST API (v3/smtp/email). */
export async function sendBrevoEmail(
  env: Bindings,
  input: { to: string; subject: string; html: string; text: string }
): Promise<{ ok: boolean; messageId?: string; error?: string; code?: string }> {
  const apiKey = env.BREVO_API_KEY;
  if (!apiKey) return { ok: false, error: 'BREVO_API_KEY not configured' };
  const sender = env.BREVO_SENDER ?? 'masterffking543@gmail.com';
  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        sender: { name: 'XYERO', email: sender },
        to: [{ email: input.to }],
        subject: input.subject,
        htmlContent: input.html,
        textContent: input.text,
      }),
    });
    const data = (await r.json().catch(() => ({}))) as BrevoResponse;
    if (!r.ok) {
      return { ok: false, error: data.message ?? `Brevo HTTP ${r.status}`, code: data.code };
    }
    return { ok: true, messageId: data.messageId };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Brevo request failed' };
  }
}

export function otpEmail(subject: string, code: string): { html: string; text: string } {
  return {
    text: `Your XYERO sign-in code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email.`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:480px;padding:24px">
      <h2 style="margin:0 0 12px">${subject}</h2>
      <p style="margin:0 0 18px;color:#475569">Use this one-time code to sign in to XYERO:</p>
      <div style="font-size:32px;font-weight:700;letter-spacing:8px;padding:16px 20px;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc">${code}</div>
      <p style="margin:18px 0 0;color:#64748b;font-size:13px">Expires in 10 minutes. If you did not request this code, you can safely ignore this email.</p>
    </div>`,
  };
}
