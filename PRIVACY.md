# Privacy Notes

Last reviewed: 2026-12-15. These notes describe the current implementation in this repository. They are not a statement about the retention policies of third-party providers.

## Data stored by Forge

- Supabase Auth stores account information needed for sign-in, including the email address and password verifier.
- Supabase PostgreSQL stores token-usage counters, daily dates, and pseudonymous device/IP identifiers used for quotas and abuse prevention.
- Forge does not define a server-side conversation-history table.
- The browser stores up to 25 recent conversations, a local response cache, usage estimates and settings.
- Personal API keys are stored in browser storage. Session-only storage is the default; a visitor can opt into persistent browser storage.

## Where data is sent

| Feature | Data path |
|---|---|
| Forge Free | Browser → Supabase Edge Function → Groq |
| Personal provider | Browser → the provider selected in Settings |
| Code runner | Browser → Wandbox |
| Authentication challenge | Browser → Cloudflare Turnstile → Supabase Auth |
| Account email | Supabase Auth → the mail transport configured for the Supabase project |

The repository does not send authentication emails directly. The old custom email endpoint is retired and returns HTTP 410.

## Sharing conversations

The Share action encodes the current conversation, selected mode and language into the URL fragment. The fragment is not uploaded to Forge's database, but anyone who receives the link can open it and read the encoded conversation. Only share content that is appropriate for the recipient.

## What Forge does not promise

Forge does not control how long Groq, a personal AI provider, Wandbox, Cloudflare or Supabase retain data processed by their services. Review each provider's current privacy and retention terms before sending sensitive content.

## Practical guidance

Do not submit passwords, access tokens, API keys, private source code or personal information that is not needed for the programming task. Clear browser history and site data when using a shared device.
