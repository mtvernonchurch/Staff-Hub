import "server-only";
import { dataMode } from "@/lib/config";
import type { GraphicsRequest } from "@/lib/data/types";
import { graphicsEmailForRequest } from "@/lib/domain/graphics-request";
import { buildRawEmail, sendRawEmail } from "@/lib/notify/email";
import { emailReady, emailSender, emailSenderName } from "@/lib/notify/config";

export type GraphicsDelivery = {
  sent: boolean;
  failed: boolean;
  to: string;
  subject: string;
  text: string;
};

/** Who should receive graphics request email. Blank means the hub only keeps the request. */
export function graphicsRequestTo(env: Record<string, string | undefined> = process.env): string {
  return env.GRAPHICS_REQUEST_TO?.trim().toLowerCase() ?? "";
}

/** Real mail only in sheets mode, with a recipient and the Gmail sender already used for hub alerts. */
export function graphicsMailReady(env: Record<string, string | undefined> = process.env): boolean {
  return dataMode() === "sheets" && Boolean(graphicsRequestTo(env)) && emailReady(env);
}

function htmlBody(text: string): string {
  const body = text
    .split("\n")
    .map((line) => `<p style="margin:0 0 8px;white-space:pre-wrap">${line.replace(/[&<>]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char] ?? char)}</p>`)
    .join("");
  return `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2a24">${body}</body></html>`;
}

export type GraphicsOutbound = {
  to: string[];
  replyTo?: string;
  subject: string;
  text: string;
  links?: { label: string; href: string }[];
  image?: { filename: string; type: string; bytes: Buffer };
};

function messageHtml(message: GraphicsOutbound): string {
  const paragraphs = message.text
    .split("\n")
    .map((line) => `<p style="margin:0 0 8px;white-space:pre-wrap">${line.replace(/[&<>]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char] ?? char)}</p>`)
    .join("");
  const image = message.image ? `<p><img src="cid:draft@mvstaffhub" alt="Draft preview" style="max-width:480px;height:auto"></p>` : "";
  const links = (message.links ?? [])
    .map(
      (link) =>
        `<p style="margin:12px 0"><a href="${link.href.replace(/"/g, "%22")}" style="display:inline-block;background:#04354b;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold">${link.label.replace(/[&<>]/g, "")}</a></p>`,
    )
    .join("");
  return `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2a24">${image}${paragraphs}${links}</body></html>`;
}

/** Sends one graphics email to each address. Sample mode, or a missing inbox, returns the text and does not send. */
export async function deliverGraphicsMessage(message: GraphicsOutbound, env: Record<string, string | undefined> = process.env): Promise<GraphicsDelivery> {
  const to = [...new Set(message.to.map((email) => email.trim().toLowerCase()).filter(Boolean))];
  const preview = { sent: false, failed: false, to: to.join(", "), subject: message.subject, text: message.text };
  if (!graphicsMailReady(env) || to.length === 0) return preview;
  try {
    for (const email of to) {
      const raw = buildRawEmail({
        from: emailSender(env),
        fromName: emailSenderName(env),
        to: email,
        replyTo: message.replyTo,
        subject: message.subject,
        text: message.text,
        html: messageHtml(message),
        inlineImage: message.image ? { ...message.image, cid: "draft@mvstaffhub" } : undefined,
      });
      await sendRawEmail(raw);
    }
    return { sent: true, failed: false, to: to.join(", "), subject: message.subject, text: message.text };
  } catch (error) {
    console.error("graphics email failed", error instanceof Error ? error.message : "unknown");
    return { sent: false, failed: true, to: to.join(", "), subject: message.subject, text: message.text };
  }
}

/** Sends the request email when mail is configured. Otherwise returns the exact message for a preview. */
export async function deliverGraphicsRequest(row: GraphicsRequest, env: Record<string, string | undefined> = process.env): Promise<GraphicsDelivery> {
  const message = graphicsEmailForRequest(row);
  const to = graphicsRequestTo(env);
  if (!graphicsMailReady(env)) {
    return { sent: false, failed: false, to, subject: message.subject, text: message.text };
  }
  try {
    const raw = buildRawEmail({
      from: emailSender(env),
      fromName: emailSenderName(env),
      to,
      replyTo: message.replyTo,
      subject: message.subject,
      text: message.text,
      html: htmlBody(message.text),
    });
    await sendRawEmail(raw);
    return { sent: true, failed: false, to, subject: message.subject, text: message.text };
  } catch (error) {
    console.error("graphics email failed", error instanceof Error ? error.message : "unknown");
    return { sent: false, failed: true, to, subject: message.subject, text: message.text };
  }
}
