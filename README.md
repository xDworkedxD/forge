# Forge

Forge is a static, browser-based AI assistant for programming. It can help solve programming tasks, explain and review code, find bugs, optimize programs, generate tests and hints, translate code, and add documentation. It also includes an online code runner and a separate sandbox.

The application is built with plain HTML, CSS and JavaScript. It does not require a frontend framework or a local build step.

- **Production website:** https://forge-helper-gamma.vercel.app/
- **GitHub repository:** https://github.com/xDworkedxD/forge
- **GitHub Pages:** https://xdworkedxd.github.io/forge/
- **Supabase project ref:** `edhinngbbchkiipoypah`

## Features

### AI programming assistant

The interface contains nine modes:

1. Solve a programming task.
2. Explain code.
3. Find and fix errors.
4. Optimize code.
5. Generate tests.
6. Give progressive hints without immediately revealing the full solution.
7. Review code for correctness, style, security and performance.
8. Translate code to another language.
9. Add comments and documentation.

Eight programming languages are available in the language selector: C++, Python, Java, C, JavaScript, C#, Go and Rust. The response detail can be set to brief, detailed or beginner-friendly.

### Running code

Forge sends compilation and execution requests to the external Wandbox service. It does not compile programs locally in the visitor's browser.

The runner supports standard input and displays program output, compiler/runtime errors, exit status and execution time. Generated code can be edited before running. When execution fails, the user can send the code and error details back to the AI for help.

A separate sandbox lets visitors write and run code without asking the AI to generate it. It uses the same Wandbox service.

### Token economy and local data

The frontend includes request-size estimates, response-length controls, optional prompt/context reduction, a local response cache and a token-usage indicator. These client-side features are separate from the server-enforced Forge Free quotas.

The conversation history is stored in the visitor's browser, not in a server-side conversation table. The interface retains up to 25 recent conversations. The local cache is also stored in the browser.

## Source layout

### Frontend — `src/`

The `src/` directory currently contains 15 files:

- `index.html` — static HTML entry point and main page structure.
- `app.js` — main interface, AI modes, provider settings, conversation rendering and history.
- `eco.js`, `eco.css` — token-saving controls, prompt/context reduction, local caching and usage display.
- `free.js`, `free.css` — Forge Free client, Supabase Auth interface, quota display and account session handling.
- `safe.js` — safe defaults and browser-side handling of the user's own API key.
- `run.js`, `run.css` — Wandbox runner, editable code blocks and standalone sandbox.
- `patch.js` — integration of additional frontend modules and runtime adjustments.
- `turnstile-loader.js` — external Cloudflare Turnstile loader.
- `fx.js`, `polish.js`, `style.css`, `polish.css` — visual styling, effects and interface refinements.

The page uses relative asset paths. This allows the same static frontend to be served from the Vercel root and from the GitHub Pages `/forge/` path.

### Supabase

- `supabase/functions/forge/index.ts` — repository copy of the Forge Edge Function. It handles the free AI endpoint, usage reporting, signup requests, quota checks and calls to the model provider.
- `supabase/functions/send-email/index.ts` — repository copy of the Supabase Auth email-hook handler. It validates signed webhook requests and contains the MailInfra email-sending integration.
- `supabase/schema-snapshot.sql` — reconstructed database schema and RPC snapshot. It is not an original migration file and has not been executed against the live project.
- `supabase/migration-history.json` — metadata for the migrations visible in the live project. The original migration SQL files are not included in this repository.
- `supabase/config-snapshot.json` — non-secret snapshot of the `public.forge_config` values recorded on 2026-12-14. It is a dated snapshot, not a live configuration endpoint. Its recorded function version is historical; the active `forge` Edge Function was version 6 at the latest verification.

## AI providers

### Forge Free

When no personal provider key is configured, the frontend selects Forge Free. The browser sends requests to the Forge Supabase Edge Function; the function builds the system prompt on the server, checks the applicable quotas, and forwards the request to Groq.

The configured model at the latest configuration check was `openai/gpt-oss-120b`. The model identifier is stored in `public.forge_config`; the Edge Function sends requests to Groq's OpenAI-compatible chat-completions endpoint.

Visitors do not need to create or provide their own AI API key to use Forge Free.

### Personal provider key

The settings also support Groq, Google Gemini, OpenRouter, OpenAI and other OpenAI-compatible endpoints. In this mode, the browser sends requests directly to the selected provider using the key entered by the visitor.

By default, the option **“Do not remember key (until this tab is closed)”** is enabled, so the key is kept in `sessionStorage`. A visitor can turn that option off to save the settings persistently in browser `localStorage`. Personal provider keys are not stored in the Forge database or in this repository.

## Supabase free tier, quotas and authentication

The Supabase project provides PostgreSQL, Supabase Auth, Edge Functions and Vault-backed secret storage.

The Forge Free Edge Function uses the server-side `SUPABASE_SERVICE_ROLE_KEY` to access protected application data and call restricted RPC functions. The Groq API key and IP-hash salt are retrieved from Supabase Vault through the `forge_secret` RPC. Their values are not included in this repository.

The frontend uses a public Supabase key. The public key and Cloudflare Turnstile site key are intended for browser use; they are not substitutes for server secrets.

### Quotas

The following values were read from the live `public.forge_config` table on 2026-12-15:

| Limit | Configured value |
| --- | ---: |
| Guest/device daily token limit | 8,000 |
| Registered-user daily token limit | 12,000 |
| Guest IP daily token limit | 10,000 |
| Registered-user IP daily token limit | 30,000 |
| Global daily guest quota | 105,000 |
| Global daily registered-user quota | 150,000 |
| Requests per IP per minute | 12 |
| Maximum model output | 1,500 tokens |

