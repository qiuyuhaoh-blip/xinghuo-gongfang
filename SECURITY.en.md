[简体中文](SECURITY.md) · **English**

# Privacy and security

[Project home](README.en.md) · [User guide](docs/en/README.md) · [Contributing](CONTRIBUTING.en.md)

Xinghuo Gongfang is designed for one person on a trusted computer. Keep the local service off the public internet. Other processes on the same computer can reach it. Browser session checks cannot isolate it from those processes.

- **Search workflows.** Inputs and comparisons stay in the current tab until you refresh. The browser stores the language preference. Translations ship with the app. JSON, Markdown and clipboard content may contain original text, URLs, queries and excerpts.
- **Saved tasks.** The service stores drafts and jobs in `data/guild.sqlite` or the directory configured through `GUILD_DATA`. Archiving changes what appears in the task list. The original material remains on disk. Stop the service before managing saved data. Browser storage holds preferences and favorites.
- **Public page access.** Page fetching is disabled by default. With `GUILD_PAGE_HOST` configured, a single skill can fetch a public HTTPS page on the approved host when requested. The workbench does not automatically crawl the site.
- **Model tasks.** A Codex task sends selected inputs, goals and method instructions to the configured account. Optional local manuals may be included. Remove secrets, personal data and unrelated material first. Use only trusted external scripts.
- **Sharing a build.** Use a clean checkout or a bundle built from the project's runtime file list. Keep databases, downloads, logs, private screenshots, local reports and account settings out of any public archive. Reusing a local data directory or browser profile can restore existing settings.

## Check staged files before pushing

From a Git checkout, run `node tools/check-public.mjs`. It checks the Git index for common personal paths, email addresses, credential patterns, local exports and screenshot metadata. Review screenshots visually, inspect changes to tracked fixtures, and check history and attachments separately.

To check for project-specific terms locally, create a private file **outside the repository** with one term per line. Feed it to the checker through standard input. For example, in a macOS or Linux shell, use the following command.

```sh
node tools/check-public.mjs --terms-stdin < ../private-terms.txt
```

Keep the list out of Git and public tests. The checker reports a category and a position in `git ls-files` order. Run it locally before pushing. A CI check only runs after the upload and cannot retract exposed data.

## Report a problem

Never attach credentials, actual reports, user data or identifying screenshots to a public issue. For a security issue, use private reporting if it is enabled. Otherwise, ask publicly for a private contact channel without disclosing sensitive details.
