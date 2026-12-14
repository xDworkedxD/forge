# Forge architecture and technical notes

This document describes the implementation tracked in this repository and the hosted configuration checked on **2026-12-15**. Hosted settings, deployment versions, quota values and provider availability can change independently of the source code.

## 1. Application overview

Forge is a static browser application built with HTML, CSS and JavaScript. It has no frontend framework, package manager or compile/build step.

The frontend is served from Vercel in production. A GitHub Pages workflow is included to publish the contents of `src/` under `/forge/`, but GitHub Pages is not currently enabled for this repository.

### Main request paths

```mermaid
flowchart TD
    Browser[Browser frontend]
    Host[Vercel production; Pages optional]
    Free[Supabase Forge Edge Function]
    Auth[Supabase Auth]
    DB[(Supabase PostgreSQL)]
    Vault[Supabase Vault]
    Groq[Groq API]
    Wandbox[Wandbox]
    Provider[Personal AI provider]
    Turnstile[Cloudflare Turnstile]

    Host -->|Static HTML, CSS, JS| Browser
    Browser -->|Forge Free requests| Free
    Free -->|Identity checks| Auth
    Free -->|Quota and usage RPCs| DB
    Free -->|Model credential| Vault
    Free -->|Chat completion| Groq
    Browser -->|Personal-key requests| Provider
    Browser -->|Compile and execute| Wandbox
    Browser -->|Login and signup challenge| Turnstile
```

## 2. Frontend source map

The `src/` directory contains 15 files:

| File | Responsibility |
| --- | --- |
| `index.html` | HTML entry point, page structure and relative asset references |
| `app.js` | Main UI, AI modes, provider settings, response rendering and conversation history |
| `eco.js` / `eco.css` | Token estimates, prompt/context reduction, response limits, local cache and usage display |
| `free.js` / `free.css` | Forge Free client, Supabase Auth UI, quota display and session handling |
| `safe.js` | Safe defaults for personal API-key storage and settings UI |
| `run.js` / `run.css` | Wandbox integration, editable code blocks and standalone sandbox |
| `patch.js` | Loads additional modules and applies runtime integration changes |
| `turnstile-loader.js` | Loads the Cloudflare Turnstile API through an external script |
| `fx.js` | Background and interaction effects |
| `polish.js` / `polish.css` / `style.css` | Visual styling, responsive layout and UI refinements |

The HTML entry point uses relative paths. This supports both the Vercel root path and the GitHub Pages `/forge/` path.

## 3. AI request modes

The UI exposes nine modes: solve, explain, debug, optimize, tests, hints, code review, translation and documentation/comments.

The language selector supports C++, Python, Java, C, JavaScript, C#, Go and Rust. Response detail can be set to brief, detailed or beginner-friendly.

The Forge Free Edge Function constructs its system prompt on the server from allow-listed mode, language and detail values. It does not trust a browser-supplied system prompt.

### Forge Free

1. The browser sends the conversation and selected mode to the Supabase `forge` Edge Function.
2. The function identifies a registered user or guest/device.
3. It reads current limits from `public.forge_config`.
4. It applies rate and quota checks and reserves usage through database RPCs.
5. It retrieves the Groq API key from Supabase Vault and sends the request to Groq.
6. It streams the model response back to the browser and attempts to reconcile the reserved usage with reported token usage.

The model identifier read from the live configuration on 2026-12-15 was `openai/gpt-oss-120b`. The function calls Groq's OpenAI-compatible chat-completions endpoint.

### Personal provider mode

The settings include presets for Groq, Google Gemini, OpenRouter and OpenAI, plus a custom OpenAI-compatible endpoint.

In this mode, the browser sends requests directly to the selected provider using the key entered by the visitor. The default **Do not remember key** setting keeps the key in `sessionStorage` until the tab/session ends. If the visitor disables that option, the setting can be stored in `localStorage`.

These personal keys are not written to the Forge database or this repository.

## 4. Code execution

Generated code and code entered in the standalone sandbox are sent to the external Wandbox API. Execution does not happen inside the visitor's browser and does not use a compiler installed on the visitor's device.

The frontend supports standard input and displays program output, compiler/runtime errors, exit status and execution time. C++ requests add `-O2` and `-std=c++17` compiler options. Compiler names for the other supported languages are selected from Wandbox's compiler list and cached in the browser.

Because code is sent to an external execution service, do not submit secrets or private source code unless you are comfortable sharing it with that service.

## 5. Browser-side data

- Up to 25 recent conversations are saved in browser `localStorage`.
- The response cache is browser-local.
- Personal provider settings are stored in browser storage; the API key is session-only by default.
- The access token is held in JavaScript memory.
- The refresh token is held in `sessionStorage` and is removed on logout.

The repository does not define a server-side conversation-history table.

## 6. Supabase project

The checked Supabase project is named `forge-auth`, is in region `eu-central-1`, and reported status `ACTIVE_HEALTHY` on 2026-12-15.

### Deployed Edge Functions

| Function | Status at last check | Version | Purpose |
| --- | --- | ---: | --- |
| `forge` | ACTIVE | 6 | Free AI requests, usage reporting, quotas and signup endpoint |
| `send-email` | ACTIVE | 2 | Signed Supabase Auth email-hook handler with MailInfra integration |

The repository contains source copies for both functions. The active deployment and its runtime configuration are managed by Supabase.

### Database tables

The live public schema contains three application tables:

| Table | Purpose |
| --- | --- |
| `public.forge_config` | Model and quota configuration |
| `public.usage_daily` | Daily device/user, IP and rate-limit counters |
| `public.usage_global` | Global daily usage counters |

RLS is enabled on all three tables. The current schema snapshot records that direct table access is revoked for `PUBLIC`, `anon` and `authenticated`, while access is granted to `service_role`. The `forge_*` security-definer RPC functions are restricted to the server role.

