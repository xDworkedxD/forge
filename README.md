<p align="center">
  <a href="README.ru.md">Русский</a> · <b>English</b>
</p>

<p align="center">
  <img src="docs/readme/cover.svg" alt="Forge — illustrated cover artwork for the AI coding companion" width="100%">
</p>

<p align="center">
  <strong>An AI coding companion with a built-in code runner.</strong><br>
  Solve tasks, understand unfamiliar code, find bugs and run programs — in one browser workspace.
</p>

<table align="center">
  <tr>
    <td align="center" width="25%"><h2>9</h2>AI modes</td>
    <td align="center" width="25%"><h2>8</h2>programming languages</td>
    <td align="center" width="25%"><h2>0</h2>personal API keys required for Forge Free</td>
    <td align="center" width="25%"><h2>1</h2>browser workspace</td>
  </tr>
</table>

<p align="center">
  <a href="https://forge-helper-gamma.vercel.app/"><img alt="Open Forge" src="https://img.shields.io/badge/Open_Forge-8B5CF6?style=for-the-badge&logo=googlechrome&logoColor=white"></a>
  <a href="https://github.com/xDworkedxD/forge"><img alt="View source" src="https://img.shields.io/badge/Source_code-23212E?style=for-the-badge&logo=github&logoColor=white"></a>
</p>

<p align="center">
  <a href="https://github.com/xDworkedxD/forge/actions/workflows/validate.yml"><img alt="Validation workflow" src="https://img.shields.io/github/actions/workflow/status/xDworkedxD/forge/validate.yml?branch=main&label=checks"></a>
  <a href="https://github.com/xDworkedxD/forge/commits/main"><img alt="Latest changes" src="https://img.shields.io/github/last-commit/xDworkedxD/forge/main?label=updated"></a>
  <img alt="Free mode without a personal key" src="https://img.shields.io/badge/Forge_Free-no_personal_key_required-5B4BC4">
</p>

> [!IMPORTANT]
> Forge is a live web application, not a downloadable desktop program. The interface is currently in Russian. Open the production site to use it; no installation is needed.

> [!NOTE]
> The cover above is an illustration, not a live screenshot. The current interface is available at [forge-helper-gamma.vercel.app](https://forge-helper-gamma.vercel.app/).

## What Forge does

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>Think with AI</h3>
      Solve programming tasks, explain code, find bugs, optimize solutions, generate tests, get hints, review code, translate between languages and add comments.
    </td>
    <td width="33%" valign="top">
      <h3>Run code</h3>
      Edit generated code, provide standard input, compile and run it online, then inspect output, compiler errors, exit status and execution time.
    </td>
    <td width="33%" valign="top">
      <h3>Choose how to connect</h3>
      Use Forge Free without your own API key, or connect Groq, Google Gemini, OpenRouter, OpenAI or another OpenAI-compatible provider.
    </td>
  </tr>
</table>

## The workspace

### Nine AI modes

| Mode | What it is for |
|---|---|
| Solve a task | Build a complete solution and explain the idea |
| Explain code | Understand code step by step |
| Find a bug | Identify errors and provide a corrected version |
| Optimize | Improve speed and readability |
| Write tests | Cover normal, edge and heavy cases |
| Hint | Get progressive hints without the full solution |
| Code review | Review correctness, security and performance |
| Translate code | Port code to another supported language |
| Comments | Add comments and documentation |

### Eight languages

C++, Python, Java, C, JavaScript, C#, Go and Rust.

The standalone sandbox lets you write and execute code without sending an AI request. The runner is powered by the external [Wandbox](https://wandbox.org/) service.

## Get started

1. Open **[Forge](https://forge-helper-gamma.vercel.app/)**.
2. Enter a task or paste your code.
3. Pick an AI mode and a programming language.
4. Send the request. You can edit, copy or run code from the response.
5. Use the sandbox when you only need to compile and run code.

Forge Free is available without a personal API key. Registration gives a higher configured allowance. Limits and service availability can change.

## How requests flow

| Feature | What happens |
|---|---|
| Forge Free | The browser sends the conversation to the Supabase Edge Function. It checks identity, rate limits and token quotas, then forwards the request to Groq. |
| Personal provider | The browser calls the provider you selected directly. The key is not sent to Forge's backend. |
| Authentication | Supabase Auth handles accounts and email confirmation. Cloudflare Turnstile is integrated with sign-up and password login. |
| Abuse protection | The free service checks device, IP and global usage; sign-up has separate IP, network and global rate limits. |
| Code execution | Code and standard input are sent to Wandbox for compilation and execution. |

## Privacy and security

- Conversation history and response cache are stored in the browser, not in a Forge conversation database.
- Personal provider keys are kept in browser storage; session-only storage is the default.
- Forge Free prompts are sent through Supabase to Groq. Personal-provider prompts go directly from the browser to the chosen provider.
- Code submitted to the runner is sent to Wandbox.
- The **Share** action encodes the current conversation into the URL fragment. Anyone receiving that link can view the shared conversation; do not share private material.
- Never paste passwords, API keys, access tokens or confidential source code into prompts.

Read the [Privacy Notes](PRIVACY.md) and [Security Policy](SECURITY.md) for more detail.

## Development

Forge is a static HTML, CSS and JavaScript application. There is no frontend framework, package installation or build step.

~~~bash
python -m http.server 8000 --directory src
~~~

Open [http://localhost:8000](http://localhost:8000) for a frontend preview. Authentication, Turnstile and Forge Free requests require the configured production origins; do not remove origin checks to make local testing work.

The validation workflow checks JavaScript syntax and key authentication, CAPTCHA, OTP, quota-reservation and retired-integration safeguards.

## Project structure

~~~text
src/                         Static browser application
supabase/functions/forge/    Forge Free, authentication entry point and quotas
supabase/functions/send-email/
                             Retired 410 endpoint; not used for Auth email delivery
supabase/migrations/         Database changes tracked in this repository
supabase/schema-snapshot.sql Reconstructed database and RPC snapshot
supabase/config-snapshot.json
                             Dated, non-secret live configuration snapshot
docs/ARCHITECTURE.md         Architecture and operational notes
docs/readme/cover.svg        README cover illustration
.github/workflows/           Validation workflow
~~~

## Deployment

- **Production:** [forge-helper-gamma.vercel.app](https://forge-helper-gamma.vercel.app/)
- **Hosting:** the Vercel project is connected to this repository's <code>main</code> branch.
- **Backend:** Supabase project <code>forge-auth</code> hosts the database, Auth and the Forge Free Edge Function.

GitHub Pages is not part of the current deployment. The unused Pages workflow has been removed.

## Feedback

Report bugs and request features in [GitHub Issues](https://github.com/xDworkedxD/forge/issues).

## License

This repository currently has no <code>LICENSE</code> file. No license for reuse or redistribution has been declared.
