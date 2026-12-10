const CHILD_SAFETY_TERMS = [
  "hoc-sinh", "học-sinh", "cap-3", "cap3", "high-school", "schoolgirl",
  "schoolboy", "student", "teen", "underage", "minor", "child", "kid",
  "loli", "shota", "preteen", "pedo", "cp"
];

export function reviewSourceUrls(input) {
  const lines = String(input || "").split(/[\r\n\t ,]+/).map(value => value.trim()).filter(Boolean);
  const unique = new Map();
  for (const raw of lines) {
    let parsed;
    try {
      parsed = new URL(raw.includes("://") ? raw : `https://${raw}`);
    } catch {
      unique.set(raw, { url: raw, status: "invalid", reason: "URL không hợp lệ" });
      continue;
    }
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
      unique.set(raw, { url: raw, status: "invalid", reason: "Chỉ chấp nhận URL HTTP(S) công khai" });
      continue;
    }
    const normalized = parsed.href;
    if (unique.has(normalized)) continue;
    const haystack = `${parsed.hostname}${parsed.pathname}${parsed.search}`.toLowerCase();
    const flagged = CHILD_SAFETY_TERMS.find(term => haystack.includes(term));
    unique.set(normalized, flagged
      ? { url: normalized, status: "blocked", reason: `Từ khóa cần chặn: ${flagged}` }
      : { url: normalized, status: "review", reason: "Cần xác minh nội dung, độ tuổi người xuất hiện và quyền nhúng/phân phối" });
  }
  return [...unique.values()];
}
