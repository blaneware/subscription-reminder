export function mailReady(): boolean {
  const from = process.env.REMINDER_FROM_EMAIL?.trim() ?? "";
  if (!from) return false;
  return Boolean(process.env.BREVO_API_KEY?.trim() || process.env.RESEND_API_KEY?.trim());
}

export async function sendMail(input: {
  to: string;
  subject: string;
  text: string;
  unsubscribeUrl: string;
}): Promise<void> {
  const from = process.env.REMINDER_FROM_EMAIL?.trim() ?? "";
  if (!from) throw new Error("REMINDER_FROM_EMAIL is not set");
  const brevo = process.env.BREVO_API_KEY?.trim() ?? "";
  if (brevo) {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": brevo,
      },
      body: JSON.stringify({
        sender: { email: from, name: "Subscription Reminder" },
        to: [{ email: input.to }],
        subject: input.subject,
        textContent: input.text,
        headers: {
          "List-Unsubscribe": `<${input.unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
    });
    if (!response.ok) throw new Error(`Brevo send failed (${response.status})`);
    return;
  }
  const resend = process.env.RESEND_API_KEY?.trim() ?? "";
  if (!resend) throw new Error("No email provider is configured");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${resend}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: `Subscription Reminder <${from}>`,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      headers: {
        "List-Unsubscribe": `<${input.unsubscribeUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }),
  });
  if (!response.ok) throw new Error(`Resend send failed (${response.status})`);
}
