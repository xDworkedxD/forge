import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

const ALLOWED_REDIRECT_ORIGINS = new Set([
  "https://forge-helper-gamma.vercel.app",
  "https://xdworkedxd.github.io",
]);

const ACTIONS: Record<string, { subject: string; heading: string; button: string; intro: string }> = {
  signup: {
    subject: "Подтвердите почту — Forge",
    heading: "Подтверждение почты",
    button: "Подтвердить адрес",
    intro: "Чтобы завершить регистрацию в Forge, подтвердите адрес электронной почты.",
  },
  recovery: {
    subject: "Сброс пароля — Forge",
    heading: "Восстановление пароля",
    button: "Продолжить восстановление",
    intro: "Получен запрос на восстановление пароля для Forge.",
  },
  magiclink: {
    subject: "Вход в Forge",
    heading: "Вход в Forge",
    button: "Войти в Forge",
    intro: "Используйте эту ссылку для входа в Forge.",
  },
  invite: {
    subject: "Приглашение в Forge",
    heading: "Вас пригласили в Forge",
    button: "Принять приглашение",
    intro: "Вы получили приглашение присоединиться к Forge.",
  },
  email_change: {
    subject: "Подтверждение смены почты — Forge",
    heading: "Смена адреса почты",
    button: "Подтвердить новый адрес",
    intro: "Подтвердите новый адрес электронной почты для аккаунта Forge.",
  },
  reauthentication: {
    subject: "Подтвердите действие — Forge",
    heading: "Подтверждение действия",
    button: "Подтвердить",
    intro: "Для продолжения действия подтвердите, что это вы.",
  },
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char] ?? char);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

async function makeIdempotencyKey(actionType: string, tokenHash: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${actionType}:${tokenHash}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
  return `forge-auth-${actionType}-${hex}`;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const apiKey = Deno.env.get("MAILINFRA_API_KEY");
  const from = Deno.env.get("MAILINFRA_FROM_EMAIL");
  const hookSecretValue = Deno.env.get("SEND_EMAIL_HOOK_SECRET");

  if (!apiKey || !from || !hookSecretValue) {
    // Fail closed until provider credentials and the signed Auth Hook are configured.
    return json({ error: "mailinfra_not_configured" }, 503);
  }

  let payload: Record<string, unknown>;
  try {
    const rawBody = await req.text();
    const hookSecret = hookSecretValue.replace(/^v1,whsec_/, "");
    const webhook = new Webhook(hookSecret);
    payload = webhook.verify(rawBody, Object.fromEntries(req.headers)) as Record<string, unknown>;
  } catch {
    return json({ error: "invalid_hook_signature" }, 401);
  }

  const user = payload.user as { email?: string } | undefined;
  const emailData = payload.email_data as {
    token_hash?: string;
    token_hash_new?: string;
    redirect_to?: string;
    site_url?: string;
    email_action_type?: string;
    new_email?: string;
  } | undefined;

  const actionType = emailData?.email_action_type ?? "";
  const action = ACTIONS[actionType];
  const recipient = actionType === "email_change"
    ? (emailData?.new_email || user?.email)
    : user?.email;

  if (!action || !recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return json({ error: "invalid_email_hook_payload" }, 400);
  }

  const tokenHash = actionType === "email_change"
    ? (emailData?.token_hash_new || emailData?.token_hash)
    : emailData?.token_hash;

  if (!tokenHash) {
    return json({ error: "missing_verification_token" }, 400);
  }

  let redirectUrl: URL;
  try {
    redirectUrl = new URL(
      emailData?.redirect_to || emailData?.site_url || "https://forge-helper-gamma.vercel.app/",
    );
  } catch {
    return json({ error: "invalid_redirect_url" }, 400);
  }

  if (!ALLOWED_REDIRECT_ORIGINS.has(redirectUrl.origin)) {
    return json({ error: "redirect_origin_not_allowed" }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  if (!supabaseUrl) {
    return json({ error: "supabase_url_missing" }, 503);
  }

  const verifyUrl = new URL("/auth/v1/verify", supabaseUrl);
  verifyUrl.searchParams.set("token", tokenHash);
  verifyUrl.searchParams.set("type", actionType);
  verifyUrl.searchParams.set("redirect_to", redirectUrl.toString());

  const safeLink = escapeHtml(verifyUrl.toString());
  const html = `<!doctype html>
<html lang="ru">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:32px 16px;background:#0b0d12;color:#e8eaf0;font-family:Arial,sans-serif">
  <main style="max-width:520px;margin:0 auto;padding:32px;background:#141821;border:1px solid #252c39;border-radius:14px">
    <div style="font-size:13px;letter-spacing:2px;color:#9aa5b7">FORGE</div>
    <h1 style="font-size:24px;margin:24px 0 12px">${escapeHtml(action.heading)}</h1>
    <p style="font-size:15px;line-height:1.6;color:#c3cad6">${escapeHtml(action.intro)}</p>
    <p style="margin:28px 0"><a href="${safeLink}" style="display:inline-block;padding:13px 20px;border-radius:8px;background:#e8eaf0;color:#10131a;text-decoration:none;font-weight:700">${escapeHtml(action.button)}</a></p>
    <p style="font-size:12px;line-height:1.6;color:#8792a4">Если вы не выполняли это действие, просто проигнорируйте письмо.</p>
    <p style="font-size:11px;color:#667184;margin-top:28px">Автоматическое сообщение Forge. Не отвечайте на него.</p>
  </main>
</body>
</html>`;

  const textBody = [
    "FORGE",
    action.heading,
    "",
    action.intro,
    "",
    `${action.button}: ${verifyUrl.toString()}`,
    "",
    "Если вы не выполняли это действие, просто проигнорируйте письмо.",
  ].join("\n");

  let idempotencyKey: string;
  try {
    idempotencyKey = await makeIdempotencyKey(actionType, tokenHash);
  } catch {
    return json({ error: "idempotency_key_failed" }, 500);
  }

  try {
    const sendResponse = await fetch("https://app.mailinfra.ru/v1/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from,
        from_name: "Forge",
        to: [recipient],
        subject: action.subject,
        html,
        text: textBody,
        tags: ["forge-auth", actionType],
        ttl: 86400,
      }),
    });

    let result: {
      data?: { id?: string; status?: string; skipped_recipients?: unknown[] };
      error?: { code?: string };
    } | null = null;

    try {
      result = await sendResponse.json();
    } catch {
      result = null;
    }

    if (!sendResponse.ok) {
      console.error("MailInfra rejected auth email with status", sendResponse.status);
      return json({ error: "mailinfra_send_failed" }, 502);
    }

    if (
      result?.data?.status === "SIMULATED" ||
      !result?.data?.id ||
      (result.data.skipped_recipients?.length ?? 0) > 0
    ) {
      console.error("MailInfra did not queue the auth email");
      return json({ error: "mailinfra_did_not_queue_email" }, 502);
    }
  } catch {
    console.error("MailInfra email request failed");
    return json({ error: "mailinfra_unavailable" }, 502);
  }

  return json({});
});
