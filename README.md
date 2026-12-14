# Forge

**A browser-based AI coding assistant with a built-in code runner and a free mode that does not require your own API key.**

[![Validation](https://github.com/xDworkedxD/forge/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/xDworkedxD/forge/actions/workflows/validate.yml)
[![GitHub Pages](https://github.com/xDworkedxD/forge/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/xDworkedxD/forge/actions/workflows/pages.yml)

**[Open Forge](https://forge-helper-gamma.vercel.app/)** · [Architecture and technical notes](docs/ARCHITECTURE.md)

Forge helps with programming tasks in a Russian-language interface. It can explain, review, debug and improve code, generate tests and hints, translate between languages, and add documentation. You can also edit and run code on the site.

## Features

- **Nine AI modes:** solve a task, explain code, find bugs, optimize, write tests, give hints, review code, translate code, and add comments.
- **Eight languages:** C++, Python, Java, C, JavaScript, C#, Go and Rust.
- **Online code runner:** edit generated code, provide standard input, run it, and inspect output and errors.
- **Standalone sandbox:** write and run code without first asking the AI.
- **Free AI mode:** use the built-in Forge Free service without entering a personal API key.
- **Bring your own provider:** configure Groq, Google Gemini, OpenRouter, OpenAI or another OpenAI-compatible endpoint.
- **Token-saving tools:** request estimates, response limits, optional context reduction and a local response cache.
- **Conversation history:** up to 25 recent conversations, stored in the browser.

## Try it

1. Open **[Forge](https://forge-helper-gamma.vercel.app/)**.
2. Enter a programming task or paste code.
3. Choose a mode and programming language.
4. Send the request. You can run, edit or copy the generated code from the response.

Forge Free is available to guests; registration provides a higher configured daily allowance. Quotas and service availability may change.

To use a personal AI provider, open **Settings**, choose a provider, and enter its API key. In this mode, requests are sent directly from your browser to that provider. The key is kept in the current browser session by default; the setting can be changed to save it in browser storage.

## How it works

| Part | Service | Responsibility |
| --- | --- | --- |
| Static website | Vercel production / optional GitHub Pages | Serves the HTML, CSS and JavaScript frontend |
| Forge Free | Supabase Edge Function + Groq | Handles free-tier requests, quotas and model calls |
| Accounts and usage | Supabase Auth + PostgreSQL | Registration, sessions and usage counters |
| Code execution | Wandbox | Compiles and runs submitted programs |
| Bot protection | Cloudflare Turnstile | Protects login and registration forms |

The browser-based personal-key mode bypasses the Forge Free proxy and calls the selected AI provider directly.

## Run a local preview

Forge is a static HTML/CSS/JavaScript application. There is no frontend build step or package installation.

From the repository root, serve the `src/` directory:

```bash
python -m http.server 8000 --directory src
```

Then open [http://localhost:8000](http://localhost:8000).

This starts a **frontend preview**. The production Supabase Edge Function only allows configured origins, so AI, authentication and Turnstile flows will not work from localhost until a development origin and matching Auth/Turnstile settings are configured. Do not remove the production origin checks to make local testing work.

## Repository layout

```text
src/                         Static frontend (15 files)
supabase/functions/forge/    Forge Free, quotas and signup Edge Function
supabase/functions/send-email/
                             Supabase Auth email-hook handler
supabase/schema-snapshot.sql Reconstructed database/RPC snapshot
supabase/config-snapshot.json
                             Dated, non-secret configuration snapshot
supabase/migration-history.json
                             Observed migration metadata
.github/workflows/           Validation and GitHub Pages workflows
docs/ARCHITECTURE.md         Detailed architecture and operational notes
```

## Deployment

- **Vercel:** the `main` branch is connected to the `forge-helper` Vercel project. Pushes to `main` trigger production deployments at [forge-helper-gamma.vercel.app](https://forge-helper-gamma.vercel.app/).
- **GitHub Pages (not yet enabled):** `.github/workflows/pages.yml` is prepared to publish `src/`, but the repository's Pages site is not currently enabled. To activate it, open **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**, then run the workflow from the Actions tab. The expected address is `https://xdworkedxd.github.io/forge/`.
- **Validation:** `.github/workflows/validate.yml` checks frontend JavaScript syntax and key authentication, CAPTCHA, OTP and deployment safeguards.

## Security and data

- Forge Free requests go through the Supabase Edge Function and are forwarded to Groq. Personal-provider requests go directly from the browser to the selected provider.
- The conversation history, response cache and personal-provider settings are stored in the visitor's browser. The repository does not include server-side conversation history.
- Code submitted to the runner is sent to the external Wandbox service for compilation and execution.
- Never commit service-role keys, model-provider keys, email-provider credentials, hook secrets or other server credentials. Server secrets belong in the hosting provider's secret storage or Supabase Vault.
- AI-generated code can be incorrect or unsafe. Review it before using it in a real project, and do not submit passwords, API keys or other confidential data.

See [Architecture and technical notes](docs/ARCHITECTURE.md) for request flows, authentication, quotas, database access and deployment details.

## Feedback

For bugs and feature requests, use [GitHub Issues](https://github.com/xDworkedxD/forge/issues).

## License

There is currently no `LICENSE` file in this repository, so no reuse or redistribution license has been declared.
