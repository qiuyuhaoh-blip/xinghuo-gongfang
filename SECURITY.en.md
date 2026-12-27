[简体中文](SECURITY.md) · **English**

# Privacy and security

## Local data and optional connections

When you approve a read, the standard edition sends the selected dates, resource and filters to that provider. GSC and GA4 use separate Google read-only grants. The local service holds Shopify and Bing credentials entered in settings in memory for up to 30 minutes. Disconnect to clear the session. This does not revoke provider keys or clear environment variables. A local key generates source identifiers. Keep keys, reports, JSON with queries and URLs, and backups outside the repository.

Tab drafts are off by default. If enabled, inputs including accepted answers can be restored for up to 12 hours. Clear drafts on shared devices. GEO imports and previews run locally. Explicitly running `geo-collect --fetch` sends the approved question, model and search settings to OpenAI and can incur charges. Keep brands, personal details and business data out of prompts.

[Project home](README.en.md) · [User guide](docs/en/README.md) · [Contributing](CONTRIBUTING.en.md)

Xinghuo Gongfang is designed for one person on a trusted computer. Keep the local service off the public internet. Other processes on the same computer can reach it. Browser session checks cannot isolate it from those processes.

- **Browser data.** Refreshing clears search forms and full reports. The browser stores the language choice. Saving a baseline retains up to eight records, which can include URL, workflow, date, page counts, focus query, comparison filters and session metrics. Page and answer text stay out of the baseline. Delete entries individually in the baseline list. Clear downloaded files and clipboard contents separately.
- **Saved tasks.** The service stores drafts and jobs in `data/guild.sqlite` or the directory configured through `GUILD_DATA`. Archiving changes what appears in the task list. The original material remains on disk. Stop the service before managing saved data. Browser storage holds preferences and favorites.
- **Public pages.** Selecting **Check public pages** in the standard edition or running `audit --fetch` triggers DNS resolution and requests to the site’s `robots.txt` and public HTTPS pages. The site can see the requesting IP, paths and headers. The checker sends no browser cookies, login credentials, imported reports or AI answers. It limits redirects to the same origin and bounds link depth, requests, response sizes and time. Check only authorized sites. Keep sensitive data out of paths. The single-card reader uses the separate [`GUILD_PAGE_HOST` setting](docs/en/library.md).
- **Local files.** The standalone `xinghuo-offline.html` provides search workflows without network access or model submission. CSV and TSV imports are parsed locally. Column allowlists and content checks cannot guarantee redaction. Keep aggregate rows only. Remove personal data, hidden columns, customer records and credentials. Reports can contain source text, URLs, queries and excerpts. Review them before copying, sharing or passing them to an AI service.
- **Model tasks.** A Codex task sends selected inputs, goals and method instructions to the configured account. Optional local manuals may be included. Remove secrets, personal data and unrelated material first. Use only trusted external scripts.
- **Sharing a build.** Use a clean checkout or a bundle built from the project's runtime file list. Keep databases, downloads, logs, private screenshots, local reports and account settings out of any public archive. Reusing a local data directory or browser profile can restore existing settings.

## Growth review data

`review` reads the supplied input or named files in a dedicated directory. Reloading clears the editor. **Add to review list** explicitly stores the public URL, cutoff, check states and completion flag locally. Each of the 12 entries can be removed, or the whole list cleared. Avoid saving on shared devices. Review and redact `geo.observations.json` before downloading it, as it contains questions, answer text and source URLs. Outputs can include URLs, group labels, the original question and metrics. Store inputs, results and follow-up tasks outside the checkout. Exclude customer identifiers, individual orders and secrets.

Search Console ZIPs are parsed in local memory. Overview and comparison downloads still contain URLs and metrics. Keep them outside the checkout. The desktop client JSON stays in the local data folder. Signing in and listing available properties contact Google with a read-only scope. The access token stays in server memory. Switching properties, disconnecting or reaching expiry cancels pending requests. Closing a tab leaves the server running. Disconnect after use.

Optional [read-only sync](docs/en/search-connection.md) sends credentials, property and filters to Google to request date coverage and page aggregates. [Online inspection](docs/en/inspection.md) sends credentials, property and one URL to Google. Imported coverage lists stay local. The browser never receives the token. [Local sampling](docs/en/local-sample.md) requires a separate explicit command. It sends the question and excerpts to an allowed loopback port after verifying that the service reports cloud access disabled. Use a trusted local service, check its logs and retention and keep private data out. Neither connector is included in the offline HTML.

## Check staged files before pushing

From a Git checkout, run `node tools/check-public.mjs`. It checks the Git index for common personal paths, email addresses, credential patterns, local exports and screenshot metadata. Review screenshots visually, inspect changes to tracked fixtures, and check history and attachments separately.

To check for project-specific terms locally, create a private file **outside the repository** with one term per line. Feed it to the checker through standard input. For example, in a macOS or Linux shell, use the following command.

```sh
node tools/check-public.mjs --terms-stdin < ../private-terms.txt
```

Keep the list out of Git and public tests. The checker reports a category and a position in `git ls-files` order. Run it locally before pushing. A CI check only runs after the upload and cannot retract exposed data.

## Report a problem

Never attach credentials, actual reports, user data or identifying screenshots to a public issue. For a security issue, use private reporting if it is enabled. Otherwise, ask publicly for a private contact channel without disclosing sensitive details.
