# Forge

Forge is a static web coding assistant with a Supabase-backed free tier.

## Source layout

- `src/` — 14 frontend files: the HTML entrypoint, styles, UI logic, sandbox, free-tier client and visual effects.
- `supabase/functions/forge/index.ts` — source backup of the active Supabase Edge Function.
- `supabase/schema-snapshot.sql` — reconstructed schema/RPC snapshot; it is not the original migration history.
- `supabase/config-snapshot.json` — non-secret live quota and model configuration snapshot.

## Hosting

- Vercel production: https://forge-helper-gamma.vercel.app/
- GitHub repository: https://github.com/xDworkedxD/forge
- Intended GitHub Pages address: https://xdworkedxd.github.io/forge/
- Supabase project ref: `edhinngbbchkiipoypah`

The existing Vercel project `forge-helper` is connected to this repository through Vercel Git integration. Production deploys are triggered by pushes to the `main` branch. The production URL remains https://forge-helper-gamma.vercel.app/.

GitHub Pages is configured by `.github/workflows/pages.yml`, which publishes the contents of `src/` so that relative asset paths continue to work under `/forge/`. To activate it for the first time, open the repository's **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. The workflow can then be run from the Actions tab or by a later push to `main`.

## Free tier and authentication

- The frontend uses the public Supabase publishable key only.
- Model credentials and the IP-hash salt are held in Supabase Vault; they are not stored in this repository.
- The Edge Function uses the service-role credential only on the server.
- Guest, per-IP, global and per-minute limits are stored in `public.forge_config`.
- Registration uses Supabase Auth `signUp`; the public Auth settings endpoint confirms email signup is enabled, signup is allowed, and auto-confirm is disabled.
- The signup confirmation redirect is the canonical Vercel production URL. That URL must be allowed in Supabase Auth URL Configuration.
- Signup confirmation uses a six-digit email OTP in the frontend. The client verifies it through Supabase Auth with `type: "email"`; resend uses `type: "signup"`.
- For code-based confirmation, the Supabase **Confirm signup** email template must include `{{ .Token }}` (not only `{{ .ConfirmationURL }}`). Set the **Magic link or OTP** template to `{{ .Token }}` too if passwordless email login is enabled.
- Public email delivery requires custom SMTP. For Gmail SMTP use `smtp.gmail.com`, port `587`, the Gmail address as username and sender, and an App Password as the SMTP password. Store these only in Supabase Auth SMTP settings; never in Vercel variables, the browser, or GitHub.
- Do not enable the separate MailInfra Send Email Hook when using Supabase SMTP; an enabled Send Email Hook replaces SMTP delivery.
- Supabase Edge Function CORS allows the Vercel production domains and `https://xdworkedxd.github.io`.
- Custom SMTP is not represented in this repository. Delivery to ordinary visitors must be verified in Supabase Auth email settings before claiming production-ready mail.

The deployed function requires its existing server-side environment variables and Vault secrets. Their values are intentionally excluded: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, Vault `groq_api_key`, and Vault `ip_salt`.

## Safety notes

- The three public application tables have RLS enabled and no public policies.
- The `forge_*` security-definer RPCs are not executable by `anon` or `authenticated`; the Edge Function calls them with its server-side service role.
- Never put a Supabase service-role/secret key, Groq key, SMTP password, or other server credential in `src/`, GitHub, or browser code.

Last verified source/config snapshot: 2026-12-14.
