import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import AdminPanel from "./AdminPanel.jsx";

export default function AdminLoginPage({ onBack }) {
  const telegramWidgetRef = useRef(null);\n  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("error");

  async function checkAdmin(user) {
    if (!supabase || !user) {
      setAuthorized(false);
      return false;
    }
    const { data, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (error) throw error;
    const allowed = data?.role === "admin";
    setAuthorized(allowed);
    return allowed;
  }

  useEffect(() => {
    const container = telegramWidgetRef.current;
    if (!container) return;
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.setAttribute("data-telegram-login", "HC.Clip_bot");
    script.setAttribute("data-size", "large");
    script.setAttribute("data-userpic", "false");
    script.setAttribute("data-auth-url", "https://sidvcjgfdnmspvwwalmj.supabase.co/functions/v1/telegram-auth");
    container.appendChild(script);
    return () => { container.replaceChildren(); };
  }, []);

  useEffect(() => {
    let alive = true;
    async function restoreSession() {
      if (!supabase) return;
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.user) return;
      try {
        const { data: profile, error: roleError } = await supabase
          .from("profiles").select("role").eq("id", data.session.user.id).maybeSingle();
        if (roleError) throw roleError;
        if (alive && profile?.role === "admin") setAuthorized(true);
        else if (alive) setMessage("Tài khoản hiện tại không có quyền quản trị HC.Clip.");
      } catch (error) {
        if (alive) setMessage(error.message || "Không thể kiểm tra quyền quản trị.");
      }
    }
    restoreSession();
    return () => { alive = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (!supabase) {
      setMessage("HC.Clip chưa được cấu hình Supabase Auth.");
      setMessageType("error");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      const allowed = await checkAdmin(data.user);
      if (!allowed) {
        await supabase.auth.signOut();
        setPassword("");
        throw new Error("Tài khoản này chưa được cấp quyền admin. Hãy liên hệ quản trị viên.");
      }
    } catch (error) {
      setMessage(error.message || "Đăng nhập thất bại. Vui lòng kiểm tra email và mật khẩu.");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  }

  if (authorized) return <AdminPanel onClose={onBack} />;

  return <main className="admin-login-screen">
    <section className="admin-login-card">
      <button className="admin-login-back" onClick={onBack}><ArrowLeft size={16}/> Về trang chủ</button>
      <div className="admin-login-brand"><span>HC</span><b>CLIP</b></div>
      <div className="admin-login-icon"><ShieldCheck size={27}/></div>
      <p className="section-kicker">KHU VỰC BẢO MẬT</p>
      <h1>Đăng nhập quản trị</h1>
      <p className="admin-login-subtitle">Chỉ tài khoản đã được cấp quyền admin mới có thể truy cập Video Studio.</p>
      <form onSubmit={submit}>
        <label>Email quản trị
          <input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@example.com"/>
        </label>
        <label>Mật khẩu
          <span className="admin-login-password">
            <input type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Nhập mật khẩu"/>
            <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
          </span>
        </label>
        <button className="admin-login-submit" disabled={busy || !supabase}><LockKeyhole size={17}/>{busy ? "Đang xác thực..." : "Đăng nhập quản trị"}</button>
      </form>
      <div className="admin-login-divider"><span>HOẶC</span></div>
      <div className="admin-telegram-widget" ref={telegramWidgetRef} />
      <p className="admin-telegram-hint">Xác minh trực tiếp bằng Telegram. Chỉ Telegram ID quản trị được phép truy cập.</p>
      {message && <p className={`admin-login-message ${messageType}`} role="alert">{message}</p>}
      <p className="admin-login-note">Quyền truy cập được xác minh trực tiếp bằng vai trò trong Supabase. Không có mật khẩu admin mặc định.</p>
    </section>
    <footer className="admin-login-footer">HC.CLIP · ADMIN CONSOLE</footer>
  </main>;
}
