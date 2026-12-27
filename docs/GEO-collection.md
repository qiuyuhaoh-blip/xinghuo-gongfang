[简体中文](GEO采集.md) · **English**

# Collect GEO answers and review citations

[Handbook](en/README.md) · [Record citations manually](en/record-citations.md) · [Growth review](en/growth-review.md)

**Start with an answer you already have.** Enter the original question and open **Record AI answers**. Import JSON locally or open **Paste an answer or JSON**. Select Google AI Overviews, ChatGPT, Perplexity, Gemini or Copilot and enter the date, region, mode and text. Compare each URL with the provider's source panel. Leave unchecked sources unknown. Choose **Import preview** to review target, same-site and external matches. The preview sends no questions and follows no links.

## Try a fictional answer

Save this synthetic example as `response.json` outside the repository. It demonstrates the format and counting rules only.

1. In the GEO citation or SEO + GEO workflow, return to your own inputs. Enter the exact question `How should I position a reading lamp to reduce glare on a page?` and the target `https://desk.example/lighting`. For the page use the heading `# Reading lamp` and the text `Place the lamp beside the page.`
2. Open **Record AI answers** and choose **Import answer JSON**, or drop the file onto the card. Review each original answer, URL, date and mode. Only **Confirm import** merges the rows. Cancel to keep existing inputs. Repeated imports are skipped. Conflicting IDs or mixed questions block the entire merge.
3. Run the local check. One answer cites the target and `guide.example` appears alongside it once. A result of 1/1 describes this sample only. Read the original answer and cited page before assigning a factual accuracy label.

```json
{
  "object": "response",
  "id": "resp_demo_lamp",
  "model": "gpt-5-mini",
  "created_at": 1767376800,
  "status": "completed",
  "output": [
    {"type": "web_search_call", "status": "completed"},
    {
      "type": "message",
      "role": "assistant",
      "status": "completed",
      "content": [{
        "type": "output_text",
        "text": "Try placing the light beside the page.",
        "annotations": [
          {"type": "url_citation", "url": "https://desk.example/lighting?utm_source=demo#angle"},
          {"type": "url_citation", "url": "https://guide.example/light"}
        ]
      }]
    }
  ]
}
```

## Import from the local command line

Run from the project root. Set `PRIVATE_DIR` to the existing private folder containing the file above.

```bash
node connectors/geo-collect.mjs --list
node connectors/geo-collect.mjs --file "$PRIVATE_DIR/response.json" --prompt lamp-glare > "$PRIVATE_DIR/geo.input.json"
```

The first command lists approved questions without making a request. The second writes `question` and `observations`. Choose an unused destination because redirection overwrites existing files. If you know the exact original question, use standard input and print the result locally instead.

```bash
node connectors/geo-collect.mjs --stdin --question "How should I position a reading lamp to reduce glare on a page?" < "$PRIVATE_DIR/response.json"
```

The same **Import answer JSON** button accepts the converted `geo.input.json` file. To combine runs, group by the exact question, then merge the `observations` arrays for that question, up to 100 rows per batch. Preserve original response IDs to avoid recounting repeated imports. For a before-and-after analysis, put the rows in the `geo` array of a local [Growth review](en/growth-review.md) input with `url`, `question` and `changedAt`. Check the device calendar. Sampling dates after today on the device are rejected.

### Two denominators in one round

- `cited / valid` counts captures. Under the same conditions on the same day, identical IDs count once. Preserve different original IDs for independent online runs. Copies without IDs count once when the text and sources match. Never invent IDs for a single answer.
- `distinctAnswers.cited / distinctAnswers.valid` counts distinct texts after normalizing whitespace, case, common emphasis and numeric footnotes. A text counts as a hit if any of its captures cited the page. `mixed` counts texts whose copies disagree on page citation.
- Suppose nine captures with different IDs repeat the same text and cite the page. One other capture uses different text and omits the page. The two counts are 9/10 and 1/2 in the same round. No decline occurred. Repeated text undermines the assumption of independent samples.
- A recognized redirect such as Gemini’s grounding-api-redirect cannot identify the final page. A panel containing one stays unverified. Confirm the destination locally before rerunning. The app never follows the redirect. When pasting weekly Markdown answers, verify link destinations. URLs inside link labels are excluded.

## How observations are counted

