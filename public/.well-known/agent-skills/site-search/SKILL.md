---
name: site-search
description: Search everything on www.feezo.app with one GET request that returns Markdown.
---

# Search Feezo

Feezo is school fee management and school accounts software for schools, tuition centres and academies in Kerala, India and the Gulf.

## How to search

Send `GET https://www.feezo.app/.well-known/search?q={query}`, with the query URL-encoded.

- The answer is `text/markdown`. It starts with `# Search results for: "{query}"` and lists up to 10 pages, best match first, each with its title, URL, type (Page, Solution, Compare, Tool, Location or Article) and a one-line summary.
- No API key and no sign-in. Please keep it to a few requests per minute.
- An empty query returns `400`.

Examples:

- `https://www.feezo.app/.well-known/search?q=fee%20receipt`
- `https://www.feezo.app/.well-known/search?q=school%20fee%20software%20kerala`
- `https://www.feezo.app/.well-known/search?q=fee%20reminder`

## Reading a page

A short summary of the whole site is at https://www.feezo.app/llms.txt and every public URL is in https://www.feezo.app/sitemap.xml. Blog posts can also be read as Markdown by appending `.md` to the post URL.
