import "server-only";

async function post(url: string, body: object, headers: Record<string, string> = {}) {
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(5000) });
    if (!r.ok) console.error("notify failed", r.status);
    return r.ok;
  } catch { console.error("notify failed"); return false; }
}
const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => entities[character]);

export async function email(to: string, subject: string, text: string) {
  const { RESEND_API_KEY: key, MAIL_FROM: from } = process.env;
  if (key && from) {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
    const logo = siteUrl ? `<img src="${escapeHtml(`${siteUrl}/orbit-logo.png`)}" alt="Orbit logo" width="76" height="60" style="display:block;width:76px;height:60px;object-fit:contain">` : "";
    const safeSubject = escapeHtml(subject);
    const safeText = escapeHtml(text).replace(/\r?\n/g, "<br>");
    const html = `<!doctype html><html><body style="margin:0;background:#f8fafc;padding:32px 16px;font-family:Arial,sans-serif;color:#0f172a"><main style="max-width:560px;margin:0 auto;border:1px solid #e2e8f0;border-radius:16px;background:#fff;padding:28px"><header style="display:flex;align-items:center;gap:12px;margin-bottom:24px">${logo}<strong style="font-size:22px;color:#0f172a">Orbit</strong></header><h1 style="margin:0 0 16px;font-size:20px;color:#0f766e">${safeSubject}</h1><p style="margin:0;font-size:16px;line-height:1.6">${safeText}</p></main></body></html>`;
    return post("https://api.resend.com/emails", { from, to, subject, text, html }, { Authorization: `Bearer ${key}` });
  }
  return false;
}
export async function telegram(text: string) {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat } = process.env;
  if (token && chat) await post(`https://api.telegram.org/bot${token}/sendMessage`, { chat_id: chat, text });
}