- **Gemini** requires a `modelVersion` and a single complete model response with `finishReason: STOP`. Only web pages referenced by `groundingSupports` count. Unlinked search candidates are ignored. Redirects are shown as supplied. Verify the final destination separately.
- **Perplexity Sonar** requires a model name, a single complete choice and `finish_reason: stop`. A bracketed number in the answer selects the corresponding entry from `citations`. Without numbered references the explicit citation list is used. Missing citations stay unmeasured and `search_results` never count as citations.
- For a Gemini or Sonar response with no timestamp, enter the actual sampling date in the interface or use `--date YYYY-MM-DD`. OpenAI Responses requires `created_at`. Each normalized observation requires `date`. Timestamps determine UTC dates. Conflicting dates block import. Verify each original question, mode and region. For consumer products, copy the answer as text and use the paste option.
- **OpenAI Responses** requires a complete final response with a successful web search. The importer reads the UTC creation date, model, final answer and annotations. It discards reasoning, metadata and search candidates. Inputs are limited to 2 MB, 16,000 characters per answer and 100 source URLs per answer. Recheck stream fragments, refusals, interrupted responses and errors.
- Only `url_citation` entries in `output_text.annotations` count. Links in prose and the search results list alone are insufficient. A complete empty panel records zero citations. Missing or unsupported annotations leave the observation unmeasured. See [OpenAI web search](https://developers.openai.com/api/docs/guides/tools-web-search).
- Provider responses usually omit the original input. Supply the exact original question when importing offline. The importer cannot independently verify the pairing. The default region label `provider-default` describes the service configuration and makes no country claim. Add a label such as `--region GB` offline only when you have verified the collection conditions.
- Matching ignores fragments and known tracking parameters such as `utm_*`, `gclid` and `fbclid`. It retains `variant`, `size`, `ref`, unknown parameters, duplicate keys and their order. A different product variant is a separate page. Redirects, subdomains and trailing slashes are not assumed equivalent.
- Each external host counts once per answer. The top five are ranked by how often they appear without the target. Check co-citation counts and original row numbers. Identify merchants, publishers and reference sites before treating a source as a competitor. If a source covers a size constraint missing from your page, verify the evidence before editing and retesting.
- Compare like questions, engines, models, modes, regions and dates separately. If a group has fewer than 10 valid answers or contains repeated answer text, inspect the records and counts. The interval is `null`. For other groups the 95% Wilson interval assumes independent binomial observations. Model answers may be correlated even above this threshold. No estimate establishes platform-wide share or order attribution.

## Try your own question locally

Preview runs offline, needs no API key and generates no answer. In `$PRIVATE_DIR` outside the repository, create `generic-question.json` with a value such as `{"question":"How do I choose a comfortable folding chair?"}`. The only other field allowed is `model`. It defaults to `gpt-5-mini` and also accepts `gpt-5`. The earlier `--question` flag only labels an existing answer with its original question.

- Use a UTF-8 file of up to 4096 bytes. Write one question of 5–300 UTF-16 code units on a single line with no surrounding spaces. End with `?` or `？`.
- Keep the wording generic. The filter rejects digits, periods, URLs and some capitalized words or acronyms such as `USB`. It cannot recognize every name or brand. Remove brands, URLs, personal details and business data yourself.

```bash
node connectors/geo-collect.mjs --preview --stdin < "$PRIVATE_DIR/generic-question.json"
```

Verify `network: false` and review the destination, question and model in `preview`. Stop here to try the feature without sending anything.

## Optional one-time online collection

**Each option below makes a real request to OpenAI and may incur a charge. Review the content, destination and cost before choosing one option.** Use a trusted local secret manager to supply `OPENAI_API_KEY` to this process. Keep the key out of scripts, command arguments, tickets, chats and the repository.

**Custom question** — Replace `CONFIRMATION` with the preview’s `confirmation` value. This digest identifies the exact request and repeats for identical content. Approve each send separately. Run preview again after changing the question or model. Never chain preview and sending automatically.

```bash
node connectors/geo-collect.mjs --fetch --stdin --confirm-send CONFIRMATION < "$PRIVATE_DIR/generic-question.json"
```

**Built-in question** — Run `--list` first to inspect the complete questions. Both IDs must match the same listed question.

```bash
node connectors/geo-collect.mjs --fetch --prompt lamp-glare --confirm-send lamp-glare
```

- The fixed [OpenAI Responses endpoint](https://developers.openai.com/api/reference/resources/responses/methods/create) uses `store: false` and requires web search with at most one tool call. The provider still processes the request. The client follows no redirects, performs no automatic retries and creates no schedules. If the request fails, check service records and billing before trying again.
- Output goes to standard output only. Keep original answers and source URLs outside the repository. Even a generic question can return third-party names, links and other sensitive material. Do not publish those files. This sample measures one API and set of conditions. It cannot establish citations in a different consumer product.
