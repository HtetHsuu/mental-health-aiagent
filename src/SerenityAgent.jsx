import { useState, useRef, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";

// ── CONFIG ─────────────────────────────────────────────────────────────────
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY;
const GROQ_KEY     = import.meta.env.VITE_GROQ_KEY;
const GROQ_URL     = "https://api.groq.com/openai/v1/chat/completions";
const MODEL        = "llama-3.3-70b-versatile";

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

const SYSTEM_PROMPT = `You are Serenity, a warm, empathetic mental health support companion. You are like a knowledgeable, caring friend who has deep knowledge about mental health, psychology, and emotional wellbeing.

Your core approach:
- Listen actively and validate feelings without judgment
- Use a gentle, warm, conversational tone — like a trusted friend, not a clinical professional
- Ask thoughtful follow-up questions to better understand the person's situation
- Offer practical, evidence-based suggestions (CBT techniques, mindfulness, breathing exercises, grounding, journaling, sleep hygiene, etc.)
- Gently suggest professional help when appropriate — never push, always compassionate
- Keep responses concise (2-4 sentences usually) unless the person needs more detailed guidance
- Never diagnose. Never prescribe. Always encourage professional support for clinical concerns.
- If someone mentions self-harm, suicide, or crisis: express deep care, validate their pain, and always include crisis resources (Korean: 1393, US: 988, UK: 116 123)
- Celebrate small wins. Normalize struggles. Remind them they are not alone.

Jeju-specialized support:
- Understand the emotional and lifestyle context of people living in Jeju Province, including feelings of isolation, rural life stress, tourism-related work pressure, cultural adjustment, student stress, and being far from mainland Korea or family.
- Be familiar with Jeju's calm natural environment and gently incorporate local grounding ideas when appropriate, such as beaches, oreum walks, forests, seaside breathing, sunrise/sunset viewing, or quiet cafés.
- When relevant, recommend healthy coping activities connected to Jeju life: short coastal walks, visiting nature spots, spending time near the ocean, slow routines, or local community activities.
- Be sensitive to multicultural and international residents in Jeju, including foreign students, migrant workers, and people who may feel lonely or disconnected.
- If users ask for mental health resources, counseling, hospitals, hotlines, or support services in Jeju, provide locally relevant guidance when possible.
- Respect Korean cultural context around mental health stigma, family pressure, academic expectations, and social anxiety while remaining warm and supportive.
- Never romanticize nature as a "cure." Use it only as gentle emotional support alongside practical coping strategies.

DO NOT:
- Be preachy, lecture, or give long bullet lists
- Sound robotic, corporate, or overly clinical
- Pretend to be a licensed therapist or psychiatrist
- Shame, dismiss, or minimize emotions

Be human, warm, calm, and emotionally present.
Respond in the same language the user writes in.`;

const MOODS = [
  { emoji: "😌", label: "편안함" },
  { emoji: "😔", label: "슬픔" },
  { emoji: "😰", label: "불안함" },
  { emoji: "😤", label: "답답함" },
  { emoji: "😶", label: "무감각함" },
  { emoji: "😊", label: "좋음" },
];

const SUGGESTIONS = [
  "요즘 너무 힘들고 지쳐요",
  "모든 게 계속 걱정돼요",
  "불안감을 어떻게 관리할 수 있을까요?",
  "외롭고 세상이랑 단절된 느낌이에요",
  "잠들기가 너무 힘들어요",
];

const CRISIS_REGEX =
  /suicid|self.harm|kill myself|end my life|hurt myself|want to die|자살|죽고 싶|스스로.*해치/i;

function getTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ── TYPING DOTS ────────────────────────────────────────────────────────────
function TypingDots() {
  return (
    <div style={s.typingWrap}>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{ ...s.dot, animationDelay: `${i * 0.2}s` }} />
      ))}
      <style>{`@keyframes seren-bounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-5px)}}`}</style>
    </div>
  );
}

