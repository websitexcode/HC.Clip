import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, FileText, Image as ImageIcon, Play, RadioTower, RefreshCw, Search, Video } from "lucide-react";
import { isSupabaseConfigured, supabase } from "../lib/supabase.js";

const CHANNEL_URL = "https://t.me/group_hcclip";
const MEDIA_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/telegram-media`;

function mediaUrl(fileId) {
  return fileId ? `${MEDIA_URL}?file_id=${encodeURIComponent(fileId)}` : "";
}
function formatDate(value) {
  try {
    return new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  } catch { return ""; }
}

export default function TelegramReader({ onBack, isAdmin = false }) {
  const [posts, setPosts] = useState([]);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [importingIds, setImportingIds] = useState([]);
  const [importedIds, setImportedIds] = useState([]);
  const [importMessages, setImportMessages] = useState({});

  const loadPosts = useCallback(async (quiet = false) => {
    if (!isSupabaseConfigured || !supabase) {
      setError("HC.Clip chưa cấu hình kết nối Supabase.");
      setLoading(false);
      return;
    }
    if (quiet) setRefreshing(true); else setLoading(true);
    setError("");
    const pageSize = 1000;
    let from = 0;
    const allPosts = [];
    let requestError = null;
    while (true) {
      const { data, error } = await supabase
        .from("telegram_posts")
        .select("id,message_id,message_date,sender_name,text_content,media_type,media_file_id,thumbnail_file_id,file_name,mime_type,telegram_permalink")
        .order("message_date", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) {
        requestError = error;
        break;
      }
      allPosts.push(...(data || []));
      if (!data || data.length < pageSize) break;
      from += pageSize;
    }
    if (requestError) {
      setError(requestError.message || "Không tải được bài đăng Telegram.");
      setPosts([]);
    } else {
      setPosts(allPosts);
      if (isAdmin) {
        const { data: imported } = await supabase.from("videos").select("telegram_post_id").not("telegram_post_id", "is", null);
        setImportedIds((imported || []).map(row => row.telegram_post_id));
      }
    }
    setLoading(false);
    setRefreshing(false);
  }, [isAdmin]);

  useEffect(() => { loadPosts(); }, [loadPosts]);

  const importVideoAsDraft = async post => {
    const confirmed = window.confirm(
      "Xác nhận quyền sử dụng nội dung này? Chỉ tiếp tục nếu HC.Clip có quyền lưu trữ/phân phối video, đã có sự đồng ý cần thiết và nội dung không vi phạm quyền của bên thứ ba. Video sẽ được nhập ở trạng thái BẢN NHÁP, chưa công khai."
    );
    if (!confirmed) return;
    setImportingIds(ids => [...ids, post.id]);
    setImportMessages(messages => ({ ...messages, [post.id]: "" }));
    const media = mediaUrl(post.media_file_id);
    const { data, error } = await supabase.rpc("import_telegram_video", {
      p_post_id: post.id,
      p_media_url: media,
      p_rights_confirmed: true
    });
    setImportingIds(ids => ids.filter(id => id !== post.id));
    if (error) {
      setImportMessages(messages => ({ ...messages, [post.id]: error.message || "Không thể nhập video." }));
      return;
    }
    setImportedIds(ids => [...ids, post.id]);
    setImportMessages(messages => ({ ...messages, [post.id]: "Đã nhập vào Video Studio dưới dạng bản nháp." }));
  };

  const counts = useMemo(() => ({
    all: posts.length,
    video: posts.filter(post => ["video", "animation"].includes(post.media_type)).length,
    photo: posts.filter(post => post.media_type === "photo").length,
    text: posts.filter(post => post.media_type === "text").length,
  }), [posts]);

  const visible = useMemo(() => posts.filter(post => {
    const matchesType = filter === "all"
      || (filter === "video" && ["video", "animation"].includes(post.media_type))
      || (filter === "photo" && post.media_type === "photo")
      || (filter === "text" && post.media_type === "text");
    const matchesText = `${post.text_content || ""} ${post.file_name || ""} ${post.sender_name || ""}`.toLowerCase().includes(query.toLowerCase());
    return matchesType && matchesText;
  }), [posts, filter, query]);

  return <main className="telegram-reader">
    <header className="telegram-reader-header">
      <div className="telegram-reader-topline">
        <button className="telegram-back" onClick={onBack}><ArrowLeft size={17}/> HC.CLIP</button>
        <a className="telegram-channel-link" href={CHANNEL_URL} target="_blank" rel="noreferrer">Mở Telegram <ExternalLink size={14}/></a>
      </div>
      <div className="telegram-reader-title">
        <div className="telegram-channel-mark"><RadioTower size={23}/></div>
        <div><p className="section-kicker">TELEGRAM CHANNEL READER</p><h1>HC Clip <span>LIVE FEED</span></h1><p>Đọc bài đăng và xem trước video trực tiếp từ nhóm Telegram.</p></div>
      </div>
      <div className="telegram-reader-toolbar">
        <div className="telegram-filter-tabs">
          {[
            ["all", "Tất cả"], ["video", "Video"], ["photo", "Hình ảnh"], ["text", "Bài viết"]
          ].map(([key, label]) => <button key={key} className={filter === key ? "active" : ""} onClick={() => setFilter(key)}>{label}<span>{counts[key]}</span></button>)}
        </div>
        <div className="telegram-reader-tools">
          <label className="telegram-search"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm trong bài đăng..."/></label>
          <button className="telegram-refresh" onClick={() => loadPosts(true)} disabled={refreshing} aria-label="Làm mới"><RefreshCw size={16} className={refreshing ? "spin" : ""}/></button>
        </div>
      </div>
    </header>

    {error && <div className="telegram-state telegram-error"><strong>Không thể tải dữ liệu</strong><p>{error}</p><button onClick={() => loadPosts()}>Thử lại</button></div>}
    {loading && <div className="telegram-post-grid">{[1,2,3,4].map(item => <div className="telegram-skeleton" key={item}/>)}</div>}
    {!loading && !error && visible.length > 0 && <section className="telegram-post-grid" aria-live="polite">
      {visible.map(post => <article className="telegram-post-card" key={post.id}>
        <div className="telegram-post-meta"><span>{post.sender_name || "HC Clip"}</span><time>{formatDate(post.message_date)}</time></div>
        {["video", "animation"].includes(post.media_type) && post.media_file_id && <div className="telegram-media telegram-video">
          <video controls playsInline preload="metadata" poster={mediaUrl(post.thumbnail_file_id)} src={mediaUrl(post.media_file_id)}/>
          <span className="telegram-media-label"><Video size={13}/> VIDEO</span>
        </div>}
        {post.media_type === "photo" && post.media_file_id && <a className="telegram-media telegram-photo" href={mediaUrl(post.media_file_id)} target="_blank" rel="noreferrer"><img src={mediaUrl(post.media_file_id)} loading="lazy" alt="Ảnh trong bài đăng Telegram"/><span className="telegram-media-label"><ImageIcon size={13}/> ẢNH</span></a>}
        {post.media_type === "audio" && post.media_file_id && <div className="telegram-audio"><audio controls preload="none" src={mediaUrl(post.media_file_id)}/></div>}
        {post.media_type === "document" && <div className="telegram-document"><FileText size={25}/><div><strong>{post.file_name || "Tệp đính kèm"}</strong><small>{post.mime_type || "Tệp Telegram"}</small></div></div>}
        {post.text_content && <p className="telegram-post-copy">{post.text_content}</p>}
        {isAdmin && post.media_type === "video" && post.media_file_id && <div className="telegram-import-row">
          <button className="telegram-import-button" disabled={importingIds.includes(post.id) || importedIds.includes(post.id)} onClick={() => importVideoAsDraft(post)}>
            {importingIds.includes(post.id) ? "Đang nhập..." : importedIds.includes(post.id) ? "Đã nhập bản nháp" : "Nhập video vào HC.CLIP"}
          </button>
          {importMessages[post.id] && <small className={importedIds.includes(post.id) ? "success" : "error"}>{importMessages[post.id]}</small>}
        </div>}
                <div className="telegram-post-footer"><span>{post.media_type === "text" ? "BÀI VIẾT" : post.media_type.toUpperCase()}</span><a href={post.telegram_permalink || CHANNEL_URL} target="_blank" rel="noreferrer">Xem bài gốc <ExternalLink size={13}/></a></div>
      </article>)}
    </section>}
    {!loading && !error && visible.length === 0 && <div className="telegram-state">
      <div className="telegram-empty-icon"><RadioTower size={27}/></div>
      <h2>{posts.length ? "Không tìm thấy nội dung" : "Đang chờ bài đăng đầu tiên"}</h2>
      <p>{posts.length ? "Thử từ khóa khác hoặc đổi bộ lọc." : "Bài đăng mới sẽ xuất hiện tại đây sau khi Telegram Bot đồng bộ nội dung vào HC.Clip. Các bài cũ trước thời điểm bật đồng bộ cần được nhập riêng."}</p>
      <a href={CHANNEL_URL} target="_blank" rel="noreferrer">Mở nhóm Telegram <ExternalLink size={14}/></a>
    </div>}
    <footer className="telegram-reader-footer"><span>HC.CLIP · TELEGRAM READER</span><span>Hiển thị toàn bộ bài đăng đã đồng bộ</span></footer>
  </main>;
}
