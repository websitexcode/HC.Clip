import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
const API = "https://api.telegram.org/bot" + BOT_TOKEN;
const adminDb = createClient(URL, SERVICE, { auth: { persistSession: false } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });

const ADMIN_ID = "9026672779";
const hash = async (value: string) => {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2,"0")).join("");
};
const randomToken = (bytes = 32) => {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...data)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
};
async function readSetting(key: string) {
  const { data, error } = await adminDb.from("telegram_bot_settings").select("value").eq("key",key).maybeSingle();
  if (error) throw error;
  return data?.value ?? null;
}
async function writeSetting(key: string, value: string | null) {
  if (value === null) {
    const { error } = await adminDb.from("telegram_bot_settings").delete().eq("key",key);
    if (error) throw error;
  } else {
    const { error } = await adminDb.from("telegram_bot_settings").upsert({key,value,updated_at:new Date().toISOString()});
    if (error) throw error;
  }
}

async function authenticate(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || !SERVICE) throw new Error("Thiếu phiên Telegram hoặc cấu hình máy chủ.");
  const key = "telegram_admin_session_" + await hash(token);
  const raw = await readSetting(key);
  if (!raw) throw new Error("Phiên Telegram không hợp lệ hoặc đã đăng xuất.");
  let session: any;
  try { session = JSON.parse(raw); } catch { throw new Error("Phiên Telegram không hợp lệ."); }
  if (session.telegram_id !== ADMIN_ID || Date.parse(session.expires_at) <= Date.now()) {
    await writeSetting(key, null);
    throw new Error("Phiên Telegram đã hết hạn. Hãy đăng nhập lại.");
  }
  return session;
}

async function telegram(method: string, body?: Record<string, unknown>) {
  const response = await fetch(API + "/" + method, body ? {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
  } : {});
  const result = await response.json();
  if (!result.ok) throw new Error(result.description ?? "Telegram API " + method + " failed");
  return result.result;
}

async function targets(): Promise<string[]> {
  const { data, error } = await adminDb.from("telegram_bot_settings").select("key,value")
    .in("key", ["publish_targets","channel_id","channel_2_id","group_id"]);
  if (error) throw error;
  const settings = Object.fromEntries((data ?? []).map((row: any) => [row.key, row.value]));
  let list: string[] = [];
  try { if (settings.publish_targets) list = JSON.parse(settings.publish_targets); } catch { list = []; }
  if (!Array.isArray(list) || !list.length) list = ["channel_id","channel_2_id","group_id"].map(k => settings[k]).filter(Boolean);
  return [...new Set(list.map(String))];
}

async function makeDraft(post: any) {
  if (!GEMINI_KEY) throw new Error("Chưa cấu hình GEMINI_API_KEY trong Supabase Edge Function Secrets.");
  const destinations = await targets();
  const prompt = `Bạn là biên tập viên HC.CLIP. Chỉ dựa trên dữ liệu sau, không bịa nội dung, nguồn gốc, diễn viên hay quyền sở hữu. Viết tiếng Việt ngắn gọn và trả JSON hợp lệ: {"title":"...","telegram_caption":"...","channel_caption":"...","hashtags":["..."]}. Nội dung người gửi: ${String(post.text_content ?? "").slice(0,1500)}. Tên tệp: ${post.file_name ?? "video"}. MIME: ${post.mime_type ?? "video"}. Số kênh: ${destinations.length}.`;
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + GEMINI_KEY, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.35 } })
  });
  const payload = await response.json();
  if (!response.ok) throw new Error("Gemini API: " + (payload.error?.message ?? response.status));
  const raw = payload.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
  let draft: any;
  try { draft = JSON.parse(raw); } catch { throw new Error("Gemini trả về JSON không hợp lệ."); }
  if (!draft.title || !draft.telegram_caption || !draft.channel_caption || !Array.isArray(draft.hashtags)) throw new Error("AI chưa tạo đủ nội dung.");
  const saved = { ...draft, created_at: new Date().toISOString(), targets: destinations };
  const { error } = await adminDb.from("telegram_bot_settings").upsert({
    key: "editorial_draft_" + post.id, value: JSON.stringify(saved), updated_at: new Date().toISOString()
  });
  if (error) throw error;
  return saved;
}

