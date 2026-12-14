# Forge

Forge is a static web coding assistant with a Supabase-backed free tier.

## Source layout

- `src/` — 14 frontend files: the HTML entrypoint, styles, UI logic, sandbox, free-tier client and visual effects.
- `supabase/functions/forge/index.ts` — source backup of the active Supabase Edge Function.
- `supabase/schema-snapshot.sql` — reconstructed schema/RPC snapshot; it is not the original migration history.
- `supabase/config-snapshot.json` — non-secret live quota and model configuration snapshot.

## Hosting

- Production website: https://forge-helper-gamma.vercel.app/
- Vercel project: `forge-helper`
- GitHub repository: https://github.com/xDworkedxD/forge
- Supabase project ref: `edhinngbbchkiipoypah`

The existing Vercel project is manually deployed and is **not linked to this GitHub repository**. A push to GitHub therefore does not automatically publish to Vercel. Do not reconnect or replace the existing Vercel project without first checking its Root Directory and testing a separate Preview deployment.

The frontend files live in `src/`. A Vercel project created from this repository should use `src` as its Root Directory. The production domain must not be moved until a Preview deployment has been checked.

## Free tier and authentication

- The frontend uses the public Supabase publishable key only.
- Model credentials and the IP-hash salt are held in Supabase Vault; they are not stored in this repository.
- The Edge Function uses the service-role credential only on the server.
- Guest, per-IP, global and per-minute limits are stored in `public.forge_config`.
- Registration uses Supabase Auth `signUp`; email confirmation depends on the project's Auth setting.
- The signup confirmation redirect is the production Vercel URL. That URL must be allowed in Supabase Auth URL Configuration.
- Custom SMTP is not represented in this repository. Delivery must be verified in the Supabase Auth email settings before claiming production-ready mail.

The deployed function requires its existing server-side environment variables and Vault secrets. Their values are intentionally excluded: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, Vault `groq_api_key`, and Vault `ip_salt`.

## Safety notes

- The three public application tables have RLS enabled and no public policies.
- The `forge_*` security-definer RPCs are not executable by `anon` or `authenticated`; the Edge Function calls them with its server-side service role.
- Never put a Supabase service-role/secret key, Groq key, SMTP password, or other server credential in `src/`, GitHub, or browser code.

Last verified source/config snapshot: 2026-12-14.
