# Metadata collection notes

## Objective

Record public website structure and non-explicit metadata for the source domain `hsex.men`.

## Scope

- Public page URLs and route/category labels
- Page titles and generic page descriptions
- Public raw date strings when exposed
- HTTP response status
- Collection timestamp and crawl identifier

## Exclusions

- No downloading or storing of videos, images, thumbnails, or embedded media
- No extraction or summarization of explicit sexual acts or individual explicit-media descriptions
- No attempt to access private, gated, or authenticated content
- Exclude any content that may involve minors, non-consent, exploitation, or illegality

## Snapshot: 2026-12-09

- Firecrawl crawl ID: `01a25764-3672-708e-939a-dff5b2945035`
- Completed pages: 50
- HTTP 200: 49
- HTTP 404: 1
- Crawl reached its configured 50-page limit; results are not a complete inventory of the domain.
- Some page dates are relative strings or inconsistent raw values. They are not treated as verified publication timestamps.
- The earlier focused sample contained 3 route records (homepage, list page, and one 404 route).

## Reproducibility and next steps

1. Continue with bounded batches of public category/list routes.
2. Deduplicate by canonical URL only after validating the host and path.
3. Preserve raw date values and leave normalized dates empty unless the source provides an unambiguous timestamp.
4. Keep media downloads disabled.
5. Recheck the site's access policy before any further collection.

## Robots/access-policy note

The crawl observed directives reported as `search=yes`, `ai_train=no`, and `use=reference`. These are recorded as observations, not as a substitute for legal review or the site's current terms.