async function status() {
  const [me, webhook, destinations] = await Promise.all([
    telegram("getMe"), telegram("getWebhookInfo"), targets()
  ]);
  const checks = await Promise.all(destinations.map(async target => {
    try {
      const chat = await telegram("getChat", { chat_id: target });
      const member = await telegram("getChatMember", { chat_id: chat.id, user_id: me.id });
      return { target, title: chat.title ?? chat.username ?? target, status: member.status,
        can_post_messages: member.can_post_messages ?? null, can_send_messages: member.can_send_messages ?? null,
        allowed: member.status === "creator" || member.status === "administrator" && member.can_post_messages !== false };
    } catch (e) { return { target, allowed: false, error: e instanceof Error ? e.message : "Không kiểm tra được" }; }
  }));
  return { bot: { id: me.id, username: me.username }, webhook: { url: webhook.url, pending_update_count: webhook.pending_update_count },
    gemini_configured: !!GEMINI_KEY, targets: destinations, target_checks: checks };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  try {
    const body = await req.json();
    if (body.action === "login_start") {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
      const rateKey = "telegram_login_rate_" + await hash(ip);
      const rateRaw = await readSetting(rateKey);
      let rate: any = {};
      try { rate = rateRaw ? JSON.parse(rateRaw) : {}; } catch {}
      if (rate.expires_at && Date.parse(rate.expires_at) > Date.now() && Number(rate.count) >= 5)
        return json({ ok:false, error:"Bạn đã yêu cầu quá nhiều mã. Vui lòng thử lại sau một phút." },429);
      const nextRate = {count: rate.expires_at && Date.parse(rate.expires_at)>Date.now() ? Number(rate.count||0)+1 : 1, expires_at: rate.expires_at && Date.parse(rate.expires_at)>Date.now() ? rate.expires_at : new Date(Date.now()+60000).toISOString()};
      await writeSetting(rateKey, JSON.stringify(nextRate));
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const bytes = crypto.getRandomValues(new Uint8Array(10));
      const code = Array.from(bytes, b => alphabet[b % alphabet.length]).join("");
      const expires_at = new Date(Date.now()+5*60*1000).toISOString();
      await writeSetting("telegram_login_challenge_"+await hash(code), JSON.stringify({status:"pending",expires_at}));
      return json({ok:true,code,expires_at,bot_url:"https://t.me/hc_clip_bot"});
    }
    if (body.action === "login_status") {
      const code = String(body.code ?? "").trim().toUpperCase();
      if (!/^[A-HJ-NP-Z2-9]{10}$/.test(code)) throw new Error("Mã đăng nhập không hợp lệ.");
      const key = "telegram_login_challenge_"+await hash(code);
      const raw = await readSetting(key);
      if (!raw) return json({ok:true,status:"expired"});
      const challenge = JSON.parse(raw);
      if (Date.parse(challenge.expires_at) <= Date.now()) { await writeSetting(key,null); return json({ok:true,status:"expired"}); }
      if (challenge.status !== "verified" || !challenge.session_token) return json({ok:true,status:"pending"});
      await writeSetting(key,null);
      return json({ok:true,status:"verified",session_token:challenge.session_token,expires_at:challenge.session_expires_at});
    }
    await authenticate(req);
    if (body.action === "logout") {
      const token = (req.headers.get("authorization") ?? "").slice(7);
      await writeSetting("telegram_admin_session_"+await hash(token),null);
      return json({ok:true});
    }
    if (body.action === "queue") {
      const {data,error}=await adminDb.from("telegram_posts").select("id,message_id,message_date,sender_name,text_content,media_type,media_file_id,thumbnail_file_id,file_name,mime_type,telegram_permalink").eq("media_type","video").not("media_file_id","is",null).order("message_date",{ascending:false}).limit(100);
      if(error) throw error;
      return json({ok:true,posts:data??[]});
    }
    if (body.action === "status") return json({ ok: true, ...(await status()) });
    if (body.action === "ai") {
      const { data: post, error } = await adminDb.from("telegram_posts")
        .select("id,text_content,file_name,mime_type,media_type").eq("id", String(body.post_id ?? "")).maybeSingle();
      if (error) throw error;
      if (!post || post.media_type !== "video") throw new Error("Không tìm thấy video trong hàng chờ.");
      return json({ ok: true, draft: await makeDraft(post) });
    }
    if (body.action === "publish") {
      if (body.rights_confirmed !== true || body.consent_confirmed !== true || body.age_confirmed !== true) throw new Error("Cần xác nhận đầy đủ quyền sử dụng, sự đồng ý của người liên quan và điều kiện độ tuổi trước khi đăng.");
      const { data: post, error } = await adminDb.from("telegram_posts")
        .select("id,media_file_id,media_type").eq("id", String(body.post_id ?? "")).maybeSingle();
      if (error) throw error;
      if (!post || post.media_type !== "video" || !post.media_file_id) throw new Error("Video không hợp lệ hoặc thiếu file_id.");
      const { data: saved, error: draftError } = await adminDb.from("telegram_bot_settings")
        .select("value").eq("key", "editorial_draft_" + post.id).maybeSingle();
      if (draftError) throw draftError;
      if (!saved?.value) throw new Error("Chưa có bản AI. Hãy tạo nội dung trước.");
      const draft = JSON.parse(saved.value);
      const destinations = await targets();
      if (!destinations.length) throw new Error("Chưa cấu hình kênh đăng.");
      const publishKey = "telegram_publish_once_" + post.id;
      const priorPublish = await readSetting(publishKey);
      if (priorPublish) throw new Error("Video này đã có yêu cầu đăng trước đó hoặc kết quả chưa xác định. Không gửi lại để tránh đăng trùng.");
      await writeSetting(publishKey, JSON.stringify({status:"in_progress",started_at:new Date().toISOString(),targets:destinations}));
      const results = await Promise.all(destinations.map(async target => {
        try {
          const sent = await telegram("sendVideo", { chat_id: target, video: post.media_file_id,
            caption: String(draft.channel_caption).slice(0, 1000), supports_streaming: true });
          return { target, ok: true, message_id: sent.message_id };
        } catch (e) { return { target, ok: false, error: e instanceof Error ? e.message : "Gửi thất bại" }; }
      }));
      await writeSetting(publishKey, JSON.stringify({status:"completed",completed_at:new Date().toISOString(),results}));
      return json({ ok: true, results });
    }
    return json({ ok: false, error: "Action không hợp lệ." }, 400);
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : "Lỗi máy chủ." }, 200);
  }
});