The RPC functions represented in the snapshot are `forge_reserve`, `forge_settle`, `forge_hit`, `forge_cleanup` and `forge_secret`.

### Configured quotas

The following values were read from `public.forge_config` on 2026-12-15. They are live configuration values, not hard-coded product guarantees.

| Setting | Value |
| --- | ---: |
| Guest/device daily token limit | 8,000 |
| Registered-user daily token limit | 12,000 |
| Guest IP daily token limit | 10,000 |
| Registered-user IP daily token limit | 30,000 |
| Global guest daily quota | 105,000 |
| Global registered-user daily quota | 150,000 |
| Maximum model output | 1,500 tokens |

These values can be changed in Supabase without changing the frontend. Separate per-IP and signup rate limits are also enforced server-side; their internal thresholds are not listed here. The repository file `supabase/config-snapshot.json` is a dated, non-secret snapshot; it should not be treated as the current source of truth.

## 7. Authentication and bot protection

### Registration

The browser submits registration data to the `forge` Edge Function. The function validates the email, password and Cloudflare Turnstile token, applies server-side signup rate limits, and calls Supabase Auth `signUp`.

The checked implementation enforces a password length of 10–72 characters and rejects a configured list of disposable email domains. Duplicate registration is handled with a specific conflict response and a user-facing message.

The function does not use Supabase Admin `createUser` and does not force the email-confirmed flag. Supabase Auth controls whether a confirmation step is required.

### Email OTP

When email confirmation is required, the frontend presents a six-digit code field. The code is verified through Supabase Auth using `type: "email"`. Resending uses `type: "signup"`.

For that numeric-code flow, the Supabase Auth **Confirm signup** template must include `{{ .Token }}`. A template that only provides `{{ .ConfirmationURL }}` does not supply the six-digit code expected by the UI.

The frontend also handles the alternate Auth response in which a session is returned without a separate confirmation step.

### Login and Turnstile

Login uses Supabase Auth's password grant with the Turnstile token. Both login and registration forms use Cloudflare Turnstile.

`turnstile-loader.js` attaches load and error listeners before adding the external Cloudflare API script. The frontend removes stale widgets and guards callbacks when switching between login and registration states.

### MailInfra email hook: configuration caveat

The `send-email` function is deployed and ACTIVE in the checked Supabase project. Its source is designed to receive a signed Supabase Auth Send Email Hook request and send a token link through MailInfra.

It requires the server-side values `MAILINFRA_API_KEY`, `MAILINFRA_FROM_EMAIL`, `SEND_EMAIL_HOOK_SECRET` and `SUPABASE_URL`. If the required values are missing, the function fails closed and returns an error.

**The presence and active deployment of this function do not prove that the Supabase Auth hook is currently connected or that live email delivery succeeds.** Hook attachment, provider credentials and delivery status are external settings and were not established by the repository source alone. Do not describe MailInfra delivery as confirmed until those settings and an end-to-end email test are checked.

## 8. Security boundaries

- The frontend contains only public browser credentials, such as the Supabase publishable key and Cloudflare Turnstile site key.
- The Supabase service-role key is used only by the server-side Edge Function.
- The Groq key and IP-hash salt are retrieved from Supabase Vault through the restricted `forge_secret` RPC.
- Server-side RPC functions are not intended to be called by `anon` or `authenticated`.
- CORS uses an explicit origin allowlist. The signup redirect is set to the canonical Vercel production URL.
- Never put a Supabase service-role/secret key, Groq key, MailInfra key, hook secret, SMTP password or other server credential into `src/`, GitHub or browser code.

Authentication password policies and related protections are configured in Supabase Auth, not in this repository. Review the live Supabase Auth settings when auditing the production deployment.

## 9. Hosting and automation

### Vercel

The Vercel project `forge-helper` is connected to this GitHub repository. Pushes to `main` trigger production deployment.

- Production URL: https://forge-helper-gamma.vercel.app/
- Production branch: `main`

### GitHub Pages

`.github/workflows/pages.yml` is prepared to publish the contents of `src/` as a Pages artifact. It preserves relative asset paths for the expected repository URL:

https://xdworkedxd.github.io/forge/

**GitHub Pages is not currently enabled for this repository.** On the latest check, `actions/configure-pages` returned HTTP 404 because no Pages site was configured. The workflow deliberately continues after that step and emits a warning; consequently, a green workflow result can still mean that the artifact upload and deployment steps were skipped.

To activate GitHub Pages, open the repository's **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**, then run `Deploy Forge to GitHub Pages` from the Actions tab or push a subsequent commit to `main`. Until that is done, the expected Pages address is not a confirmed live deployment.

### Validation workflow

`.github/workflows/validate.yml` runs on pushes to `main`, pull requests targeting `main` and manual dispatch. It uses Node.js 24 to:

- run `node --check` against the frontend JavaScript files;
- check key registration safeguards;
- check CAPTCHA, OTP verification/resend and Turnstile loader safeguards;
- check the GitHub Pages workflow configuration.

The validation workflow completed successfully for the source revision checked on 2026-12-15.

## 10. Repository snapshots and limits

- `supabase/schema-snapshot.sql` is a reconstructed schema/RPC snapshot based on live database catalogs. It is not an original migration and has not been executed against the source project.
- `supabase/migration-history.json` records migration metadata observed in the live project. Original migration SQL files are not included.
- `supabase/config-snapshot.json` is a dated configuration snapshot. At the last live check the `forge` function was version 6, while the snapshot records an older function version. Use the live Supabase project for current deployed state.
- The repository does not contain user records, Vault values, deployed secrets or the full Vercel/Supabase dashboard configuration.

---

Last checked: 2026-12-15.
