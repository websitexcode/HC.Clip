import { useEffect, useMemo, useState } from "react";
import { Bell, Check, ChevronDown, ChevronRight, Clapperboard, Info, Menu, Play, Plus, Search, Sparkles, ThumbsUp, Volume2, X } from "lucide-react";
import { catalog, categories } from "./data/catalog.js";
import AuthModal from "./components/AuthModal.jsx";
import AdminPanel from "./components/AdminPanel.jsx";
import { isSupabaseConfigured, supabase } from "./lib/supabase.js";
import { getPublishedVideos, getVideoPlaybackUrl } from "./lib/catalog.js";

const sampleVideo = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

function App() {
  const [activeCategory, setActiveCategory] = useState("Tất cả");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [saved, setSaved] = useState([]);
  const [showSaved, setShowSaved] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [remoteCatalog, setRemoteCatalog] = useState(null);
  const [playbackUrl, setPlaybackUrl] = useState("");
  const [user, setUser] = useState(null);\n  const [progress, setProgress] = useState({});

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let alive = true;
    async function checkRole() {
      if (!supabase || !user) { setIsAdmin(false); return; }
      const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (alive) setIsAdmin(data?.role === "admin");
    }
    checkRole();
    return () => { alive = false; };
  }, [user]);
  const activeCatalog = remoteCatalog?.length ? remoteCatalog : catalog;
  const featured = activeCatalog[0];

  const visible = useMemo(() => activeCatalog.filter(item => {
    const matchesCategory = activeCategory === "Tất cả" || item.genre === activeCategory;
    const matchesQuery = item.title.toLowerCase().includes(query.toLowerCase());
    const matchesSaved = !showSaved || saved.includes(item.id);
    return matchesCategory && matchesQuery && matchesSaved;
  }), [activeCatalog, activeCategory, query, showSaved, saved]);

  async function toggleSaved(id) {
    const wasSaved = saved.includes(id);
    setSaved(old => wasSaved ? old.filter(x => x !== id) : [...old, id]);
    if (!supabase || !user || !/^[0-9a-f-]{36}$/i.test(String(id))) return;
    const result = wasSaved
      ? await supabase.from("favorites").delete().eq("user_id", user.id).eq("video_id", id)
      : await supabase.from("favorites").upsert({ user_id: user.id, video_id: id }, { onConflict: "user_id,video_id" });
    if (result.error) {
      setSaved(old => wasSaved ? [...old, id] : old.filter(x => x !== id));
      console.error("Could not sync favorite:", result.error.message);
    }
  }

  useEffect(() => {
    if (!supabase || !user) { setSaved([]); setProgress({}); return; }
    let alive = true;
    Promise.all([
      supabase.from("favorites").select("video_id").eq("user_id", user.id),
      supabase.from("watch_progress").select("video_id,position_seconds,completed").eq("user_id", user.id)
    ]).then(([favoritesResult, progressResult]) => {
      if (!alive) return;
      if (!favoritesResult.error) setSaved((favoritesResult.data || []).map(row => row.video_id));
      if (!progressResult.error) setProgress(Object.fromEntries((progressResult.data || []).map(row => [row.video_id, row])));
    });
    return () => { alive = false; };
  }, [user]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let alive = true;
    getPublishedVideos().then(async rows => {
      const mapped = await Promise.all(rows.map(async row => {
        let image = "";
        if (row.poster_path) {
          if ((row.poster_path.startsWith("http://") || row.poster_path.startsWith("https://"))) image = row.poster_path;
          else { try { image = await getVideoPlaybackUrl(row.poster_path, 1800); } catch { /* poster optional */ } }
        }
        return { ...row, image: image || catalog[0].image, year: row.release_year || "—", match: "HC.CLIP", duration: row.duration_seconds ? `${Math.floor(row.duration_seconds / 60)} phút` : "Video", };
      }));
      if (alive) setRemoteCatalog(mapped);
    }).catch(() => { if (alive) setRemoteCatalog([]); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    setPlaybackUrl("");
    if (selected?.video_path && (selected.video_path.startsWith("http://") || selected.video_path.startsWith("https://"))) {
      setPlaybackUrl(selected.video_path);
    } else if (selected?.video_path && isSupabaseConfigured) {
      getVideoPlaybackUrl(selected.video_path, 1800).then(url => { if (alive) setPlaybackUrl(url); }).catch(() => { if (alive) setPlaybackUrl(""); });
    }
    return () => { alive = false; };
  }, [selected]);

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#" onClick={() => { setActiveCategory("Tất cả"); setShowSaved(false); }}><span className="brand-mark">HC</span><span>CLIP</span></a>
      <button className="mobile-menu icon-btn" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Mở menu"><Menu /></button>
      <nav className={mobileMenu ? "nav-links open" : "nav-links"}>
        <button className={!showSaved && activeCategory === "Tất cả" ? "nav-active" : ""} onClick={() => {setShowSaved(false);setActiveCategory("Tất cả");}}>Trang chủ</button>
        <button onClick={() => {setShowSaved(false);setActiveCategory("Documentary");}}>Khám phá</button>
        <button className={showSaved ? "nav-active" : ""} onClick={() => setShowSaved(true)}>Danh sách của tôi</button>
      </nav>
      <div className="top-actions">
        <div className={searchOpen ? "search-box expanded" : "search-box"}>
          <button className="icon-btn" onClick={() => {setSearchOpen(!searchOpen);setQuery("");}} aria-label="Tìm kiếm"><Search size={19}/></button>
          {searchOpen && <input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Tên phim, thể loại..." />}
        </div>
        <button className="icon-btn notification" aria-label="Thông báo"><Bell size={19}/></button>
        {isAdmin && <button className="admin-shortcut" onClick={() => setAdminOpen(true)}>Admin</button>}
        <button className="profile" onClick={() => setAuthOpen(true)} aria-label="Tài khoản"><span>{user?.email?.[0]?.toUpperCase() || "H"}</span><ChevronDown size={14}/></button>
      </div>
    </header>

    <main>
      {!showSaved && !query && activeCategory === "Tất cả" && <section className="hero" style={{backgroundImage: `linear-gradient(90deg, #090909 0%, rgba(9,9,9,.78) 38%, rgba(9,9,9,.12) 78%), linear-gradient(0deg, #090909 0%, transparent 38%), url(${featured.image})`}}>
        <div className="hero-content">
          <div className="eyebrow"><Sparkles size={14}/> HC.CLIP ORIGINAL</div>
          <div className="hero-kicker">PHIM NỔI BẬT</div>
          <h1>{featured.title}</h1>
          <p className="hero-meta"><span className="match">{featured.match}</span><span>{featured.year}</span><span className="age">{featured.rating}</span><span>{featured.duration}</span></p>
          <p className="hero-description">{featured.description} Một trải nghiệm điện ảnh dành riêng cho những tâm hồn thích khám phá.</p>
          <div className="hero-buttons">
            <button className="btn btn-light" onClick={() => setSelected(featured)}><Play size={19} fill="currentColor"/> Phát ngay</button>
            <button className="btn btn-glass" onClick={() => setSelected(featured)}><Info size={19}/> Thông tin</button>
          </div>
        </div>
        <div className="hero-bottom"><span>01 <i/> 04</span><span className="sound"><Volume2 size={17}/> Âm thanh</span></div>
      </section>}

      <section className="catalog-section">
        <div className="section-heading">
          <div><p className="section-kicker">{showSaved ? "THƯ VIỆN CÁ NHÂN" : "TUYỂN CHỌN DÀNH CHO BẠN"}</p><h2>{showSaved ? "Danh sách của tôi" : query ? "Kết quả tìm kiếm" : activeCategory === "Tất cả" ? "Đang thịnh hành" : activeCategory}</h2></div>
          <button className="browse-link" onClick={() => {setShowSaved(false);setActiveCategory("Tất cả");}}>Xem tất cả <ChevronRight size={16}/></button>
        </div>
        <div className="category-strip">{categories.map(cat => <button key={cat} className={activeCategory === cat && !showSaved ? "chip selected" : "chip"} onClick={() => {setActiveCategory(cat);setShowSaved(false);}}>{cat}</button>)}</div>
        <div className="movie-grid">
          {visible.map((item, index) => <article className="movie-card" key={item.id} style={{animationDelay: `${index * 45}ms`}}>
            <button className="poster" onClick={() => setSelected(item)} style={{backgroundImage: `url(${item.image})`}}>
              <span className="poster-shade"/><span className="play-circle"><Play fill="currentColor" size={19}/></span><span className="poster-tag">{item.genre}</span>
            </button>
            <div className="card-info"><div><h3>{item.title}</h3><p><span>{item.match}</span><span>{item.year}</span><span>{item.duration}</span></p></div>
              <button className={saved.includes(item.id) ? "save-btn saved" : "save-btn"} onClick={() => toggleSaved(item.id)} aria-label="Lưu vào danh sách">{saved.includes(item.id) ? <Check size={17}/> : <Plus size={17}/>}</button>
            </div>
          </article>)}
        </div>
        {visible.length === 0 && <div className="empty-state"><Clapperboard size={36}/><h3>Chưa có nội dung phù hợp</h3><p>Thử đổi từ khóa hoặc chọn danh mục khác nhé.</p><button className="btn btn-glass" onClick={() => {setQuery("");setShowSaved(false);setActiveCategory("Tất cả");}}>Khám phá nội dung</button></div>}
      </section>

      <section className="feature-band"><div className="feature-icon"><Clapperboard size={24}/></div><div><span>TRẢI NGHIỆM HC.CLIP</span><h2>Một thế giới video. Một nơi để khám phá.</h2><p>Giao diện xem video được thiết kế cho mọi màn hình.</p></div><button onClick={() => setSelected(featured)}>Khám phá <ChevronRight size={16}/></button></section>
    </main>

    <footer><a className="footer-brand" href="#">HC.CLIP</a><span>© 2026 HC.Clip · {isSupabaseConfigured ? "Backend đã cấu hình" : "Demo giao diện"}</span><span>Nội dung mẫu phục vụ thử nghiệm sản phẩm.</span></footer>

    {authOpen && <AuthModal user={user} onClose={() => setAuthOpen(false)} onSignedOut={() => {setUser(null);setIsAdmin(false);}} />}
    {adminOpen && isAdmin && <AdminPanel onClose={() => setAdminOpen(false)} />}
    {selected && <div className="modal-backdrop" role="presentation" onMouseDown={e => {if(e.target === e.currentTarget) setSelected(null);}}>
      <section className="player-modal" role="dialog" aria-modal="true" aria-label={selected.title}>
        <button className="modal-close" onClick={() => setSelected(null)} aria-label="Đóng"><X/></button>
        <div className="video-stage"><video controls autoPlay playsInline poster={selected.image} src={playbackUrl || (selected.video_path ? undefined : sampleVideo)} onLoadedMetadata={e => { const savedPosition = progress[selected.id]?.position_seconds; if (savedPosition > 5 && savedPosition < e.currentTarget.duration - 5) e.currentTarget.currentTime = savedPosition; }} onPause={async e => { if (!supabase || !user || !/^[0-9a-f-]{36}$/i.test(String(selected.id))) return; const position = Math.floor(e.currentTarget.currentTime || 0); const completed = Number.isFinite(e.currentTarget.duration) && position >= e.currentTarget.duration - 5; const { error } = await supabase.from("watch_progress").upsert({ user_id: user.id, video_id: selected.id, position_seconds: position, completed }, { onConflict: "user_id,video_id" }); if (!error) setProgress(old => ({ ...old, [selected.id]: { position_seconds: position, completed } })); }}>Trình duyệt không hỗ trợ video.</video></div>
        <div className="modal-details"><div><span className="section-kicker">HC.CLIP · ĐANG PHÁT DEMO</span><h2>{selected.title}</h2><p className="hero-meta"><span className="match">{selected.match}</span><span>{selected.year}</span><span>{selected.duration}</span><span className="age">{selected.rating}</span></p><p>{selected.description}</p></div>
          <div className="modal-actions"><button className="round-action" onClick={() => toggleSaved(selected.id)}>{saved.includes(selected.id) ? <Check/> : <Plus/>}</button><button className="round-action"><ThumbsUp/></button></div>
        </div>
        <p className="demo-note">Video mẫu minh họa trình phát. Nguồn phim thực tế sẽ được kết nối ở giai đoạn backend.</p>
      </section>
    </div>}
  </div>;
}

export default App;