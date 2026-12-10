const allowedProtocols = new Set(["http:", "https:"]);
const allowedTypes = new Set(["hls", "mp4", "webm", "embed"]);

function safeUrl(value, field, required = false) {
  if (!value && !required) return "";
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error(`Invalid URL in ${field}`); }
  if (!allowedProtocols.has(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error(`Unsupported or credentialed URL in ${field}`);
  }
  return parsed.href;
}

function normalizeStreams(streams, title, field = "sources") {
  return (Array.isArray(streams) ? streams : []).map((stream, streamIndex) => {
    const url = safeUrl(stream.url, `${field}[${streamIndex}].url`, true);
    const inferred = url.toLowerCase().includes(".m3u8") ? "hls"
      : url.toLowerCase().includes(".webm") ? "webm" : "mp4";
    const type = String(stream.type || inferred).toLowerCase();
    if (!allowedTypes.has(type)) throw new Error(`Unsupported source type for ${title}: ${type}`);
    return { label: String(stream.label || `Line ${streamIndex + 1}`), url, type };
  });
}

function normalizeSource(source, index) {
  if (!source || typeof source !== "object") throw new Error(`Invalid video at index ${index}`);
  const title = String(source.title || "").trim();
  if (!title) throw new Error(`Video at index ${index} is missing title`);
  const streams = Array.isArray(source.sources) ? source.sources
    : (source.url ? [{ label: "Default", url: source.url, type: source.type }] : []);
  const episodes = Array.isArray(source.episodes) ? source.episodes.map((episode, episodeIndex) => {
    const episodeTitle = String(episode.title || `Tập ${episodeIndex + 1}`).trim();
    const episodeStreams = episode.sources || (episode.url ? [{ url: episode.url, type: episode.type }] : []);
    return {
      title: episodeTitle,
      episode_number: Number(episode.episode_number || episode.number || episodeIndex + 1),
      description: String(episode.description || ""),
      poster: safeUrl(episode.poster || "", "episode poster"),
      sources: normalizeStreams(episodeStreams, `${title} / ${episodeTitle}`, "episode sources")
    };
  }) : [];
  const normalizedSources = normalizeStreams(streams, title);
  if (!normalizedSources.length && !episodes.some(episode => episode.sources.length)) {
    throw new Error(`Video "${title}" has no playable source`);
  }
  return {
    id: String(source.id || `import-${index + 1}`), title,
    slug: String(source.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")),
    description: String(source.description || ""), genre: String(source.category || source.genre || "Khác"),
    year: source.year || "—", duration: source.duration || "Video", rating: String(source.rating || "18+"),
    match: "HC.CLIP", image: safeUrl(source.poster || source.image, "poster"),
    episodes, sources: normalizedSources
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
