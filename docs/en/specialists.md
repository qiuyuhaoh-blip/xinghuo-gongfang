[简体中文](../专项检查.md) · **English**

# Check canonical targets, product fields and language links from source

In the standard edition, open **Skills**, choose a card below and select **Use on its own**. Clear the example and paste source you are allowed to inspect into **Input materials**. Choose **Local quick check**. Keep the tags intact and skip **Extract text**. The checks read the supplied material without opening links. All examples are fictional.

## Technical SEO

Use `https://books.example/guide` as the target URL and paste this HTML.

```html
<html><head>
  <link rel="canonical" href="/guide">
  <link rel="canonical" href="https://books.example/archive">
  <meta name="robots" content="noindex,follow">
</head><body><p>Reading guide</p></body></html>
```

Expect two distinct canonical targets and an indexing restriction. Change the second URL to `https://books.example/guide#intro` and rerun. The two tags now resolve to the same target. Check the template for duplicate output. Relative URLs are resolved against the page URL and its base tag. Unresolved relative links are counted separately. Check indexing intent before editing. HTTP status, response headers, redirects, rendering and actual indexing require separate verification.

## Structured data and Ecommerce SEO

Paste HTML containing JSON-LD into **Structured data** or **Ecommerce SEO**.

```html
<html><head><script type="application/ld+json">
{"@type":"Product","name":"Reading guide","image":"cover.jpg",
 "offers":{"@type":"Offer","price":"12.00","availability":"https://schema.org/InStock"}}
</script></head><body><p>Reading guide</p></body></html>
```

Expect one product and a prompt to check the offer’s `priceCurrency`. Verify the currency and visible price against the product record. Checks cover embedded Product and ProductGroup objects, including names, images, variants and individual offers. Offer checks cover prices, currency format and the presence of availability. AggregateOffer checks include lowPrice and any supplied highPrice. Counts cover all recognized products. The report lists up to ten field prompts.

This is an editorial review of field presence and selected formats. Verify image availability, displayed values and references to separate `@id` nodes yourself. The results cannot certify compliance or eligibility for rich results.

## Hreflang checks

A single HTML document supports checks of language codes, absolute URLs, duplicates and self-references. To verify a return link, supply the destination page too. Paste the complete JSON below into **Hreflang checks**.

```json
{
  "pages": [
    {
      "url": "https://books.example/en",
      "html": "<html><head><link rel='alternate' hreflang='en' href='https://books.example/en'><link rel='alternate' hreflang='fr' href='https://books.example/fr'></head><body>Guide</body></html>"
    },
    {
      "url": "https://books.example/fr",
      "html": "<html><head><link rel='alternate' hreflang='fr' href='https://books.example/fr'><link rel='alternate' hreflang='en' href='https://books.example/en'></head><body>Guide</body></html>"
    }
  ]
}
```

1. Leave the target URL blank to start with the first page, or specify any URL in the list. Expect one verified return link.
2. Remove only the en link from the French page, leaving the head intact. The next check should show one missing return link.
3. Omit the French page, remove the source language self-reference or supply only a destination fragment without the return link. The check should now show an unverified link. Contradictory addresses are reported as conflicts.

Provide 1 to 20 distinct HTTP or HTTPS URLs without embedded credentials. Use only public addresses without private parameters. The input size limit still applies. Results cover the outgoing links of the selected source. To check the other direction, change the target URL. Missing pages are never fetched automatically.

[Workbench guide](workbench.md) · [Compare two checks](compare.md)
