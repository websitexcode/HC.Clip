const allowedProtocols = new Set(["http:", "https:"]);

function safeUrl(value, field, required = false) {
  if (!value && !required) return "";
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error(`Invalid URL in ${field}`); }
  if (!allowedProtocols.has(parsed.protocol)) throw new Error(`Unsupported URL protocol in ${field}`);
  return parsed.href;
}

function normalizeSource(source, index) {
  if (!source || typeof source !== "object") throw new Error(`Invalid video at index ${index}`);
  const title = String(source.title || "").trim();
  if (!title) throw new Error(`Video at index ${index} is missing title`);
  const streams = Array.isArray(source.sources) ? source.sources : (source.url ? [{ label: "Default", url: source.url, type: source.type }] : []);
  const normalizedSources = streams.map((stream, streamIndex) => {
    const url = safeUrl(stream.url, `sources[${streamIndex}].url`, true);
    const type = String(stream.type || (url.toLowerCase().includes(".m3u8") ? "hls" : "mp4")).toLowerCase();
    if (!["hls", "mp4", "webm"].includes(type)) throw new Error(`Unsupported stream type for ${title}`);
    return { label: String(stream.label || `Line ${streamIndex + 1}`), url, type };
  });
  return {
    id: String(source.id || `import-${index + 1}`), title,
    slug: String(source.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")),
    description: String(source.description || ""), genre: String(source.category || source.genre || "Khác"),
    year: source.year || "—", duration: source.duration || "Video", rating: String(source.rating || "18+"),
    match: "HC.CLIP", image: safeUrl(source.poster || source.image, "poster"),
    episodes: Array.isArray(source.episodes) ? source.episodes.map((episode, episodeIndex) => ({
      id: String(episode.id || `${index + 1}-${episodeIndex + 1}`), title: String(episode.title || `Tập ${episodeIndex + 1}`),
      sources: (episode.sources || (episode.url ? [{ url: episode.url, type: episode.type }] : [])).map((stream, streamIndex) => ({
        label: String(stream.label || `Line ${streamIndex + 1}`), url: safeUrl(stream.url, "episode source", true),
        type: String(stream.type || (String(stream.url).toLowerCase().includes(".m3u8") ? "hls" : "mp4")).toLowerCase()
      }))
    })) : [],
    sources: normalizedSources
  };
}

export function parseExternalCatalog(input) {
  const payload = typeof input === "string" ? JSON.parse(input) : input;
  const records = Array.isArray(payload) ? payload : payload?.videos;
  if (!Array.isArray(records)) throw new Error('JSON must be an array or an object with a "videos" array');
  return records.map(normalizeSource);
}

export async function loadExternalCatalog(url) {
  const safe = safeUrl(url, "catalog URL", true);
  const response = await fetch(safe, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Catalog request failed: HTTP ${response.status}`);
  return parseExternalCatalog(await response.json());
}
