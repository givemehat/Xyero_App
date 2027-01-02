import type { Bindings } from './sb';

interface BrevoResponse {
  messageId?: string;
  message?: string;
  code?: string;
}

const XYERO_LOGO_SVG = `<svg width="36" height="36" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="XYERO">
<defs><linearGradient id="g" x1="2" y1="3" x2="25" y2="25" gradientUnits="userSpaceOnUse"><stop stop-color="#b5c3ff"/><stop offset="0.55" stop-color="#818cf8"/><stop offset="1" stop-color="#38bdf8"/></linearGradient></defs>
<path d="m3 4 8 1 14 19-8-1L3 4Z" fill="url(#g)"/>
<path d="m25 4-8 .9-4 5.3 4.3 5.7L25 4ZM3 24l8-.9 4-5.3-4.3-5.7L3 24Z" fill="#a5b4fc" fill-opacity="0.92"/>
</svg>`;

/** Send transactional email via Brevo REST API (v3/smtp/email). */
export async function sendBrevoEmail(
  env: Bindings,
  input: { to: string; subject: string; html: string; text: string; purpose?: 'otp' | 'welcome' | 'digest' | 'grievance' }
): Promise<{ ok: boolean; messageId?: string; error?: string; code?: string }> {
  const apiKey = env.BREVO_API_KEY;
  if (!apiKey) return { ok: false, error: 'BREVO_API_KEY not configured' };
  const sender = env.BREVO_SENDER ?? 'mail@xyero.space';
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
        // Optimize for transactional deliverability & low bounce rate
        headers: {
          'X-Entity-Ref-ID': `xyero-${input.purpose ?? 'mail'}-${Date.now()}`,
          'List-Unsubscribe': '<mailto:grievance@xyero.space>',
        },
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

/**
 * Branded, self-contained OTP email. Inline CSS + inline SVG logo (zero external
 * image fetches → fewer spam filters / tracking pixels / broken images), strong
 * contrast, clear single-purpose code, plain-text fallback.
 */
export function otpEmail(subject: string, code: string): { html: string; text: string } {
  const safeCode = /^\d{6}$/.test(code) ? code : '';
  return {
    text: [
      'XYERO — Discover. Connect. Build.',
      '',
      'Your one-time sign-in code is: ' + safeCode,
      '',
      'This code expires in 10 minutes and can be used only once.',
      'If you did not request this code, you can safely ignore this email.',
      '',
      'XYERO · Consent-first teammate discovery',
    ].join('\n'),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark light">
<title>${subject}</title></head>
<body style="margin:0;padding:0;background-color:#0B0E14;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#F1F5F9;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0B0E14;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background-color:#131823;border:1px solid #283247;border-radius:20px;padding:32px;">
        <tr><td style="padding-bottom:20px;border-bottom:1px solid #283247;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="padding-right:12px;vertical-align:middle;">${XYERO_LOGO_SVG}</td>
            <td style="vertical-align:middle;font-size:20px;font-weight:800;letter-spacing:3px;color:#F1F5F9;">XYERO</td>
          </tr></table>
        </td></tr>
        <tr><td style="padding-top:28px;">
          <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#818CF8;">One-time sign-in code</p>
          <h1 style="margin:0 0 10px;font-size:24px;line-height:1.25;font-weight:700;color:#F1F5F9;">Sign in to your builder workspace</h1>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#B8C4D6;">Enter this 6-digit code in XYERO to continue. It expires in 10 minutes and can be used once.</p>
        </td></tr>
        <tr><td align="center" style="padding:18px 12px;background-color:#1C2333;border:1px solid #4F46E5;border-radius:14px;">
          <span style="font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#F1F5F9;">${safeCode}</span>
        </td></tr>
        <tr><td style="padding-top:24px;">
          <p style="margin:0 0 10px;font-size:12px;line-height:1.6;color:#8E9CB2;"><strong style="color:#F1F5F9;">Security notice:</strong> XYERO will never ask you to share this code. If you did not request it, ignore this message — no action is needed.</p>
          <p style="margin:0;padding-top:16px;border-top:1px solid #283247;font-size:11px;color:#8E9CB2;">Discover. Connect. Build. · Consent-first collaboration OS</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`,
  };
}

/** Minimal branded welcome email (only used when Brevo credit budget allows). */
export function welcomeEmail(): { html: string; text: string } {
  return {
    text: 'Welcome to XYERO — Discover. Connect. Build. Your builder workspace is ready.',
    html: `<!doctype html><html lang="en"><body style="margin:0;padding:32px 16px;background-color:#0B0E14;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F1F5F9;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background-color:#131823;border:1px solid #283247;border-radius:20px;padding:32px;">
<tr><td>${XYERO_LOGO_SVG} <span style="font-size:20px;font-weight:800;letter-spacing:3px;margin-left:10px;">XYERO</span></td></tr>
<tr><td style="padding-top:24px;"><h1 style="margin:0 0 10px;font-size:22px;">Welcome to XYERO</h1>
<p style="margin:0;font-size:14px;line-height:1.6;color:#B8C4D6;">Your builder workspace is ready. Discover teammates, match by skills and schedule overlap, and build something worth shipping.</p></td></tr>
</table></td></tr></table></body></html>`,
  };
}
