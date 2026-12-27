[简体中文](GEO采集.md) · **English**

# Collect GEO answers and review citations

[Handbook](en/README.md) · [Record citations manually](en/record-citations.md) · [Growth review](en/growth-review.md)

**Start with an answer you already have.** For plain chat text, use manual entry and verify the source panel before counting it. The importer below accepts a complete OpenAI Responses API web search response. It runs offline by default and never fetches cited pages.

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

The same **Import answer JSON** button accepts the converted `geo.input.json` file. To combine runs, group by the exact question, then merge the `observations` arrays for that question, up to 100 rows per batch. Preserve original response IDs to avoid recounting repeated imports. For a before-and-after analysis, put the rows in the `geo` array of a local [Growth review](en/growth-review.md) input with `url`, `question` and `changedAt`. Growth review counts identical answers and citations once per day under the same conditions.

## How observations are counted

- Use a complete final response with a successful web search. The importer reads the UTC creation date, model, final answer and annotations. It discards reasoning, metadata and search candidates. Inputs are limited to 2 MB, 16,000 characters per answer and 100 source URLs per answer. Recheck stream fragments, refusals, interrupted responses and errors.
- Only `url_citation` entries in `output_text.annotations` count. Links in prose and the search results list alone are insufficient. A complete empty panel records zero citations. Missing or unsupported annotations leave the observation unmeasured. See [OpenAI web search](https://developers.openai.com/api/docs/guides/tools-web-search).
- Provider responses usually omit the original input. Supply the exact original question when importing offline. The importer cannot independently verify the pairing. The default region label `provider-default` describes the service configuration and makes no country claim. Add a label such as `--region GB` offline only when you have verified the collection conditions.
- Matching ignores fragments and known tracking parameters such as `utm_*`, `gclid` and `fbclid`. It retains `variant`, `size`, `ref`, unknown parameters, duplicate keys and their order. A different product variant is a separate page. Redirects, subdomains and trailing slashes are not assumed equivalent.
- Each external host counts once per answer. The top five are ranked by how often they appear without the target. Check co-citation counts and original row numbers. Identify merchants, publishers and reference sites before treating a source as a competitor. If a source covers a size constraint missing from your page, verify the evidence before editing and retesting.
- Compare like questions, engines, models, modes, regions and dates separately. A group below 10 valid answers gets a small-sample reminder. Ten is an operational threshold. The 95% Wilson interval assumes independent binomial observations. Model answers can be correlated. A result of 1/1 gives a reference range of about 20.7%–100%. This cannot establish platform-wide share or order attribution.

## Optional one-time online collection

**Run only after reviewing the question, destination and potential API charges.** Inspect the questions with `--list`. Use a trusted local secret manager to supply `OPENAI_API_KEY` to this process. Keep the value out of scripts, command arguments, tickets, chats and the repository. The following command makes one real request to OpenAI.

```bash
node connectors/geo-collect.mjs --fetch --prompt lamp-glare --confirm-send lamp-glare
```

- The two IDs must match and appear on the built-in list. Custom questions are for local imports only. Online collection rejects URLs, brand names, regions, order data, files and other free-form arguments. It reads no merchant settings and sends only the selected built-in question and fixed model and search settings. Credentials go in the authorization header.
- The fixed [OpenAI Responses endpoint](https://developers.openai.com/api/reference/resources/responses/methods/create) uses `store: false` and requires web search with at most one tool call. The provider still processes the request. The client follows no redirects, performs no automatic retries and creates no schedules. If the request fails, check service records and billing before trying again.
- Output goes to standard output only. Keep original answers and source URLs outside the repository. Even a generic question can return third-party names, links and other sensitive material. Do not publish those files. This sample measures one API and set of conditions. It cannot establish citations in a different consumer product.
