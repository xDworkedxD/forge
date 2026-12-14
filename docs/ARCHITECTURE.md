# Forge architecture and operational notes

Last reviewed: **2026-12-15**. This document describes the source code and hosted settings inspected on that date. Quotas, model availability, deployment versions and provider settings can change independently of Git.

## 1. Overview

Forge is a static browser application built with HTML, CSS and JavaScript. The frontend has no framework, package manager or build step. Production is hosted by Vercel.

### Request flow

~~~mermaid
flowchart TD
    Browser[Browser frontend]
    Vercel[Vercel static hosting]
    Free[Supabase forge Edge Function]
    Auth[Supabase Auth]
    DB[(Supabase PostgreSQL)]
    Vault[Supabase Vault]
    Groq[Groq API]
    Provider[Personal AI provider]
    Wandbox[Wandbox]
    Turnstile[Cloudflare Turnstile]

    Vercel -->|HTML, CSS, JS| Browser
    Browser -->|Forge Free| Free
    Free -->|Validate session| Auth
    Free -->|Quotas and rate limits| DB
    Free -->|Server credentials| Vault
    Free -->|Chat completion| Groq
    Browser -->|Personal-key requests| Provider
    Browser -->|Compile and execute| Wandbox
    Browser -->|Auth CAPTCHA| Turnstile
    Turnstile -->|Challenge token| Auth
~~~

## 2. Frontend map

The <code>src/</code> folder contains 15 files.

| File | Responsibility |
|---|---|
| <code>index.html</code> | Entry point, page structure and relative asset references |
| <code>app.js</code> | Main interface, modes, provider settings, history and response rendering |
| <code>eco.js</code> / <code>eco.css</code> | Token estimates, context reduction, output limits, local cache and usage display |
| <code>free.js</code> / <code>free.css</code> | Forge Free client, Supabase Auth UI, Turnstile, session handling and quota display |
| <code>safe.js</code> | Safe defaults for personal API-key storage and settings UI |
| <code>run.js</code> / <code>run.css</code> | Wandbox integration, editable code blocks and standalone sandbox |
| <code>patch.js</code> | Runtime integration and compatibility fixes; loads feature modules |
| <code>turnstile-loader.js</code> | Loads Cloudflare Turnstile and exposes load/error state |
| <code>fx.js</code> | Background and interaction effects |
| <code>polish.js</code> / <code>polish.css</code> / <code>style.css</code> | Visual styling and responsive layout |

The HTML entry point uses relative paths. The current deployment is the Vercel root path.

## 3. AI modes and languages

The interface exposes nine modes: solve, explain, debug, optimize, tests, hints, code review, translation and comments/documentation.

Eight languages are supported: C++, Python, Java, C, JavaScript, C#, Go and Rust.

The server builds the Forge Free system prompt from allow-listed mode, language and detail values. It discards browser-supplied system messages and does not trust a client-supplied model identifier.

## 4. Forge Free request path

1. The browser sends messages, mode, language, detail and an optional session token to the Supabase <code>forge</code> Edge Function.
2. The function validates the origin and message structure, then identifies a signed-in user or guest/device.
3. It reads limits and model settings from <code>public.forge_config</code>.
4. It applies the per-minute IP counter and atomically reserves estimated tokens against the user/device, IP and global limits.
5. It retrieves the Groq key from Supabase Vault and sends the chat request to Groq.
6. Streaming usage metadata is requested from Groq and reconciled with the reservation when the stream completes. If a stream is interrupted or the upstream omits usage, the conservative reservation remains charged.

The model identifier read from the live configuration on 2026-12-15 was <code>openai/gpt-oss-120b</code>.

### Reservation safety

The former implementation capped the reservation at 4,000 tokens and checked only the already-used amount before reserving. That could allow a single request to exceed the configured daily limit. The current implementation:
- estimates prompt size using the same character-weighted approximation as the frontend, with an additional safety margin;
- includes the requested output allowance;
- rejects a reservation when <code>used + reserve</code> would exceed the user/device, IP or global limit;
- asks Groq to include usage metadata in the streaming response.

The database change is tracked in <code>supabase/migrations/20261214225946_guard_token_reservations_against_quota_overshoot.sql</code>.

## 5. Personal provider mode

Settings include Groq, Google Gemini, OpenRouter and OpenAI, plus a custom OpenAI-compatible endpoint.

In this mode, the browser sends requests directly to the selected provider. The key is not sent to the Forge backend. The default “do not remember key” setting uses <code>sessionStorage</code>; opting out stores the setting in <code>localStorage</code>.

## 6. Code execution

Generated code and code entered in the standalone sandbox are sent to the external Wandbox API. Execution does not take place in the browser. The frontend supports standard input, output, compiler/runtime errors, exit status and execution time. C++ execution uses <code>-O2</code> and <code>-std=c++17</code>.

Do not submit passwords, API keys or private source code to the runner unless you are comfortable sending it to that third-party service.

## 7. Browser-side data

- Up to 25 recent conversations are stored in browser <code>localStorage</code>.
- A small response cache and token-usage display data are stored locally.
- A device identifier is stored in browser storage for guest quota accounting.
- Personal provider settings are stored in browser storage; API keys are session-only by default.
- The access token is held in JavaScript memory; the refresh token is held in <code>sessionStorage</code>.
- The Share action encodes the current conversation in the URL fragment. Recipients with the link can read that conversation.

