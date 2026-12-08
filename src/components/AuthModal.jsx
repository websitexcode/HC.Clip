import { useState } from "react";
import { supabase } from "../lib/supabase.js";
import { ArrowLeft, Clapperboard, Eye, EyeOff, Film, LogOut, ShieldCheck, Sparkles, X } from "lucide-react";

const redirectUrl = () => `${window.location.origin}${import.meta.env.BASE_URL}`;

export default function AuthModal({ user, onClose, onSignedOut }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");

  function changeMode(nextMode) {
    setMode(nextMode);
    setMessage("");
    setMessageType("info");
  }

  async function submit(event) {
    event.preventDefault();
    if (!supabase) {
      setMessage("HC.Clip chưa kết nối dịch vụ xác thực. Vui lòng thử lại sau.");
      setMessageType("error");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: redirectUrl() },
        });
        if (error) throw error;
        setMessage(data.session ? "Tài khoản đã được tạo. Chào mừng bạn đến với HC.Clip!" : "Tài khoản đã sẵn sàng. Hãy mở email để xác nhận và bắt đầu khám phá HC.Clip.");
      } else if (mode === "recovery") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectUrl() });
        if (error) throw error;
        setMessage("Nếu email tồn tại, hướng dẫn đặt lại mật khẩu sẽ được gửi đến hộp thư của bạn.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        onClose();
      }
      setMessageType("success");
    } catch (error) {
      setMessage(error.message || "Không thể xác thực. Vui lòng thử lại.");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage(error.message);
      setMessageType("error");
    } else {
      onSignedOut();
      onClose();
    }
  }

  const heading = mode === "signup" ? "Tạo tài khoản" : mode === "recovery" ? "Khôi phục mật khẩu" : "Chào mừng trở lại";
  const submitLabel = mode === "signup" ? "Tạo tài khoản HC.Clip" : mode === "recovery" ? "Gửi liên kết khôi phục" : "Đăng nhập";

  return <div className="modal-backdrop auth-backdrop auth-page-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="auth-page" role="dialog" aria-modal="true" aria-label="Đăng nhập HC.Clip">
      <button className="auth-page-close" onClick={onClose} aria-label="Đóng"><X /></button>
      <aside className="auth-visual">
        <a className="auth-brand" href="#" onClick={e => { e.preventDefault(); onClose(); }}><span className="brand-mark">HC</span><span>CLIP</span></a>
        <div className="auth-visual-copy">
          <span className="auth-visual-kicker"><Sparkles size={14}/> YOUR ENTERTAINMENT, YOUR WORLD</span>
          <h1>Mỗi khoảnh khắc.<br/><em>Một câu chuyện.</em></h1>
          <p>Khám phá thế giới video được tuyển chọn dành riêng cho bạn.</p>
        </div>
        <div className="auth-visual-bottom"><span><Film size={15}/> HC.CLIP ORIGINAL</span><span>© 2026 HC.Clip</span></div>
      </aside>
      <div className="auth-panel">
        {user ? <>
          <div className="auth-symbol"><ShieldCheck size={25}/></div>
          <p className="section-kicker">TÀI KHOẢN HC.CLIP</p>
          <h2>Xin chào!</h2>
          <p className="auth-subtitle">{user.email}</p>
          <button className="btn btn-light auth-submit" onClick={signOut}><LogOut size={17}/> Đăng xuất</button>
        </> : <>
          <button className="auth-back-link" onClick={() => mode === "recovery" ? changeMode("signin") : onClose()}><ArrowLeft size={16}/> {mode === "recovery" ? "Quay lại đăng nhập" : "Quay lại HC.Clip"}</button>
          <div className="auth-symbol"><Clapperboard size={25}/></div>
          <p className="section-kicker">{mode === "signup" ? "GIA NHẬP CỘNG ĐỒNG" : mode === "recovery" ? "LẤY LẠI QUYỀN TRUY CẬP" : "ĐĂNG NHẬP ĐỂ TIẾP TỤC"}</p>
          <h2>{heading}</h2>
          <p className="auth-subtitle">{mode === "signup" ? "Tạo tài khoản để lưu video và tiếp tục xem mọi lúc." : mode === "recovery" ? "Nhập email của bạn, chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu." : "Tiếp tục hành trình giải trí của bạn trên HC.Clip."}</p>
          <form onSubmit={submit} className="auth-form">
            {mode === "signup" && <label className="auth-field"><span>Tên hiển thị</span><input value={name} onChange={e => setName(e.target.value)} placeholder="Tên của bạn" autoComplete="name" required /></label>}
            <label className="auth-field"><span>Địa chỉ email</span><input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" /></label>
            {mode !== "recovery" && <label className="auth-field"><span>Mật khẩu</span><div className="auth-password"><input type={showPassword ? "text" : "password"} required minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder="Ít nhất 8 ký tự" autoComplete={mode === "signin" ? "current-password" : "new-password"} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>}
            {mode === "signin" && <button type="button" className="auth-forgot" onClick={() => changeMode("recovery")}>Quên mật khẩu?</button>}
            <button className="btn btn-light auth-submit" disabled={busy}>{busy ? "Đang xử lý..." : submitLabel}</button>
          </form>
          {message && <p className={`auth-message ${messageType}`} role="status">{message}</p>}
          {mode !== "recovery" && <p className="auth-switch">{mode === "signin" ? "Bạn chưa có tài khoản?" : "Bạn đã có tài khoản?"} <button onClick={() => changeMode(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? "Đăng ký ngay" : "Đăng nhập"}</button></p>}
        </>}
        {!supabase && <p className="auth-hint">Chế độ xem trước: xác thực sẽ hoạt động khi Supabase được cấu hình.</p>}
        <p className="auth-legal">Bằng việc tiếp tục, bạn đồng ý với các điều khoản sử dụng và chính sách bảo mật của HC.Clip.</p>
      </div>
    </section>
  </div>;
}
