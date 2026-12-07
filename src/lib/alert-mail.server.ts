export type MailResult = "sent" | "held" | "failed";

export function postalAddress(): string {
  return (process.env.ALERT_POSTAL_ADDRESS ?? "").replace(/[\r\n]+/g, " ").trim();
}

export function complianceFooter(): string {
  const origin = (process.env.ALERT_SITE_URL || process.env.SITE_URL || "").replace(/\/+$/, "");
  const privacy = origin ? `${origin}/privacy-policy` : "/privacy-policy";
  return `\n\nMailing address: ${postalAddress()}\nPrivacy: ${privacy}`;
}

export async function sendAlertEmail(message: { to: string; subject: string; text: string }): Promise<MailResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ALERT_FROM_EMAIL;
  if (!key || !from || !postalAddress()) return "held";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject.replace(/[\r\n]+/g, " ").slice(0, 180),
        text: `${message.text}${complianceFooter()}`,
      }),
    });
    return response.ok ? "sent" : "failed";
  } catch (error) {
    console.error(error instanceof Error ? error.name : "mail error");
    return "failed";
  }
}

export async function notifyOps(subject: string, text: string): Promise<void> {
  const to = process.env.ALERT_OPS_EMAIL;
  if (!to || !postalAddress()) return;
  await sendAlertEmail({ to, subject, text });
}
