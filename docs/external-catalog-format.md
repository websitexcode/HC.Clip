# HC.Clip external catalog format

This adapter supports importing metadata and authorized playback URLs from a JSON file or a JSON endpoint. It does not bypass CORS, signed-URL expiry, hotlink protection, DRM, authentication, or a provider's access controls. The source owner must authorize third-party playback on HC.Clip.

## Minimal JSON

```json
{
  "videos": [
    {
      "id": "sample-001",
      "title": "Authorized demo",
      "category": "Phim lẻ",
      "poster": "https://cdn.example.org/posters/sample.webp",
      "description": "Demo video with permission to embed",
      "sources": [
        { "label": "HLS", "type": "hls", "url": "https://cdn.example.org/sample/master.m3u8" },
        { "label": "MP4 backup", "type": "mp4", "url": "https://cdn.example.org/sample.mp4" }
      ]
    }
  ]
}
```

## Series and episodes

Each video may contain an `episodes` array. Every episode may provide a `sources` array or a single `url` plus optional `type`. Supported stream types are `hls`, `mp4`, and `webm`.

## Security and deployment notes

- Only HTTP(S) URLs are accepted; javascript:, data:, and other schemes are rejected.
- Do not put API secrets, passwords, or private tokens in a public JSON catalog.
- Signed playback URLs should be generated server-side and kept short-lived when the provider requires it.
- Browser playback still depends on the source's CORS policy and browser codec support.
- This repository currently deploys a static Vite frontend to GitHub Pages. A separate REST API requires a separately provisioned serverless/backend host and its own environment variables. No production API or independent deployment is claimed by this adapter alone.
