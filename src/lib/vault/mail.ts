import "server-only";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { IDENTITY } from "@/lib/identity";
import { privateRoot } from "./private-root";

/**
 * The vault's three emails, sent through Resend's HTTP API. Without
 * RESEND_API_KEY the dev server writes each one to work-private/.outbox/
 * instead, so the whole flow can be walked through on localhost.
 */

const DEV = process.env.NODE_ENV !== "production";

export const OWNER_EMAIL = process.env.VAULT_OWNER_EMAIL || IDENTITY.email;
const FROM = process.env.VAULT_MAIL_FROM || "Arun's portfolio <onboarding@resend.dev>";

interface Mail {
  to: string;
  replyTo?: string;
  subject: string;
  /** Paragraphs of plain text, in order. */
  lines: string[];
  button?: { label: string; href: string };
  footer?: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function html(mail: Mail): string {
  const p = (text: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#1a1a1a">${esc(text).replace(/\n/g, "<br>")}</p>`;
  const button = mail.button
    ? `<p style="margin:22px 0"><a href="${esc(mail.button.href)}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#111;color:#fff;font-size:15px;font-weight:600;text-decoration:none">${esc(mail.button.label)}</a></p>`
    : "";
  const footer = mail.footer ? `<p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#6b6b6b">${esc(mail.footer)}</p>` : "";
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#fff;font-family:-apple-system,'Segoe UI',Roboto,sans-serif"><div style="max-width:520px">${mail.lines.map(p).join("")}${button}${footer}</div></body></html>`;
}

function text(mail: Mail): string {
  return [...mail.lines, mail.button ? `${mail.button.label}: ${mail.button.href}` : "", mail.footer ?? ""].filter(Boolean).join("\n\n");
}

export async function send(mail: Mail): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (!DEV) throw new Error("RESEND_API_KEY is not set");
    const dir = join(privateRoot(), ".outbox");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}.html`);
    writeFileSync(file, `<!-- to: ${mail.to} | subject: ${mail.subject} -->\n${html(mail)}`);
    console.info(`[vault] no RESEND_API_KEY: wrote "${mail.subject}" for ${mail.to} to ${file}`);
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [mail.to],
      reply_to: mail.replyTo,
      subject: mail.subject,
      html: html(mail),
      text: text(mail),
    }),
  });
  if (!response.ok) throw new Error(`Resend ${response.status}: ${(await response.text()).slice(0, 200)}`);
}

const dateOf = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** To Arun: someone asked. Replying goes straight to them. */
export function requestMail(opts: { title: string; name: string; email: string; note: string; reviewUrl: string }): Mail {
  return {
    to: OWNER_EMAIL,
    replyTo: opts.email,
    subject: `${opts.name} asks to see ${opts.title}`,
    lines: [
      `${opts.name} (${opts.email}) asked to see the locked gallery "${opts.title}".`,
      opts.note ? `Their note:\n${opts.note}` : "They left no note.",
    ],
    button: { label: "Review the request", href: opts.reviewUrl },
    footer: "Approving sends them a link that opens the gallery. Reply to this email to ask them something first. The review link works for 30 days.",
  };
}

/** To the visitor: yes. */
export function approvedMail(opts: { title: string; name: string; email: string; openUrl: string; expires: number }): Mail {
  const first = opts.name.split(" ")[0];
  return {
    to: opts.email,
    replyTo: OWNER_EMAIL,
    subject: `You can open ${opts.title}`,
    lines: [
      `Hi ${first},`,
      `I've opened the gallery for you. The link below works on any device until ${dateOf(opts.expires)}, with no password or account.`,
      "These are confidential screens from my work, so please keep them to yourself: no screenshots in decks, no forwarding the link.",
    ],
    button: { label: `Open ${opts.title}`, href: opts.openUrl },
    footer: `Arun. Reply to this email if anything doesn't open.`,
  };
}

/** To the visitor: not this time. */
export function declinedMail(opts: { title: string; name: string; email: string }): Mail {
  const first = opts.name.split(" ")[0];
  return {
    to: opts.email,
    replyTo: OWNER_EMAIL,
    subject: `About ${opts.title}`,
    lines: [
      `Hi ${first},`,
      `Thanks for asking to see ${opts.title}. I can't share those screens with you right now. The public case on the site is still yours to read, and you're welcome to reply here if you'd like to talk about the work.`,
    ],
    footer: "Arun",
  };
}

export { dateOf };
