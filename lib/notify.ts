import "server-only";

async function post(url: string, body: object, headers: Record<string, string> = {}) {
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(5000) });
    if (!r.ok) console.error("notify failed", r.status);
    return r.ok;
  } catch { console.error("notify failed"); return false; }
}
export async function email(to: string, subject: string, text: string) {
  const { RESEND_API_KEY: key, MAIL_FROM: from } = process.env;
  if (key && from) return post("https://api.resend.com/emails", { from, to, subject, text }, { Authorization: `Bearer ${key}` });
  return false;
}
export async function telegram(text: string) {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat } = process.env;
  if (token && chat) await post(`https://api.telegram.org/bot${token}/sendMessage`, { chat_id: chat, text });
}
