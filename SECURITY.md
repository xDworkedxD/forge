# Security Policy

## Scope

This policy covers the Forge source repository and the production web application at https://forge-helper-gamma.vercel.app/.

## Security controls

- Cloudflare Turnstile is integrated with Supabase Auth sign-up and password login.
- The Forge Free Edge Function applies per-device, per-IP, per-network, per-minute and global usage limits.
- Server credentials and the IP-hashing salt are kept in Supabase server-side secrets/Vault, not in the frontend.
- Public access to the application quota/configuration tables is revoked; server-side RPC functions are restricted to the service role.
- The production website is served with a restrictive Content Security Policy and standard browser security headers.

## Reporting a vulnerability

Please do not publish exploit details, credentials, personal data or unpatched vulnerabilities in a public issue.

Use GitHub's private vulnerability reporting for this repository when it is available. If it is not available, contact the maintainer through the GitHub profile and include:
- the affected component or URL;
- the security impact;
- concise reproduction steps;
- any relevant request or response identifiers, with secrets removed.

Please allow time for the issue to be investigated before making technical details public.

## Current hardening notes

The Supabase security advisor currently reports that leaked-password protection is disabled. This is separate from CAPTCHA and rate limiting and should be enabled in the Supabase Auth dashboard. The advisor also reports RLS enabled without policies on the three application tables; direct access is revoked for public roles and the tables are intended to be accessed by the service role only.
