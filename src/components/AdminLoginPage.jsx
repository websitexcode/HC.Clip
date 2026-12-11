import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, LoaderCircle, ShieldCheck, Smartphone } from "lucide-react";
import AdminPanel from "./AdminPanel.jsx";

const BASE = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
const API = `${BASE}/functions/v1/telegram-dashboard`;
async function request(body) {
  const response = await fetch(API, { method:"POST", headers:{"content-type":"application/json", apikey:KEY}, body:JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.error || "Không thể kết nối máy chủ xác thực.");
  return data;
}
export default function AdminLoginPage({ onBack, renderAuthorized }) {
  const [authorized,setAuthorized]=useState(false);
  const [code,setCode]=useState("");
  const [expires,setExpires]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [phase,setPhase]=useState("start");

  useEffect(()=>{
    const token=localStorage.getItem("hcclip_telegram_admin_session");
    if(!token) return;
    request({action:"status"}).catch(()=>{});
    fetch(API,{method:"POST",headers:{"content-type":"application/json",apikey:KEY,authorization:`Bearer ${token}`},body:JSON.stringify({action:"status"})})
      .then(r=>r.json()).then(data=>{if(data.ok)setAuthorized(true);else localStorage.removeItem("hcclip_telegram_admin_session");})
      .catch(()=>localStorage.removeItem("hcclip_telegram_admin_session"));
  },[]);

  async function startLogin(){
    setBusy(true);setMessage("");
    try{const data=await request({action:"login_start"});setCode(data.code);setExpires(data.expires_at);setPhase("waiting");}
    catch(e){setMessage(e.message);}
    finally{setBusy(false);}
  }

  useEffect(()=>{
    if(phase!=="waiting" || !code) return;
    let active=true;
    const poll=async()=>{
      try{
        const data=await request({action:"login_status",code});
        if(!active)return;
        if(data.status==="verified" && data.session_token){
          localStorage.setItem("hcclip_telegram_admin_session",data.session_token);
          setAuthorized(true);setMessage("Telegram admin đã xác minh.");
        }else if(data.status==="expired"){
          setPhase("start");setMessage("Mã đăng nhập đã hết hạn. Hãy tạo mã mới.");
        }
      }catch(e){if(active)setMessage(e.message);}
    };
    poll();
    const timer=setInterval(poll,1800);
    return()=>{active=false;clearInterval(timer);};
  },[phase,code]);

  async function logout(){
    const token=localStorage.getItem("hcclip_telegram_admin_session");
    try{await fetch(API,{method:"POST",headers:{"content-type":"application/json",apikey:KEY,authorization:`Bearer ${token}`},body:JSON.stringify({action:"logout"})});}catch{}
    localStorage.removeItem("hcclip_telegram_admin_session");setAuthorized(false);setPhase("start");setCode("");
  }

  if(authorized) return renderAuthorized ? renderAuthorized() : <AdminPanel onClose={async()=>{await logout();onBack?.();}} />;
  return <main className="admin-login-screen"><section className="admin-login-card">
    <button className="admin-login-back" onClick={onBack}><ArrowLeft size={16}/> Về trang chủ</button>
    <div className="admin-login-brand"><span>HC</span><b>CLIP</b></div>
    <div className="admin-login-icon"><ShieldCheck size={27}/></div>
    <p className="section-kicker">TELEGRAM ADMIN AUTH</p>
    <h1>Đăng nhập quản trị</h1>
    <p className="admin-login-subtitle">Không dùng email hoặc mật khẩu. Xác nhận đăng nhập trực tiếp bằng tài khoản Telegram quản trị.</p>
    {phase==="start" ? <button className="admin-login-submit" disabled={busy || !KEY} onClick={startLogin}><Smartphone size={18}/>{busy?"Đang tạo mã...":"Tạo mã đăng nhập Telegram"}</button> : <div className="telegram-login-code">
      <p>Mở bot <a href="https://t.me/hc_clip_bot" target="_blank" rel="noreferrer">@hc_clip_bot</a> và gửi lệnh:</p>
      <strong>{`/login ${code}`}</strong>
      <small>Mã chỉ dùng một lần và hết hạn lúc {new Date(expires).toLocaleTimeString("vi-VN")}.</small>
      <div className="telegram-login-wait"><LoaderCircle size={17}/> Đang chờ bot xác minh...</div>
      <button className="bot-secondary" onClick={()=>{setPhase("start");setCode("");}}>Hủy mã này</button>
    </div>}
    {message && <p className="admin-login-message" role="status">{message}</p>}
    <p className="admin-login-note">Chỉ Telegram ID quản trị đã cấu hình trên máy chủ mới được cấp phiên. Phiên có thời hạn và có thể thu hồi.</p>
  </section><footer className="admin-login-footer">HC.CLIP · ADMIN CONSOLE</footer></main>;
}
