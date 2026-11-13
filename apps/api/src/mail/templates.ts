/**
 * Email layouts. Plain tables and inline styles, because email clients
 * ignore most CSS. Every email has a text version too.
 */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface EmailButton {
  label: string;
  url: string;
}

export interface EmailContent {
  preheader: string;
  heading: string;
  photoUrl?: string | null;
  /** Paragraphs of plain text; each is escaped. */
  paragraphs: string[];
  /** Label and value rows shown in a panel. */
  facts?: [string, string][];
  buttons?: EmailButton[];
  footer: string;
  unsubscribeUrl?: string;
}

const MAROON = '#7a1f2b';
const INK = '#2b2420';
const MUTED = '#6f645b';
const PAPER = '#faf6ef';

export function renderEmail(c: EmailContent): { html: string; text: string } {
  const facts = (c.facts ?? [])
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:${MUTED};font-size:14px;white-space:nowrap;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 0;color:${INK};font-size:15px">${escapeHtml(value)}</td></tr>`,
    )
    .join('');
  const buttons = (c.buttons ?? [])
    .map(
      (b, i) =>
        `<a href="${escapeHtml(b.url)}" style="display:inline-block;margin:0 8px 8px 0;padding:12px 20px;border-radius:999px;font-size:15px;text-decoration:none;${
          i === 0 ? `background:${MAROON};color:#fff` : `background:#fff;color:${MAROON};border:1px solid ${MAROON}`
        }">${escapeHtml(b.label)}</a>`,
    )
    .join('');
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(c.heading)}</title></head>
<body style="margin:0;padding:0;background:${PAPER};font-family:Georgia,'Times New Roman',serif">
<span style="display:none;max-height:0;overflow:hidden">${escapeHtml(c.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER};padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;border:1px solid #eadfcd">
<tr><td style="padding:20px 28px;border-bottom:1px solid #f0e6d6;font-size:20px;color:${MAROON};letter-spacing:.5px">&#x1FA94; Amara</td></tr>
<tr><td style="padding:28px">
${c.photoUrl ? `<img src="${escapeHtml(c.photoUrl)}" width="120" height="120" alt="" style="display:block;width:120px;height:120px;border-radius:60px;object-fit:cover;margin:0 0 20px;border:3px solid #e9c46a">` : ''}
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.3;color:${INK};font-weight:normal">${escapeHtml(c.heading)}</h1>
${c.paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:${INK}">${escapeHtml(p)}</p>`).join('')}
${facts ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;background:${PAPER};border-radius:12px;padding:12px 16px;width:100%">${facts}</table>` : ''}
${buttons ? `<div style="margin:8px 0 0">${buttons}</div>` : ''}
</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #f0e6d6;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:${MUTED}">
${escapeHtml(c.footer)}${c.unsubscribeUrl ? ` <a href="${escapeHtml(c.unsubscribeUrl)}" style="color:${MUTED}">Unsubscribe</a>` : ''}
<br>Amara: remembered every year, kept for a hundred.
</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    c.heading,
    '',
    ...c.paragraphs.flatMap((p) => [p, '']),
    ...(c.facts ?? []).map(([l, v]) => `${l}: ${v}`),
    '',
    ...(c.buttons ?? []).map((b) => `${b.label}: ${b.url}`),
    '',
    c.footer,
    ...(c.unsubscribeUrl ? [`Unsubscribe: ${c.unsubscribeUrl}`] : []),
  ].join('\n');
  return { html, text };
}

export function formatLongDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}
