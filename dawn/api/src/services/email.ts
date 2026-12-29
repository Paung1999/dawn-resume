import { env } from "../config/env";

const SEND_TIMEOUT_MS = 10_000;

type Email = { to: string; subject: string; text: string; html: string };

/** Production needs a real provider. Elsewhere the "log" provider prints the email instead. */
export function canSendEmail() {
  return env.EMAIL_PROVIDER !== "log" || env.NODE_ENV !== "production";
}

export async function sendEmail(email: Email) {
  if (env.EMAIL_PROVIDER === "log") {
    // Emails can hold sign-in links, so they never go to a production log.
    if (env.NODE_ENV === "production") throw new Error("No email provider is configured.");
    console.log(`Email to ${email.to}: ${email.subject}\n${email.text}`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [email.to], subject: email.subject, text: email.text, html: email.html }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS)
  });
  // The provider's reply can repeat the address, so only its status is reported.
  if (!response.ok) throw new Error(`The email provider answered with status ${response.status}.`);
}
