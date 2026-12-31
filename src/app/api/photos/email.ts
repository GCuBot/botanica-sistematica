const address = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

export function emailReady() {
  return Boolean(process.env.RESEND_API_KEY?.startsWith("re_") &&
    address.test(process.env.ALERT_EMAIL_TO || "") &&
    address.test(process.env.ALERT_EMAIL_FROM || "onboarding@resend.dev"));
}

// Only the server selects the recipient, subject and content.
export async function sendAlert(text: string, event: string, subject = "Aviso de consumo") {
  if (!emailReady()) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": "botanicasis-" + event,
      },
      body: JSON.stringify({
        from: "Botánica Sistemática <" + (process.env.ALERT_EMAIL_FROM || "onboarding@resend.dev") + ">",
        to: [process.env.ALERT_EMAIL_TO], subject: "Herbario · " + subject,
        text: text + "\n\nRevisá Administración en https://botanicasis.netlify.app/administracion",
      }),
    });
    return res.ok && Boolean((await res.json()).id);
  } catch {
    return false;
  }
}