There is no server-side conversation-history table in the current schema.

## 8. Authentication and abuse protection

### Supabase Auth

Registration is sent through the <code>forge/signup</code> Edge Function, which validates email/password inputs, applies signup limits and calls Supabase Auth <code>signUp</code>. The password length enforced by the function is 10–72 characters. Duplicate email detection returns a specific conflict response.

The browser passes a Cloudflare Turnstile token to both password sign-up and password login. Email OTP verification uses Supabase Auth <code>verify</code> with <code>type: "email"</code>; resend uses <code>type: "signup"</code>.

Authentication email delivery is handled by the Supabase Auth project-level mail configuration. The repository does not send account emails directly.

### Abuse controls

- Forge Free: per-device/user daily token allowance, per-IP daily allowance, global daily allowance and per-IP requests-per-minute limit.
- The public usage endpoint accepts GET only and is limited to 60 requests per minute per IP.
- Old usage rows and rate-limit counters are cleaned on the first usage request of each UTC day. There is no separate public cleanup endpoint.
- Sign-up: separate counters for an IP, an IPv4 /24 or IPv6 /64 network, and a global signup cap.
- Turnstile: challenge token integrated with Supabase Auth for sign-up and password login.
- CORS: exact allowlist of the two current Vercel project domains.

The current configured token quotas, read from <code>public.forge_config</code> on 2026-12-15:

| Setting | Value |
|---|---:|
| Guest/device daily token limit | 8,000 |
| Registered-user daily token limit | 12,000 |
| Guest IP daily token limit | 10,000 |
| Registered-user IP daily token limit | 30,000 |
| Global guest daily quota | 105,000 |
| Global registered-user daily quota | 150,000 |
| Maximum model output | 1,500 tokens |

These are operational settings, not permanent public guarantees. Internal anti-abuse thresholds are intentionally not documented.

### Retired email endpoint

The old custom <code>send-email</code> Edge Function is no longer part of registration or email delivery. Its deployed endpoint has been replaced with a minimal HTTP 410 response and must not be configured as a Supabase Auth Send Email Hook. It makes no external email-provider requests.

## 9. Database and secrets

The live Supabase project is <code>forge-auth</code>, region <code>eu-central-1</code>, status <code>ACTIVE_HEALTHY</code> at the last check.

The public schema contains three application tables:

| Table | Purpose |
|---|---|
| <code>forge_config</code> | Model and quota settings |
| <code>usage_daily</code> | Device/user, IP and rate-limit counters |
| <code>usage_global</code> | Global token counter |

RLS is enabled on all three. Direct table access is revoked for <code>PUBLIC</code>, <code>anon</code> and <code>authenticated</code>; the tables are accessed by the server's service role. The <code>forge_*</code> security-definer RPC functions are restricted to <code>service_role</code>.

The Groq API key and IP-hashing salt are read from Vault via the restricted <code>forge_secret</code> RPC. The IP salt is required; the function now fails closed if it is missing or shorter than 32 characters instead of silently using a fixed fallback.

No secret values, user records or authentication data are stored in this repository.

## 10. Hosting and CI

### Vercel

- Project: <code>forge-helper</code>
- Production URL: https://forge-helper-gamma.vercel.app/
- Production branch: <code>main</code>

The served page returned a restrictive Content Security Policy, HSTS, <code>X-Content-Type-Options</code>, <code>X-Frame-Options</code>, Referrer-Policy and a restrictive Permissions-Policy.

The project has no custom Vercel Firewall configuration. Bot and abuse protection currently lives in the Auth Turnstile flow and server-side IP/device/network quotas, not in a custom Vercel WAF ruleset.

### GitHub Actions

<code>.github/workflows/validate.yml</code> runs on pushes, pull requests and manual dispatch. It checks frontend JavaScript syntax and key authentication, CAPTCHA, OTP, streaming-usage, quota-reservation and retired-endpoint safeguards.

The unused GitHub Pages workflow was removed because Pages is not part of the production deployment.

## 11. Repository and security review notes

- The repository does not include a <code>LICENSE</code> file. Reuse and redistribution rights have not been declared.
- The GitHub <code>main</code> branch currently has no branch protection or required status checks. Enable a rule requiring the “Frontend and auth checks” workflow before relying on CI as a merge gate.
- Supabase Security Advisor reports that leaked-password protection is disabled. This is separate from Turnstile and rate limiting and should be enabled in Supabase Auth settings.
- The advisor also reports RLS enabled without policies on the three application tables. This is intentional for the current model: public table privileges are revoked and server-side access uses <code>service_role</code> only.
- Supabase reports no performance or health advisor findings at the last check.

## 12. Snapshots and limitations

- <code>supabase/schema-snapshot.sql</code> is a reconstructed schema/RPC snapshot, not the original migration history.
- <code>supabase/migration-history.json</code> records migration versions observed in the live project.
- <code>supabase/config-snapshot.json</code> is a dated, non-secret snapshot. Live Supabase settings remain the source of truth.
- This repository does not contain deployed secrets, Supabase Auth users, Vault values or the complete dashboard configuration.

---
