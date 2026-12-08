import { useState } from "react";
import { supabase } from "../lib/supabase.js";
import { X, LogOut, ShieldCheck } from "lucide-react";

export default function AuthModal({ user, onClose, onSignedOut }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (!supabase) {
      setMessage("Chưa kết nối Supabase. Hãy cấu hình VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: name } },
        });
        if (error) throw error;
        setMessage(data.session ? "Tạo tài khoản thành công." : "Kiểm tra email để xác nhận tài khoản.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onClose();
      }
    } catch (error) {
      setMessage(error.message || "Không thể xác thực. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
    else { onSignedOut(); onClose(); }
  }

  return <div className="modal-backdrop auth-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="auth-modal" role="dialog" aria-modal="true" aria-label="Tài khoản HC.Clip">
      <button className="modal-close" onClick={onClose} aria-label="Đóng"><X /></button>
      {user ? <>
        <div className="auth-symbol"><ShieldCheck /></div>
        <p className="section-kicker">TÀI KHOẢN HC.CLIP</p>
        <h2>Xin chào!</h2>
        <p className="auth-subtitle">{user.email}</p>
        <button className="btn btn-light auth-submit" onClick={signOut}><LogOut size={17}/> Đăng xuất</button>
      </> : <>
        <div className="auth-symbol"><span>HC</span></div>
        <p className="section-kicker">THAM GIA HC.CLIP</p>
        <h2>{mode === "signin" ? "Đăng nhập" : "Tạo tài khoản"}</h2>
        <p className="auth-subtitle">Đăng nhập để lưu danh sách và tiếp tục xem.</p>
        <form onSubmit={submit} className="auth-form">
          {mode === "signup" && <input value={name} onChange={e => setName(e.target.value)} placeholder="Tên hiển thị" autoComplete="name" />}
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" autoComplete="email" />
          <input type="password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder="Mật khẩu (ít nhất 8 ký tự)" autoComplete={mode === "signin" ? "current-password" : "new-password"} />
          <button className="btn btn-light auth-submit" disabled={busy}>{busy ? "Đang xử lý..." : mode === "signin" ? "Đăng nhập" : "Đăng ký"}</button>
        </form>
        {message && <p className="auth-message" role="status">{message}</p>}
        <p className="auth-switch">{mode === "signin" ? "Chưa có tài khoản?" : "Đã có tài khoản?"} <button onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(""); }}>{mode === "signin" ? "Đăng ký" : "Đăng nhập"}</button></p>
      </>}
      {!user && !supabase && <p className="auth-hint">Chế độ demo: cần cấu hình Supabase để bật xác thực thật.</p>}
    </section>
  </div>;
}