The values are configuration, not constants guaranteed by the frontend, and can be changed in Supabase. Signup rate limits are also configured server-side.

Before a model request, the server reserves quota through the database RPC. After the streamed response, it attempts to settle the reservation using reported usage. The limits are enforced server-side and are not dependent only on the browser interface.

### Registration, login and email confirmation

Registration is sent through the `forge` Edge Function, which validates the submitted email, password and Cloudflare Turnstile token, applies server-side signup rate limits, and then calls Supabase Auth `signUp`. The code does not use Supabase Admin `createUser` to bypass normal email confirmation.

Cloudflare Turnstile is used in the login and registration forms. Login uses Supabase Auth's password grant with the CAPTCHA token.

When Supabase Auth is configured to require email confirmation, the frontend displays a six-digit code field and verifies the code through Supabase Auth with `type: "email"`. Resending the signup code uses `type: "signup"`. The frontend also handles the session-return path in case the Auth configuration does not require a separate confirmation step.

For the six-digit code flow, the Supabase Auth **Confirm signup** email template must provide the numeric token using `{{ .Token }}`. A confirmation-link-only template does not provide the code expected by that UI.

The access token is kept in JavaScript memory and the refresh token in `sessionStorage`. The client can refresh the session and removes the locally stored refresh token on logout.

### Email hook and delivery status

The repository contains a separate `send-email` Edge Function, and the function was reported as active in Supabase at version 2 during the latest check. Its code is designed to receive a signed Supabase Auth Send Email Hook request and send an email through the MailInfra API.

That function requires the server-side secrets `MAILINFRA_API_KEY`, `MAILINFRA_FROM_EMAIL` and `SEND_EMAIL_HOOK_SECRET`, as well as `SUPABASE_URL`. If the required values are absent, it returns an error instead of sending a message.

The presence of the function in the repository and its active deployment do not, by themselves, prove that the Auth hook is currently attached in Supabase or that email delivery to recipients is working. Those points depend on the Supabase Auth hook configuration, provider credentials and MailInfra account setup, which are not stored in this repository. The six-digit OTP template flow and the MailInfra token-link hook are separate delivery paths; the active Auth configuration determines which one is used.

## Database access and security

The live project currently contains three public application tables:

- `public.forge_config` — runtime model and quota settings.
- `public.usage_daily` — daily user/device and IP usage counters.
- `public.usage_global` — global daily usage counters.

Row Level Security is enabled for all three tables. The current schema snapshot records that direct table access is revoked for public, `anon` and `authenticated` roles, while server-side access is granted to `service_role`. The `forge_*` security-definer RPC functions are restricted to the server role.

The repository does not contain production service credentials. Never commit or place a Supabase service-role/secret key, Groq API key, MailInfra API key, Send Email Hook secret, SMTP password or other server credential in `src/`, GitHub, or browser code.

Cloudflare Turnstile is loaded through the external same-origin `turnstile-loader.js` bootstrap. The loader attaches load/error listeners before adding Cloudflare's API script, and the frontend remounts the widget when the authentication form changes.

## Hosting and automation

### Vercel

The Vercel project `forge-helper` is connected to this GitHub repository. Production deployments are triggered by pushes to `main`.

The production URL is:

https://forge-helper-gamma.vercel.app/

At the latest deployment check on 2026-12-15, the production deployment was `READY` and used commit `ffc6eefc3150c2f7803b984b48a8b5e56feffb16` from `main`.

### GitHub Pages

`.github/workflows/pages.yml` publishes the contents of `src/` as a static GitHub Pages artifact. The relative asset paths are preserved for the repository URL:

https://xdworkedxd.github.io/forge/

The workflow runs on pushes to `main` and can also be started manually through the **Actions** tab. The Pages workflow completed successfully for the latest source commit checked on 2026-12-15.

### GitHub Actions validation

`.github/workflows/validate.yml` runs on pushes to `main`, pull requests targeting `main`, and manual dispatch. It uses Node.js 24 to:

- run `node --check` on the frontend JavaScript files;
- check key registration safeguards and ensure the registration code does not use Admin `createUser` or force email confirmation;
- check that CAPTCHA, OTP verification/resend and the Turnstile loader safeguards are present;
- check the GitHub Pages workflow configuration.

The validation workflow completed successfully for the latest source commit checked on 2026-12-15.

## Latest verified infrastructure state

The following was checked against GitHub, Vercel and Supabase on 2026-12-15:

- GitHub repository: public; default branch: `main`.
- Latest checked source commit: `ffc6eefc3150c2f7803b984b48a8b5e56feffb16`.
- Vercel project: `forge-helper`; latest production deployment: `READY`.
- GitHub Actions validation and GitHub Pages deployment: latest runs completed successfully.
- Supabase project: `forge-auth`, region `eu-central-1`, status `ACTIVE_HEALTHY`.
- Supabase Edge Function `forge`: `ACTIVE`, version 6.
- Supabase Edge Function `send-email`: `ACTIVE`, version 2.
- The live quota configuration matched the values listed above.

These are point-in-time checks. Deployment status, configuration values, provider availability and email delivery can change independently of the files in this repository.

## Repository scope

This repository contains the static frontend, the tracked source copies of the Supabase Edge Functions, workflow files and selected non-secret database/configuration snapshots. It does not contain the deployed Supabase secrets, user records, Vault values, original SQL migration files or the full external Vercel/Supabase dashboard configuration.

The project description should therefore be read together with the live service settings: the repository documents and tracks the application code, but it is not a complete export of every hosted service setting.

---

Last checked: 2026-12-15.