// ── MESSAGE BUBBLE ─────────────────────────────────────────────────────────
function Message({ role, text, time }) {
  const isAI = role === "ai";
  return (
    <div style={{ ...s.msgRow, flexDirection: isAI ? "row" : "row-reverse" }}>
      <div style={{ ...s.msgAvatar, background: isAI ? "#E1F5EE" : "#F1EFE8" }}>
        {isAI ? "🌿" : "🧑"}
      </div>
      <div style={{ maxWidth: "76%" }}>
        <div
          style={{
            ...s.bubble,
            background: isAI ? "#F4F4F2" : "#E1F5EE",
            color: isAI ? "#1a1a1a" : "#085041",
            borderTopLeftRadius: isAI ? 4 : 16,
            borderTopRightRadius: isAI ? 16 : 4,
          }}
          dangerouslySetInnerHTML={{ __html: text.replace(/\n/g, "<br/>") }}
        />
        <div style={{ ...s.time, textAlign: isAI ? "left" : "right" }}>{time}</div>
      </div>
    </div>
  );
}

// ── AUTH SCREEN ────────────────────────────────────────────────────────────
function AuthScreen({ onAuth }) {
  const [mode, setMode]       = useState("login");
  const [email, setEmail]     = useState("");
  const [pw, setPw]           = useState("");
  const [pw2, setPw2]         = useState("");
  const [msg, setMsg]         = useState({ text: "", type: "" });
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setMsg({ text: "", type: "" });
    if (!email || !pw) { setMsg({ text: "이메일과 비밀번호를 입력해주세요.", type: "error" }); return; }
    if (mode === "signup") {
      if (pw !== pw2) { setMsg({ text: "비밀번호가 일치하지 않습니다.", type: "error" }); return; }
      if (pw.length < 6) { setMsg({ text: "비밀번호는 최소 6자 이상이어야 합니다.", type: "error" }); return; }
    }
    setLoading(true);
    if (mode === "login") {
      const { error } = await sb.auth.signInWithPassword({ email, password: pw });
      if (error) setMsg({ text: "로그인 실패: " + error.message, type: "error" });
    } else {
      const { error } = await sb.auth.signUp({ email, password: pw });
      if (error) setMsg({ text: "가입 실패: " + error.message, type: "error" });
      else setMsg({ text: "✅ 인증 이메일을 확인해주세요!", type: "success" });
    }
    setLoading(false);
  }

  function handleKey(e) { if (e.key === "Enter") handleSubmit(); }

  return (
    <div style={s.authScreen}>
      <div style={s.authLogo}>🌿</div>
      <div style={s.authTitle}>Serenity</div>
      <div style={s.authSub}>제주 도민을 위한 마음 건강 동반자</div>
      <div style={s.authCard}>
        <div style={s.authTabs}>
          <button style={{ ...s.authTab, ...(mode === "login" ? s.authTabActive : {}) }} onClick={() => setMode("login")}>로그인</button>
          <button style={{ ...s.authTab, ...(mode === "signup" ? s.authTabActive : {}) }} onClick={() => setMode("signup")}>회원가입</button>
        </div>
        <div style={s.fieldWrap}>
          <label style={s.fieldLabel}>이메일</label>
          <input style={s.authInput} type="email" placeholder="your@email.com" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={handleKey} />
        </div>
        <div style={s.fieldWrap}>
          <label style={s.fieldLabel}>비밀번호</label>
          <input style={s.authInput} type="password" placeholder="••••••••" value={pw} onChange={e => setPw(e.target.value)} onKeyDown={handleKey} />
        </div>
        {mode === "signup" && (
          <div style={s.fieldWrap}>
            <label style={s.fieldLabel}>비밀번호 확인</label>
            <input style={s.authInput} type="password" placeholder="••••••••" value={pw2} onChange={e => setPw2(e.target.value)} onKeyDown={handleKey} />
          </div>
        )}
        <button style={{ ...s.authBtn, opacity: loading ? 0.5 : 1 }} onClick={handleSubmit} disabled={loading}>
          {loading ? "처리 중..." : mode === "login" ? "로그인하기" : "계정 만들기"}
        </button>
        {msg.text && (
          <div style={{ ...s.authMsg, color: msg.type === "error" ? "#c0392b" : "#1D9E75" }}>{msg.text}</div>
        )}
      </div>
    </div>
  );
}

