# Forge

Source backup of the Forge coding assistant website and its Supabase Edge Function.

- `src/` contains the 14 frontend files copied from the Vercel production deployment. In Vercel, set the Root Directory to `src` if you later choose to deploy this repository.
- `supabase/functions/forge/index.ts` contains the existing Edge Function source.
- `supabase/schema-snapshot.sql` is a read-only reconstructed snapshot of the current database table and RPC definitions, not the original migration files.
- `supabase/config-snapshot.json` contains non-secret runtime settings only.

No Vercel settings, domains, deployments, Supabase database rows, Supabase settings, or secrets were changed or copied. This repository is not connected to Vercel and does not trigger deployments.

The Edge Function requires its existing server-side environment variables and Vault secrets to run. Their values are intentionally excluded: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, Vault `groq_api_key`, and Vault `ip_salt`.

Original Vercel project: `forge-helper`. Original Supabase project ref: `edhinngbbchkiipoypah`.
