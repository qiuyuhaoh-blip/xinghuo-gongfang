[简体中文](../记录引用.md) · **English**

# Record AI answers and citations

Use [Growth review](./growth-review.md) to see whether an AI answer to a buyer’s question cited your page. You can enter one answer at a time without preparing a spreadsheet. The card works in the browser and in the offline edition. It never queries an engine, follows source links or saves answers in the background.

## Record a first answer

1. In **Growth review**, enter the target URL and **Cutoff date**. For a page update, use the date it took effect. Record observations from before or after that day. The cutoff day is excluded.
2. Open **Fixed question** and paste the exact question the buyer asked. The optional **Brand term** lets you count answers mentioning the brand without citing the page.
3. Open **Record AI answers**. Check the observation date, then enter the actual engine, region and mode. Include the model version in the engine name if known. Use consistent names across rounds. Changing any of these conditions creates a separate group.
4. Paste one original answer with private details removed. Open its source panel and choose a state below. If the answer text contains links, still check the panel to identify the cited sources.
5. **Fact check** defaults to **Unverified**. Choose **Correct** or **Incorrect** only after checking the evidence. Select **Add answer** and check the count. Expand a record to inspect its answer and sources. For the next entry, the date, engine, region and mode remain in place. Source and fact-check states reset.

| Source panel choice | When to use it | File value for `citations` |
| --- | --- | --- |
| Sources not checked | You have not seen the panel or cannot establish its contents | `null`, excluded from the citation denominator |
| Checked, no sources | You checked the panel and confirmed it was empty | `[]`, counts as one valid observation |
| Checked, sources listed | Paste all full URLs shown in the panel, one per line, including other sites | An array of URLs, at most one target hit per answer |

To correct a mistake, expand the record and verify its number and text. Use **Remove** on that row and add the corrected observation. Copying the same answer and sources on the same day under identical conditions cannot increase the sample size. To switch pages or questions, download the current observations and clear the inputs first.

## Save and resume

- **Keep the observations.** Review every answer, URL, question and brand term. Remove names, contact information, customer records and URLs containing identity or access details. Check the confirmation box and select **Download observations for this question**. Each download needs fresh confirmation. Keep `geo.observations.json` in a private directory outside the repository. It contains source text and URLs. The confirmation box does not redact them for you.
- **Resume sampling.** In **Growth review**, use **Choose files** to select the observation JSON on its own. Inspect the preview, choose **Confirm import**, then **Back to editing** and add the new round. A single JSON import replaces the current inputs. The file contains only this question’s observations and settings, so keep search and sales reports separately.
- **Read the results.** Choose **Start review** and expand **GEO citations**. A single round retains the measured counts. Once both periods are available, compare each group’s latest sampling date on each side of the cutoff. Check any missing source information. **Result JSON** is an analysis output. Use the observation file to resume data entry.

## Check a fictional example

Save the following demonstration as `geo.observations.json` and import it as described above. The example target is marked as sample data. Use your own observations for a real review.

```json
{
  "url": "https://desk.example/guides/lighting",
  "changedAt": "2026-02-01",
  "question": "How do I position a reading lamp?",
  "brand": "Birch Books",
  "geo": [
    {
      "question": "How do I position a reading lamp?",
      "engine": "Demo",
      "region": "GB",
      "mode": "Search",
      "date": "2026-01-25",
      "answer": "Birch Books suggests checking glare.",
      "correct": null,
      "citations": []
    },
    {
      "question": "How do I position a reading lamp?",
      "engine": "Demo",
      "region": "GB",
      "mode": "Search",
      "date": "2026-02-12",
      "answer": "Check the lamp from your reading position.",
      "correct": null,
      "citations": [
        "https://desk.example/guides/lighting#desk"
      ]
    }
  ]
}
```

You can also run this from the project root.

```sh
node guild.mjs review --stdin --json < geo.observations.json
```

The group should show 0/1 → 1/1 target citations. The first answer only mentioned the brand. The second cited the page with a `#desk` fragment. Both answers still need fact-checking. One observation per period cannot establish a platform-wide citation rate or sales lift. Verify that the source supports the claim and repeat on several days. Keep `local-corpus` observations from [local sampling](./local-sample.md) separate. They only show how the model used the supplied material.