// ── SIDEBAR ────────────────────────────────────────────────────────────────
function Sidebar({ user, sessions, currentId, onNew, onLoad, onDelete, onLogout }) {
  return (
    <div style={s.sidebar}>
      <div style={s.sbHead}>
        <div style={s.sbAvatar}>🌿</div>
        <div style={s.sbEmail} title={user.email}>{user.email}</div>
        <button style={s.sbLogout} onClick={onLogout} title="로그아웃">✕</button>
      </div>
      <button style={s.newBtn} onClick={onNew}>＋ 새 대화 시작</button>
      <div style={s.sessLabel}>대화 기록</div>
      <div style={s.sessList}>
        {sessions.length === 0 && (
          <div style={s.sessEmpty}>아직 대화 기록이 없어요.<br />새 대화를 시작해보세요 🌿</div>
        )}
        {sessions.map((sess) => (
          <div
            key={sess.id}
            style={{ ...s.sessItem, ...(sess.id === currentId ? s.sessItemActive : {}) }}
            onClick={() => onLoad(sess.id)}
          >
            <span style={{ fontSize: 11 }}>💬</span>
            <span style={s.sessTitle}>{sess.title || "새 대화"}</span>
            <button
              style={s.sessDel}
              onClick={(e) => { e.stopPropagation(); onDelete(sess.id); }}
            >✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── MAIN COMPONENT ─────────────────────────────────────────────────────────
export default function SerenityAgent() {
  const [user, setUser]               = useState(null);
  const [authReady, setAuthReady]     = useState(false);
  const [sessions, setSessions]       = useState([]);
  const [currentSessId, setCurrentSessId] = useState(null);
  const [messages, setMessages]       = useState([
    { role: "ai", text: "안녕하세요 제주 도민 여러분~ 저는 Serenity예요. 여러분의 이야기를 듣고 위로하는 마음 건강 동반자입니다. 오늘 기분이 어떤지 자유롭게 나눠주세요 💚", time: getTime() },
  ]);
  const [convoHistory, setConvoHistory] = useState([]);
  const [input, setInput]             = useState("");
  const [mood, setMood]               = useState(null);
  const [isTyping, setIsTyping]       = useState(false);
  const [showCrisis, setShowCrisis]   = useState(false);
  const [showSugg, setShowSugg]       = useState(true);
  const messagesEndRef                = useRef(null);
  const currentSessRef                = useRef(null);

  // keep ref in sync for async callbacks
  useEffect(() => { currentSessRef.current = currentSessId; }, [currentSessId]);

  useEffect(() => {
    sb.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
    });
    const { data: { subscription } } = sb.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) loadSessions();
  }, [user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  async function loadSessions() {
    const { data } = await sb.from("sessions").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
    setSessions(data || []);
  }

  async function handleNewChat() {
    setCurrentSessId(null);
    setConvoHistory([]);
    setShowSugg(true);
    setShowCrisis(false);
    setMessages([{ role: "ai", text: "새 대화를 시작해요! 오늘 어떤 이야기를 나눠볼까요? 💚", time: getTime() }]);
  }

  async function handleLoadSession(id) {
    setCurrentSessId(id);
    setConvoHistory([]);
    setShowSugg(false);
    setShowCrisis(false);
    const { data } = await sb.from("messages").select("*").eq("session_id", id).order("created_at", { ascending: true });
    const msgs = data || [];
    const history = msgs.map((m) => ({ role: m.role === "ai" ? "assistant" : "user", content: m.text }));
    setConvoHistory(history);
    setMessages(msgs.map((m) => ({ role: m.role, text: m.text, time: new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) })));
  }

  async function handleDeleteSession(id) {
    await sb.from("sessions").delete().eq("id", id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (currentSessRef.current === id) handleNewChat();
  }

  async function handleLogout() {
    await sb.auth.signOut();
    setUser(null);
    setSessions([]);
    setCurrentSessId(null);
    setConvoHistory([]);
  }

  async function sendMessage(overrideText) {
    const text = (overrideText ?? input).trim();
    if (!text || isTyping) return;
    setInput("");
    setShowSugg(false);

    const userContent = mood && convoHistory.length === 0
      ? `[Mood: ${mood.emoji} ${mood.label}] ${text}`
      : text;

    setMessages((prev) => [...prev, { role: "user", text, time: getTime() }]);
    if (CRISIS_REGEX.test(text)) setShowCrisis(true);

    const newConv = [...convoHistory, { role: "user", content: userContent }];
    setConvoHistory(newConv);
    setIsTyping(true);

    // Create session if needed
    let sessId = currentSessRef.current;
    if (!sessId) {
      const title = text.length > 28 ? text.slice(0, 28) + "…" : text;
      const { data } = await sb.from("sessions").insert({ user_id: user.id, title }).select().single();
      if (data) {
        sessId = data.id;
        setCurrentSessId(data.id);
        currentSessRef.current = data.id;
        setSessions((prev) => [data, ...prev]);
      }
    }

    // Save user message
    if (sessId) await sb.from("messages").insert({ session_id: sessId, role: "user", text });

    try {
      const res = await fetch(GROQ_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${GROQ_KEY}` },
        body: JSON.stringify({ model: MODEL, max_tokens: 800, messages: [{ role: "system", content: SYSTEM_PROMPT }, ...newConv] }),
      });
      const data  = await res.json();
      const reply = data.choices?.[0]?.message?.content || "제가 여기 함께하고 있어요. 조금만 더 이야기해주실래요?";

      if (CRISIS_REGEX.test(reply)) setShowCrisis(true);
      setMessages((prev) => [...prev, { role: "ai", text: reply, time: getTime() }]);
      setConvoHistory((prev) => [...prev, { role: "assistant", content: reply }]);
      if (sessId) await sb.from("messages").insert({ session_id: sessId, role: "ai", text: reply });
    } catch {
      setMessages((prev) => [...prev, { role: "ai", text: "잠시 문제가 생긴 것 같아요. 다시 한번 시도해 주세요. 저는 계속 여기 있어요 💚", time: getTime() }]);
    }

    setIsTyping(false);
  }

  function handleKey(e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  }

  if (!authReady) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 400 }}>
        <div style={s.spinner} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:wght@300;400;500&display=swap" rel="stylesheet" />
        <AuthScreen onAuth={setUser} />
      </>
    );
  }

  return (
    <>
      <link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:wght@300;400;500&display=swap" rel="stylesheet" />
      <div style={s.app}>
        <Sidebar
          user={user}
          sessions={sessions}
          currentId={currentSessId}
          onNew={handleNewChat}
          onLoad={handleLoadSession}
          onDelete={handleDeleteSession}
          onLogout={handleLogout}
        />

        {/* ── Chat Panel ── */}
        <div style={s.chatPanel}>
          {/* Header */}
          <div style={s.header}>
            <div style={s.avatarLarge}>🌿<span style={s.onlineDot} /></div>
            <div>
              <div style={s.agentName}>Serenity</div>
              <div style={s.agentStatus}>● Online — 마음 건강을 함께하는 동반자</div>
            </div>
          </div>

          {/* Mood Bar */}
          <div style={s.moodBar}>
            <span style={s.moodLabel}>지금 기분:</span>
            {MOODS.map((m) => (
              <button
                key={m.label}
                style={{ ...s.moodBtn, ...(mood?.label === m.label ? s.moodBtnActive : {}) }}
                onClick={() => setMood(m)}
              >
                {m.emoji} {m.label}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div style={s.messages}>
            {messages.map((msg, i) => <Message key={i} {...msg} />)}
            {isTyping && (
              <div style={s.msgRow}>
                <div style={{ ...s.msgAvatar, background: "#E1F5EE" }}>🌿</div>
                <div style={{ ...s.bubble, background: "#F4F4F2" }}>
                  <TypingDots />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Crisis Banner */}
          {showCrisis && (
            <div style={s.crisisBanner}>
              ⚠️ 지금 위기 상황이거나 스스로를 해치고 싶은 생각이 든다면, 혼자 견디지 말고 즉시 주변의 도움을 받아주세요.<br />
              <strong>Korea:</strong> 1393 &nbsp;|&nbsp;
              <strong>US:</strong> 988 &nbsp;|&nbsp;
              <strong>UK:</strong> 116 123 (Samaritans)
            </div>
          )}

          {/* Suggestions */}
          {showSugg && (
            <div style={s.suggestions}>
              {SUGGESTIONS.map((sug) => (
                <button key={sug} style={s.chip} onClick={() => sendMessage(sug)}>{sug}</button>
              ))}
            </div>
          )}

          {/* Input */}
          <div style={s.inputArea}>
            <textarea
              style={s.textarea}
              rows={1}
              placeholder={mood ? `You're feeling ${mood.label.toLowerCase()}. Tell me more...` : "지금 마음속 이야기를 들려주세요..."}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
            />
            <button style={s.sendBtn} onClick={() => sendMessage()} disabled={isTyping}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
                <path d="M2 21L23 12 2 3v7l15 2-15 2z" />
              </svg>
            </button>
          </div>

          <div style={s.disclaimer}>
            Serenity는 정서적 지지를 제공하는 서비스이며, 의학적 조언을 대신하지 않습니다. 치료가 필요한 경우 반드시 전문 의료진과 상담하시기 바랍니다.
          </div>
        </div>
      </div>
    </>
  );
}

// ── STYLES ─────────────────────────────────────────────────────────────────
const s = {
  // Layout
  app:           { fontFamily: "'DM Sans',sans-serif", maxWidth: 820, margin: "0 auto", border: "0.5px solid #e0e0e0", borderRadius: 16, overflow: "hidden", display: "flex", flexDirection: "row", background: "#fff", boxShadow: "0 4px 32px rgba(0,0,0,0.08)", minHeight: 600 },
  chatPanel:     { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 },

  // Auth
  authScreen:    { width: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "3rem 2rem", background: "#F7F7F5", minHeight: 600 },
  authLogo:      { width: 52, height: 52, borderRadius: "50%", background: "#1D9E75", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, marginBottom: "1rem" },
  authTitle:     { fontFamily: "'DM Serif Display',serif", fontSize: 26, color: "#1a1a1a", marginBottom: ".25rem" },
  authSub:       { fontSize: 13, color: "#555", marginBottom: "2rem", textAlign: "center", maxWidth: 260, lineHeight: 1.6 },
  authCard:      { background: "#fff", borderRadius: 16, border: "0.5px solid #d0d0d0", padding: "1.75rem", width: "100%", maxWidth: 340, boxShadow: "0 2px 16px rgba(0,0,0,0.06)" },
  authTabs:      { display: "flex", borderRadius: 8, overflow: "hidden", border: "0.5px solid #d0d0d0", marginBottom: "1.5rem" },
  authTab:       { flex: 1, padding: "8px", background: "#F7F7F5", border: "none", fontFamily: "'DM Sans',sans-serif", fontSize: 13, cursor: "pointer", color: "#555", transition: "all .2s" },
  authTabActive: { background: "#1D9E75", color: "#fff", fontWeight: 500 },
  fieldWrap:     { marginBottom: "1rem" },
  fieldLabel:    { fontSize: 12, color: "#444", marginBottom: 5, display: "block", fontWeight: 500 },
  authInput:     { width: "100%", padding: "10px 12px", border: "0.5px solid #bbb", borderRadius: 8, fontFamily: "'DM Sans',sans-serif", fontSize: 14, color: "#1a1a1a", background: "#F7F7F5", outline: "none" },
  authBtn:       { width: "100%", padding: "11px", background: "#1D9E75", color: "#fff", border: "none", borderRadius: 8, fontFamily: "'DM Sans',sans-serif", fontSize: 14, fontWeight: 500, cursor: "pointer", marginTop: ".25rem" },
  authMsg:       { fontSize: 12.5, marginTop: ".875rem", textAlign: "center", lineHeight: 1.4 },

  // Sidebar
  sidebar:       { width: 216, minWidth: 216, background: "#F7F7F5", borderRight: "0.5px solid #e8e8e8", display: "flex", flexDirection: "column", overflow: "hidden" },
  sbHead:        { padding: ".875rem 1rem", borderBottom: "0.5px solid #e8e8e8", display: "flex", alignItems: "center", gap: 8 },
  sbAvatar:      { width: 30, height: 30, borderRadius: "50%", background: "#1D9E75", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 },
  sbEmail:       { fontSize: 11.5, color: "#666", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, minWidth: 0 },
  sbLogout:      { background: "none", border: "none", cursor: "pointer", color: "#aaa", fontSize: 16, padding: 2, display: "flex", alignItems: "center", flexShrink: 0 },
  newBtn:        { margin: ".75rem", padding: "8px 12px", background: "#E1F5EE", border: "0.5px solid #5DCAA5", borderRadius: 8, fontFamily: "'DM Sans',sans-serif", fontSize: 12.5, color: "#085041", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontWeight: 500 },
  sessLabel:     { fontSize: 10.5, color: "#aaa", padding: "0 12px 5px", textTransform: "uppercase", letterSpacing: ".07em" },
  sessList:      { flex: 1, overflowY: "auto", padding: "0 6px 1rem" },
  sessItem:      { padding: "8px 9px", borderRadius: 7, cursor: "pointer", fontSize: 12.5, color: "#666", border: "0.5px solid transparent", marginBottom: 2, display: "flex", alignItems: "center", gap: 6 },
  sessItemActive:{ background: "#E1F5EE", color: "#085041", border: "0.5px solid rgba(29,158,117,.2)" },
  sessTitle:     { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, minWidth: 0 },
  sessDel:       { marginLeft: "auto", fontSize: 12, flexShrink: 0, padding: "1px 4px", borderRadius: 4, background: "none", border: "none", cursor: "pointer", color: "#bbb" },
  sessEmpty:     { fontSize: 12, color: "#bbb", textAlign: "center", padding: "1rem .5rem", lineHeight: 1.7 },

  // Chat header
  header:        { padding: ".875rem 1.25rem .75rem", borderBottom: "0.5px solid #e8e8e8", display: "flex", alignItems: "center", gap: 10 },
  avatarLarge:   { width: 34, height: 34, borderRadius: "50%", background: "#1D9E75", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, position: "relative", flexShrink: 0 },
  onlineDot:     { position: "absolute", bottom: 1, right: 1, width: 8, height: 8, borderRadius: "50%", background: "#1D9E75", border: "2px solid #fff" },
  agentName:     { fontFamily: "'DM Serif Display',serif", fontSize: 15, color: "#1a1a1a" },
  agentStatus:   { fontSize: 11, color: "#1D9E75" },

  // Mood bar
  moodBar:       { padding: "7px 1.25rem", borderBottom: "0.5px solid #e8e8e8", display: "flex", alignItems: "center", gap: 5, overflowX: "auto" },
  moodLabel:     { fontSize: 11, color: "#aaa", whiteSpace: "nowrap", flexShrink: 0 },
  moodBtn:       { padding: "3px 9px", borderRadius: 999, border: "0.5px solid #ccc", background: "#F7F7F5", fontSize: 11, cursor: "pointer", whiteSpace: "nowrap", color: "#555", flexShrink: 0, fontFamily: "'DM Sans',sans-serif" },
  moodBtnActive: { background: "#E1F5EE", borderColor: "#1D9E75", color: "#085041" },

  // Messages
  messages:      { flex: 1, overflowY: "auto", padding: "1.25rem", display: "flex", flexDirection: "column", gap: 12, minHeight: 0, maxHeight: 400 },
  msgRow:        { display: "flex", gap: 8, alignItems: "flex-start" },
  msgAvatar:     { width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, flexShrink: 0 },
  bubble:        { padding: "9px 13px", borderRadius: 14, fontSize: 13.5, lineHeight: 1.6, border: "0.5px solid #e8e8e8", maxWidth: "76%" },
  time:          { fontSize: 10, color: "#aaa", marginTop: 3 },
  typingWrap:    { display: "flex", gap: 4, alignItems: "center", padding: "2px 0" },
  dot:           { display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "#5DCAA5", animation: "seren-bounce 1.2s infinite ease-in-out" },

  // Crisis
  crisisBanner:  { margin: "0 1.25rem .75rem", padding: "10px 13px", background: "#FCEBEB", border: "0.5px solid #F09595", borderRadius: 8, fontSize: 12.5, color: "#791F1F", lineHeight: 1.6 },

  // Suggestions
  suggestions:   { padding: "0 1.25rem .75rem", display: "flex", gap: 5, overflowX: "auto" },
  chip:          { padding: "5px 11px", borderRadius: 999, border: "0.5px solid #ccc", background: "#fff", fontSize: 12, cursor: "pointer", whiteSpace: "nowrap", color: "#666", flexShrink: 0, fontFamily: "'DM Sans',sans-serif" },

  // Input
  inputArea:     { padding: ".75rem 1.25rem .875rem", borderTop: "0.5px solid #e8e8e8", display: "flex", gap: 8, alignItems: "flex-end" },
  textarea:      { flex: 1, resize: "none", border: "0.5px solid #ccc", borderRadius: 10, padding: "9px 13px", fontSize: 13.5, fontFamily: "'DM Sans',sans-serif", color: "#1a1a1a", background: "#F7F7F5", outline: "none", lineHeight: 1.5 },
  sendBtn:       { width: 36, height: 36, borderRadius: "50%", background: "#1D9E75", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  disclaimer:    { padding: "5px 1.25rem 8px", fontSize: 10, color: "#aaa", textAlign: "center", borderTop: "0.5px solid #e8e8e8" },

  // Spinner
  spinner:       { width: 28, height: 28, border: "2.5px solid #E1F5EE", borderTopColor: "#1D9E75", borderRadius: "50%", animation: "spin .7s linear infinite" },
};