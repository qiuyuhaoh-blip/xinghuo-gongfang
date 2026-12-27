[简体中文](../本机采样.md) · **English**

# Test whether your excerpts support an answer

[Handbook](README.md) · [Growth review](growth-review.md) · [Agent guide](agents.md) · [Connect search data](search-connection.md)

Could a model explain how to position a reading lamp using only two passages you supply? Would it select the passage supporting its answer? Use this exercise to find missing evidence before editing a page. The model sees the question and numbered passages. **It performs no public search.** The results cannot establish whether an external AI system discovered, indexed or cited your page.

## Prepare a trusted local service

1. You need a trusted local Ollama service and an installed GGUF text generation model that supports structured outputs. The connector never installs software, downloads weights, starts a server or falls back to the cloud. Avoid untrusted services and proxies.
2. Follow [Ollama's local-only instructions](https://docs.ollama.com/faq). Set `OLLAMA_NO_CLOUD=1` for the **server process** or enable `disable_ollama_cloud` in the server configuration, then restart that service. Setting a variable only in the workbench cannot change an existing server. To leave an existing instance alone, run `OLLAMA_HOST=127.0.0.1:11439 OLLAMA_NO_CLOUD=1 ollama serve` in a separate terminal. Stop that temporary instance with Ctrl+C when done.
3. Only direct connections to `127.0.0.1` are supported. The default port is `11434`. For the temporary instance above, run `export XINGHUO_LOCAL_PORT=11439` in your workbench terminal first. Other ports, remote hosts and redirects are blocked. Never forward these ports to remote services.
4. From the project root, replace `demo:3b` with an [installed model](https://docs.ollama.com/api/tags). The identifier can contain up to 48 letters, digits, dots, hyphens or underscores with an optional tag as in `name:tag`. An omitted tag means `:latest`. Registry paths, namespaces and names containing `cloud` or `remote` are rejected.

```sh
export XINGHUO_LOCAL_MODEL='demo:3b'
node guild.mjs sample-geo --local --confirm --stdin --json <<'JSON'
{
  "url": "https://desk.example/guides/lighting",
  "question": "How should I place a reading lamp to avoid glare?",
  "documents": [
    {"url":"https://desk.example/guides/lighting","text":"Place the lamp to one side and lower the shade until you cannot see the bulb."},
    {"url":"https://desk.example/guides/glare","text":"From your usual seat, check the page and move the shade slightly to avoid reflections."}
  ],
  "repeats": 2
}
JSON
```

`--confirm` means you have reviewed the excerpts and allow this local model to process them. All examples are fictional. For real work, keep a private JSON file outside the repository and run `node guild.mjs sample-geo --local --confirm --stdin --json < input.json` to avoid storing the text in shell history. Keep the output local too. It contains questions, answers and source URLs.

## Review without copying rows

Save the full successful JSON output as `sample-geo.json` in a private review directory. Include `review.json` with at least the same `url` and the cutoff `changedAt`. Run `node guild.mjs review --dir ./data/review --lang en --json` with your directory. The importer verifies the URL, question and local mode before appending observations. In the browser, enter the URL and cutoff, then select just the JSON file and review the preview. Older receipts without a URL need the manual `rows` procedure below after verifying the target page.

## Prepare the materials

| Field | Requirements |
| --- | --- |
| `url` | The target page must be among the supplied documents. Use public HTTPS URLs without credentials, parameters or fragments |
| `question` | A single consistent customer question, 1–450 characters on one line |
| `documents` | 1–6 unique URLs, each with a verified plain `text` excerpt of 1–1,600 characters, up to 6,000 characters in total |
| `repeats` | Number 1 or 2, default 2. The second pass reverses the order and assigns fresh numbers |

Use public facts and preserve units, qualifications and context. Remove links, personal details, contact information, customer records and credentials from the text. Input checks detect only some common patterns. Unrecognized fields are rejected. URLs are used locally to match documents and reconstruct references. The connector never visits those pages.

## Decide what to improve

- Inspect `rows[].answer` first, then check each item in `citations` against the original passage. The model selects document IDs. Only valid IDs map back to supplied URLs. `[]` means the model selected no sources. It cannot grade its own accuracy here.
- If neither run answers the question, check whether the documents contain the necessary facts. If a page is selected only when it appears first, record possible order sensitivity. If an answer misuses a source, keep that observation and mark it incorrect after manual review.
- Use the returned `rows` array as `geo` in a private `review.json`, with the same `url`, `question` and actual change date `changedAt`. Run `node guild.mjs review --stdin --json < review.json`. Collection dates use UTC. Two passes on one day cannot establish before-and-after performance. Identical answers with the same sources on that day are deduplicated.
- Results carry `source=local-corpus`, `usesModel=true`, `mode=local-corpus` and `region=local`. The `engine` identifier includes the model name and a fingerprint derived from the model digest, reference URL set and prompt version. A model or reference set change creates a separate group. Preserve each period's passages and model environment. A fixed seed and temperature cannot guarantee identical text. Measure public search citations separately.

## When collection stops

Before sending the question, the connector checks that [Ollama's service status](https://github.com/ollama/ollama/blob/main/api/client.go) at `GET /api/status` reports `cloud.disabled=true`. It uses `/api/tags` and [`/api/show`](https://docs.ollama.com/api-reference/show-model-details) to check the local model entry, digest, format, architecture and generation capability. The status interface is experimental. A missing endpoint stops collection. These checks rely on a trustworthy service and cannot independently verify all of its network activity.

| Failure | What to check |
| --- | --- |
| `not_configured`, `cloud_unverified` | Check the label, port, service version and cloud-disabled status |
| `model_unavailable` | Verify the installed model reports GGUF metadata and text generation capability |
| `invalid_input`, `unsafe_content` | Check field names, lengths and sensitive data |
| `network`, `timeout`, `aborted` | Check service availability and shorten the excerpts if needed. A run has a 90-second deadline |
| `invalid_response`, `too_large` | Check [structured output support](https://docs.ollama.com/capabilities/structured-outputs) and service responses. Each response is limited to 512 KiB. Invalid references, truncated generations and malformed answers invalidate the entire batch |

Without a compatible model, you can still import manually observed public answers and sources locally. Failed runs produce no substitute observations.
