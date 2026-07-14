import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { CHAPTERS, FLAT_DAYS } from "./data.js";

/* ─────────────────────────────────────────────
   말트임 · BOARDING PASS EDITION (PWA)
   ───────────────────────────────────────────── */

const T = {
  bg: "#EEF0F3", paper: "#FFFFFF", paperSoft: "#FAFBFC",
  ink: "#152449", inkSoft: "#5B6784", line: "#DDE2EA",
  orange: "#FF5C38", orangePale: "#FFE9E2",
  green: "#0E8C5F", greenPale: "#E2F4EC",
  red: "#D6453D", redPale: "#FBE9E8",
  navyDeep: "#0E1B3A",
};

const MONO = "'IBM Plex Mono', 'SF Mono', ui-monospace, 'Roboto Mono', monospace";
const DISPLAY = "'Black Han Sans', 'Pretendard', -apple-system, sans-serif";
const STORAGE_KEY = "maltuim-state-v1";

/* ───────────── 유틸 ───────────── */

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9' ]/g, " ").split(/\s+/).filter(Boolean);

function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[m][n];
}

function scoreSpeech(target, said) {
  const tw = norm(target);
  const sw = norm(said);
  const used = new Set();
  const wordResults = tw.map((w) => {
    for (let i = 0; i < sw.length; i++) {
      if (used.has(i)) continue;
      const tol = w.length <= 3 ? 0 : w.length <= 6 ? 1 : 2;
      if (lev(w, sw[i]) <= tol) { used.add(i); return { word: w, ok: true }; }
    }
    return { word: w, ok: false };
  });
  const ratio = wordResults.filter((r) => r.ok).length / tw.length;
  return { ratio, wordResults };
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const SPEECH = { rate: 0.92, slow: 0.65 };

function speak(text, rate = SPEECH.rate) {
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const v =
      voices.find((v) => v.lang === "en-US" && /Samantha|Google US/i.test(v.name)) ||
      voices.find((v) => v.lang === "en-US") ||
      voices.find((v) => v.lang.startsWith("en"));
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}

const buzz = (ms = 25) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}

const todayKey = () => new Date().toISOString().slice(0, 10);
const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); };

/* ───────────── 핵심 동사 마커 ───────────── */

const VERB_FORMS = {
  GET: "get|gets|got|gotten|getting",
  HAVE: "have|has|had|having",
  TAKE: "take|takes|took|taken|taking",
  MAKE: "make|makes|made|making",
  GO: "go|goes|went|gone|going",
  COME: "come|comes|came|coming",
  DO: "do|does|did|done|doing",
  GIVE: "give|gives|gave|given|giving",
  PUT: "put|puts|putting",
  KEEP: "keep|keeps|kept|keeping",
  UP: "up", OUT: "out", ON: "on", OFF: "off",
  IN: "in|into", DOWN: "down", BACK: "back", AWAY: "away|around|over",
};

function Hi({ text, verb, size = 28, weight = 800, color = T.ink }) {
  const forms = VERB_FORMS[verb] || VERB_FORMS.GET + "|" + VERB_FORMS.HAVE;
  const re = new RegExp("(\\b(?:" + forms + ")\\b)", "gi");
  const test = new RegExp("^(?:" + forms + ")$", "i");
  const parts = text.split(re);
  return (
    <span style={{ fontSize: size, fontWeight: weight, lineHeight: 1.4, letterSpacing: "-0.01em", color }}>
      {parts.map((p, i) =>
        test.test(p) ? (
          <span key={i} style={{
            background: T.orangePale, color: T.orange, padding: "0 4px",
            borderRadius: 4, boxShadow: `inset 0 -2px 0 ${T.orange}`,
          }}>{p}</span>
        ) : (<span key={i}>{p}</span>)
      )}
    </span>
  );
}

/* ───────────── 공용 ───────────── */

function Btn({ children, onClick, kind = "primary", style, disabled }) {
  const base = {
    border: "none", borderRadius: 12, padding: "15px 22px", fontSize: 16, fontWeight: 800,
    cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.45 : 1, fontFamily: "inherit",
    transition: "transform .08s ease", WebkitTapHighlightColor: "transparent",
  };
  const kinds = {
    primary: { background: T.ink, color: "#fff", boxShadow: "0 4px 14px rgba(21,36,73,.25)" },
    orange: { background: T.orange, color: "#fff", boxShadow: "0 4px 14px rgba(255,92,56,.3)" },
    ghost: { background: T.paper, color: T.ink, border: `1.5px solid ${T.line}` },
  };
  return (
    <button disabled={disabled} onClick={onClick} style={{ ...base, ...kinds[kind], ...style }}
      onMouseDown={(e) => !disabled && (e.currentTarget.style.transform = "scale(.97)")}
      onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
      onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}>
      {children}
    </button>
  );
}

function Mono({ children, style }) {
  return (
    <span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: "0.12em", fontWeight: 700, color: T.inkSoft, textTransform: "uppercase", ...style }}>
      {children}
    </span>
  );
}

function Ticket({ children, stub, style, tilt = 0 }) {
  return (
    <div style={{
      background: T.paper, borderRadius: 14, border: `1px solid ${T.line}`,
      boxShadow: "5px 5px 0 rgba(21,36,73,.09)", overflow: "hidden", position: "relative",
      transform: tilt ? `rotate(${tilt}deg)` : "none", ...style,
    }}>
      <div style={{
        position: "absolute", top: 10, right: -14, fontFamily: MONO, fontSize: 9, fontWeight: 700,
        letterSpacing: "0.3em", color: "rgba(21,36,73,.08)", transform: "rotate(90deg)",
        transformOrigin: "left top", pointerEvents: "none", whiteSpace: "nowrap",
      }}>MALTUIM AIRLINES</div>
      {children}
      {stub && (
        <>
          <div style={{ borderTop: `2px dashed ${T.line}`, position: "relative" }}>
            <div style={S.notchL} /><div style={S.notchR} />
          </div>
          {stub}
        </>
      )}
    </div>
  );
}

function Barcode({ width = 84, height = 22 }) {
  const bars = useMemo(() => Array.from({ length: 26 }, () => 1 + Math.floor(Math.random() * 3)), []);
  return (
    <div style={{ display: "flex", gap: 1.5, alignItems: "stretch", height, width, overflow: "hidden" }}>
      {bars.map((w, i) => (
        <div key={i} style={{ width: w, background: i % 5 === 4 ? "rgba(21,36,73,.35)" : T.ink, flexShrink: 0 }} />
      ))}
    </div>
  );
}

function Stamp({ pass, score }) {
  const c = pass ? T.green : T.red;
  return (
    <div style={{
      display: "inline-flex", flexDirection: "column", alignItems: "center",
      border: `3px solid ${c}`, color: c, borderRadius: 10, padding: "8px 18px",
      transform: "rotate(-7deg)", fontFamily: MONO, fontWeight: 800,
      animation: "stampIn .32s cubic-bezier(.2,1.6,.4,1)", background: pass ? T.greenPale : T.redPale,
    }}>
      <span style={{ fontSize: 18, letterSpacing: "0.18em" }}>{pass ? "PASSED" : "RETRY"}</span>
      <span style={{ fontSize: 12, letterSpacing: "0.1em" }}>{score}점 · {pass ? "통과" : "다시 한번"}</span>
    </div>
  );
}

function Waveform() {
  return (
    <div style={{ display: "flex", gap: 4, alignItems: "flex-end", height: 34 }}>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <div key={i} style={{
          width: 5, borderRadius: 3, background: T.orange,
          animation: `wave 0.9s ease-in-out ${i * 0.09}s infinite`, height: 10,
        }} />
      ))}
    </div>
  );
}

function TipAndNext({ tip, onDone }) {
  return (
    <div style={{ marginTop: 22 }}>
      <div style={{
        background: T.paperSoft, borderLeft: `3px solid ${T.orange}`, borderRadius: "0 10px 10px 0",
        padding: "12px 14px", fontSize: 14, color: T.ink, lineHeight: 1.55,
      }}>
        <Mono style={{ color: T.orange }}>Tip</Mono>
        <div style={{ marginTop: 4 }}>{tip}</div>
      </div>
      <Btn onClick={onDone} style={{ width: "100%", marginTop: 14 }}>다음 →</Btn>
    </div>
  );
}

/* ───────────── 퀴즈 카드들 ───────────── */

function ChoiceCard({ item, onDone }) {
  const [picked, setPicked] = useState(null);
  const opts = useMemo(() => shuffle(item.options.map((t, i) => ({ t, correct: i === item.answer }))), [item]);
  const solved = picked !== null && opts[picked].correct;

  return (
    <div style={S.cardInner}>
      <Mono>Input · 뜻 고르기</Mono>
      <div style={{ margin: "16px 0 8px" }}><Hi text={item.phrase} verb={item.verb} size={32} /></div>
      <button onClick={() => speak(item.phrase)} style={S.listenChip}>▸ 발음 듣기</button>
      <div style={{ color: T.inkSoft, fontSize: 15, margin: "22px 0 12px" }}>{item.question}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {opts.map((o, i) => {
          const isPicked = picked === i;
          let bg = T.paper, bd = T.line, col = T.ink;
          if (picked !== null) {
            if (o.correct) { bg = T.greenPale; bd = T.green; col = T.green; }
            else if (isPicked) { bg = T.redPale; bd = T.red; col = T.red; }
          }
          return (
            <button key={i} onClick={() => { if (solved) return; setPicked(i); buzz(o.correct ? 20 : 60); }}
              style={{ ...S.option, background: bg, border: `1.5px solid ${bd}`, color: col }}>
              {o.t}
            </button>
          );
        })}
      </div>
      {solved && <TipAndNext tip={item.tip} onDone={onDone} />}
      {picked !== null && !solved && <div style={{ color: T.red, fontSize: 14, marginTop: 14 }}>다시 골라보세요!</div>}
    </div>
  );
}

function BlankCard({ item, onDone }) {
  const [fill, setFill] = useState(null);
  const chips = useMemo(() => shuffle(item.chips), [item]);
  const solved = fill === item.answer;

  return (
    <div style={S.cardInner}>
      <Mono>Input · 빈칸 채우기</Mono>
      <div style={{ margin: "18px 0 8px", fontSize: 27, fontWeight: 800, lineHeight: 1.45, color: T.ink }}>
        {item.sentence.map((seg, i) =>
          seg === null ? (
            <span key={i} style={{
              display: "inline-block", minWidth: 74, margin: "0 6px", padding: "2px 10px",
              borderBottom: `3px solid ${solved ? T.green : fill ? T.red : T.orange}`,
              color: solved ? T.green : fill ? T.red : T.inkSoft, textAlign: "center",
            }}>{fill || "?"}</span>
          ) : (<span key={i}>{seg} </span>)
        )}
      </div>
      <div style={{ color: T.inkSoft, fontSize: 15, marginBottom: 26 }}>{item.meaning}</div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {chips.map((c) => (
          <button key={c} onClick={() => { if (solved) return; setFill(c); buzz(c === item.answer ? 20 : 60); }}
            style={{
              ...S.chip,
              background: fill === c ? (c === item.answer ? T.greenPale : T.redPale) : T.paper,
              border: `1.5px solid ${fill === c ? (c === item.answer ? T.green : T.red) : T.line}`,
              color: fill === c ? (c === item.answer ? T.green : T.red) : T.ink,
            }}>{c}</button>
        ))}
      </div>
      {solved && (
        <>
          <button onClick={() => speak(item.sentence.map((s) => (s === null ? item.answer : s)).join(" "))}
            style={{ ...S.listenChip, marginTop: 18 }}>▸ 전체 문장 듣기</button>
          <TipAndNext tip={item.tip} onDone={onDone} />
        </>
      )}
    </div>
  );
}

function OrderCard({ item, onDone }) {
  const [pool, setPool] = useState(() => shuffle(item.words.map((w, i) => ({ w, id: i }))));
  const [built, setBuilt] = useState([]);
  const target = item.words.join(" ");
  const done = built.map((b) => b.w).join(" ") === target;
  const wrong = built.length === item.words.length && !done;

  return (
    <div style={S.cardInner}>
      <Mono>Input · 문장 만들기</Mono>
      <div style={{ color: T.inkSoft, fontSize: 16, margin: "16px 0 10px" }}>{item.meaning}</div>
      <div style={{
        minHeight: 64, borderRadius: 12, background: T.paperSoft,
        border: `1.5px dashed ${done ? T.green : wrong ? T.red : "#C4CBD8"}`,
        padding: 12, display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18, alignItems: "center",
      }}>
        {built.length === 0 && <span style={{ color: T.inkSoft, fontSize: 14 }}>단어를 눌러 문장을 만들어 보세요</span>}
        {built.map((b) => (
          <button key={b.id} onClick={() => { setBuilt(built.filter((x) => x.id !== b.id)); setPool([...pool, b]); }}
            style={{ ...S.chip, background: T.paper, border: `1.5px solid ${T.line}`, color: T.ink }}>{b.w}</button>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {pool.map((p) => (
          <button key={p.id} onClick={() => { setPool(pool.filter((x) => x.id !== p.id)); setBuilt([...built, p]); buzz(15); }}
            style={{ ...S.chip, background: T.paper, border: `1.5px solid ${T.line}`, color: T.ink, boxShadow: "0 1px 3px rgba(21,36,73,.08)" }}>{p.w}</button>
        ))}
      </div>
      {wrong && <div style={{ color: T.red, fontSize: 14, marginTop: 16 }}>순서가 달라요. 단어를 눌러 다시 빼낼 수 있어요.</div>}
      {done && (
        <>
          <div style={{ marginTop: 18 }}><Hi text={target} verb={item.verb} size={23} /></div>
          <button onClick={() => speak(target)} style={{ ...S.listenChip, marginTop: 12 }}>▸ 발음 듣기</button>
          <TipAndNext tip={item.tip} onDone={onDone} />
        </>
      )}
    </div>
  );
}

/* ───────────── 스피킹 카드 ───────────── */

function SpeakCard({ item, onDone }) {
  const [phase, setPhase] = useState("ready");
  const [transcript, setTranscript] = useState("");
  const [result, setResult] = useState(null);
  const [fails, setFails] = useState(0);
  const [supported, setSupported] = useState(true);
  const recRef = useRef(null);
  const finalRef = useRef("");
  const display = item.display || item.target;

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) setSupported(false);
    return () => {
      try { recRef.current && recRef.current.abort(); } catch (e) {}
      window.speechSynthesis.cancel();
    };
  }, []);

  const finish = useCallback((saidRaw) => {
    const said = saidRaw.trim();
    setTranscript(said);
    const r = scoreSpeech(item.target, said || "");
    setResult(r);
    setPhase("result");
    if (r.ratio >= 0.7) buzz(40);
    else { setFails((f) => f + 1); buzz(70); }
  }, [item]);

  const startListening = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setSupported(false); return; }
    window.speechSynthesis.cancel();
    finalRef.current = "";
    setTranscript(""); setResult(null); setPhase("listening");
    const rec = new SR();
    recRef.current = rec;
    rec.lang = "en-US"; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalRef.current += e.results[i][0].transcript + " ";
        else interim += e.results[i][0].transcript;
      }
      setTranscript((finalRef.current + interim).trim());
    };
    rec.onerror = () => finish(finalRef.current);
    rec.onend = () => finish(finalRef.current);
    try { rec.start(); } catch (e) { setSupported(false); setPhase("ready"); }
  };

  const stopListening = () => { try { recRef.current && recRef.current.stop(); } catch (e) {} };

  const pass = result && result.ratio >= 0.7;
  const showRescue = fails >= 2 && !pass;

  return (
    <div style={S.cardInner}>
      <Mono style={{ color: T.orange }}>Output · 입으로 말하기</Mono>

      <Ticket style={{ margin: "16px 0 0" }}
        stub={
          <div style={{ padding: "14px 18px", display: "flex", flexDirection: "column", alignItems: "center", gap: 12, background: T.paperSoft }}>
            {phase === "listening" && <Waveform />}
            {transcript && phase !== "ready" && (
              <div style={{ color: T.inkSoft, fontSize: 14, textAlign: "center", fontStyle: "italic" }}>“{transcript}”</div>
            )}
            {phase === "result" && result && <Stamp pass={pass} score={Math.round(result.ratio * 100)} />}
            {supported ? (
              phase === "listening" ? (
                <button onClick={stopListening} style={{ ...S.mic, background: T.red, animation: "pulse 1.2s infinite" }}>■</button>
              ) : (
                <button onClick={startListening} style={S.mic}>🎙</button>
              )
            ) : (
              <div style={{ textAlign: "center" }}>
                <div style={{ color: T.inkSoft, fontSize: 14, marginBottom: 12 }}>
                  이 브라우저는 음성인식을 지원하지 않아요.<br />원어민 발음을 듣고 따라 말한 뒤 스스로 채점해 주세요.
                </div>
                <Btn onClick={() => speak(item.target)} kind="ghost" style={{ marginRight: 8 }}>▸ 듣고 따라하기</Btn>
                <Btn onClick={onDone} kind="orange">말했어요, 통과!</Btn>
              </div>
            )}
            {supported && phase === "ready" && (
              <div style={{ color: T.inkSoft, fontSize: 13 }}>마이크를 누르고 문장을 말해보세요</div>
            )}
            {pass && !showRescue && phase === "result" && (
              <div style={{ color: T.green, fontSize: 14, fontWeight: 700 }}>
                {result.ratio === 1 ? "완벽한 발음이에요! ✈️" : "의미가 통해요, 통과입니다 👍"}
              </div>
            )}
            {showRescue && (
              <div style={{ display: "flex", gap: 10 }}>
                <Btn kind="ghost" onClick={() => speak(item.target)} style={{ fontSize: 13, padding: "11px 13px" }}>
                  원어민과 비교하고<br />스스로 채점하기
                </Btn>
                <Btn kind="ghost" onClick={onDone} style={{ fontSize: 13, padding: "11px 13px" }}>
                  이번 단계<br />패스하기
                </Btn>
              </div>
            )}
            {pass && <Btn kind="orange" onClick={onDone} style={{ width: "100%" }}>다음 →</Btn>}
          </div>
        }>
        <div style={{ padding: "18px 18px 16px" }}>
          <Mono>Situation</Mono>
          <div style={{ fontSize: 16, fontWeight: 700, color: T.ink, margin: "4px 0 14px" }}>{item.situation}</div>
          {phase === "result" && result ? (
            <div style={{ fontSize: 25, fontWeight: 800, lineHeight: 1.45 }}>
              {result.wordResults.map((r, i) => (
                <span key={i} style={{
                  color: r.ok ? T.ink : T.red,
                  background: r.ok ? "transparent" : T.redPale,
                  borderRadius: 4, padding: r.ok ? 0 : "0 3px", marginRight: 7,
                }}>
                  {display.split(/\s+/)[i] || r.word}
                </span>
              ))}
            </div>
          ) : (
            <Hi text={display} verb={item.verb} size={25} />
          )}
          <div style={{ color: T.inkSoft, fontSize: 15, marginTop: 8 }}>{item.meaning}</div>
          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <button onClick={() => speak(item.target)} style={S.listenChip}>▸ 발음 듣기</button>
            <button onClick={() => speak(item.target, SPEECH.slow)} style={S.listenChip}>🐢 천천히</button>
            <button
              onClick={() =>
                window.open(`https://youglish.com/pronounce/${encodeURIComponent(item.display || item.target)}/english/us`, "_blank")
              }
              style={{ ...S.listenChip, border: `1.5px solid #FFC9B8`, color: T.orange }}>
              🎬 실제 원어민 영상
            </button>
          </div>
        </div>
      </Ticket>
    </div>
  );
}

/* ───────────── 무음 스피킹 카드 ───────────── */

function SilentSpeakCard({ item, onDone, onQueue }) {
  const display = item.display || item.target;
  const wordsSrc = useMemo(() => display.split(/\s+/), [display]);
  const [pool, setPool] = useState(() => shuffle(wordsSrc.map((w, i) => ({ w, id: i }))));
  const [built, setBuilt] = useState([]);
  const [queued, setQueued] = useState(false);
  const done = built.map((b) => b.w).join(" ") === wordsSrc.join(" ");
  const wrong = built.length === wordsSrc.length && !done;

  useEffect(() => {
    if (done && !queued) {
      setQueued(true);
      buzz(35);
      onQueue(item);
    }
  }, [done, queued, item, onQueue]);

  return (
    <div style={S.cardInner}>
      <Mono style={{ color: T.orange }}>Output · 🔇 무음 조립</Mono>
      <Ticket style={{ margin: "16px 0 0" }}
        stub={
          <div style={{ padding: "14px 18px", background: T.paperSoft, display: "flex", flexDirection: "column", gap: 12 }}>
            {done ? (
              <>
                <div style={{ display: "inline-flex", alignSelf: "center" }}>
                  <div style={{
                    border: `3px solid ${T.orange}`, color: T.orange, borderRadius: 10, padding: "8px 18px",
                    transform: "rotate(-6deg)", fontFamily: MONO, fontWeight: 700, background: T.orangePale,
                    animation: "stampIn .32s cubic-bezier(.2,1.6,.4,1)", textAlign: "center",
                  }}>
                    <div style={{ fontSize: 15, letterSpacing: "0.16em" }}>QUEUED</div>
                    <div style={{ fontSize: 11 }}>🎤 대기함에 실었어요</div>
                  </div>
                </div>
                <div style={{ color: T.inkSoft, fontSize: 13, textAlign: "center", lineHeight: 1.5 }}>
                  소리 낼 수 있을 때 대기함에서 입으로 마무리하면 진짜 내 문장이 돼요.
                </div>
                <Btn kind="orange" onClick={onDone} style={{ width: "100%" }}>다음 →</Btn>
              </>
            ) : (
              <div style={{ color: T.inkSoft, fontSize: 13, textAlign: "center" }}>
                기억을 더듬어 단어를 순서대로 눌러 문장을 완성하세요
              </div>
            )}
          </div>
        }>
        <div style={{ padding: "18px 18px 16px" }}>
          <Mono>Situation</Mono>
          <div style={{ fontSize: 16, fontWeight: 700, color: T.ink, margin: "4px 0 4px" }}>{item.situation}</div>
          <div style={{ color: T.inkSoft, fontSize: 15, marginBottom: 14 }}>“{item.meaning}”</div>
          <div style={{
            minHeight: 60, borderRadius: 12, background: T.paperSoft,
            border: `1.5px dashed ${done ? T.orange : wrong ? T.red : "#C4CBD8"}`,
            padding: 12, display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14, alignItems: "center",
          }}>
            {built.length === 0 && <span style={{ color: T.inkSoft, fontSize: 14 }}>영어 문장이 여기에 완성돼요</span>}
            {built.map((b) => (
              <button key={b.id} onClick={() => { setBuilt(built.filter((x) => x.id !== b.id)); setPool([...pool, b]); }}
                style={{ ...S.chip, background: T.paper, border: `1.5px solid ${T.line}`, color: T.ink }}>{b.w}</button>
            ))}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {pool.map((p) => (
              <button key={p.id} onClick={() => { setPool(pool.filter((x) => x.id !== p.id)); setBuilt([...built, p]); buzz(12); }}
                style={{ ...S.chip, background: T.paper, border: `1.5px solid ${T.line}`, color: T.ink, boxShadow: "0 1px 3px rgba(21,36,73,.08)" }}>{p.w}</button>
            ))}
          </div>
          {wrong && <div style={{ color: T.red, fontSize: 13, marginTop: 12 }}>순서가 달라요. 단어를 눌러 다시 빼낼 수 있어요.</div>}
          {done && (
            <div style={{ marginTop: 14 }}>
              <Hi text={display} verb={item.verb} size={21} />
            </div>
          )}
        </div>
      </Ticket>
    </div>
  );
}

/* ───────────── 레슨 화면 ───────────── */

function Lesson({ day, onExit, onComplete, silent, onQueue, initialIdx = 0, onProgress }) {
  const [idx, setIdx] = useState(Math.min(initialIdx, day.items.length - 1));
  const [slide, setSlide] = useState(false);
  const items = day.items;
  const item = { ...items[idx], verb: day.verb };

  const next = () => {
    window.speechSynthesis.cancel();
    if (idx + 1 >= items.length) onComplete();
    else {
      onProgress && onProgress(day.id, idx + 1);
      setSlide(true);
      setTimeout(() => { setIdx(idx + 1); setSlide(false); }, 180);
    }
  };

  const pct = idx / items.length;

  return (
    <div style={S.screen}>
      <div style={{ padding: "16px 18px 8px", background: T.paper, borderBottom: `1px solid ${T.line}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button onClick={onExit} style={S.iconBtn}>✕</button>
          <Mono>{day.from}</Mono>
          <div style={{ flex: 1, position: "relative", height: 20 }}>
            <div style={{ position: "absolute", top: 9, left: 0, right: 0, borderTop: `2px dashed ${T.line}` }} />
            <div style={{
              position: "absolute", top: 9, left: 0, width: `${pct * 100}%`,
              borderTop: `2px solid ${T.orange}`, transition: "width .3s ease",
            }} />
            <div style={{
              position: "absolute", top: 0, left: `calc(${pct * 100}% - 9px)`,
              transition: "left .3s ease", fontSize: 15,
            }}>✈️</div>
          </div>
          <Mono>{day.to}</Mono>
          <Mono style={{ color: T.ink }}>{idx + 1}/{items.length}</Mono>
        </div>
      </div>

      <div key={idx} style={{
        flex: 1, overflowY: "auto",
        transform: slide ? "translateY(-14px)" : "translateY(0)",
        opacity: slide ? 0 : 1, transition: "all .18s ease", animation: "slideUp .28s ease",
      }}>
        {item.type === "choice" && <ChoiceCard key={idx} item={item} onDone={next} />}
        {item.type === "blank" && <BlankCard key={idx} item={item} onDone={next} />}
        {item.type === "order" && <OrderCard key={idx} item={item} onDone={next} />}
        {item.type === "speak" && (silent
          ? <SilentSpeakCard key={"s" + idx} item={item} onDone={next} onQueue={onQueue} />
          : <SpeakCard key={idx} item={item} onDone={next} />)}
      </div>
    </div>
  );
}

/* ───────────── 완료 화면 ───────────── */

function DoneScreen({ day, streak, onHome }) {
  return (
    <div style={{ ...S.screen, alignItems: "center", justifyContent: "center", textAlign: "center", padding: 24 }}>
      <Ticket style={{ width: "100%", maxWidth: 340 }}
        stub={
          <div style={{ padding: "16px", background: T.paperSoft }}>
            <Btn kind="orange" onClick={onHome} style={{ width: "100%" }}>홈으로</Btn>
          </div>
        }>
        <div style={{ padding: "28px 20px 22px" }}>
          <Mono>Arrival · Day {day.day}</Mono>
          <div style={{ fontSize: 26, fontFamily: DISPLAY, color: T.ink, margin: "8px 0 16px" }}>{day.title} 완주!</div>
          <div style={{ display: "inline-block", transform: "rotate(-6deg)", margin: "4px 0 14px" }}>
            <div style={{
              border: `3px solid ${T.green}`, color: T.green, borderRadius: 10, padding: "10px 22px",
              fontFamily: MONO, fontWeight: 800, background: T.greenPale, animation: "stampIn .4s cubic-bezier(.2,1.6,.4,1)",
            }}>
              <div style={{ fontSize: 20, letterSpacing: "0.2em" }}>ARRIVED</div>
              <div style={{ fontSize: 12, letterSpacing: "0.08em" }}>🔥 {streak}일 연속 학습</div>
            </div>
          </div>
          <div style={{ color: T.inkSoft, fontSize: 14, lineHeight: 1.6 }}>
            오늘 배운 문장, 퇴근길에<br />한 번만 더 중얼거려 보세요 😉
          </div>
        </div>
      </Ticket>
    </div>
  );
}

/* ───────────── 보너스 라운지 ───────────── */

function Bonus({ state, onExit }) {
  const items = useMemo(() => {
    const doneSet = new Set(state.completedDays);
    const pool = FLAT_DAYS.filter((d) => doneSet.has(d.id)).flatMap((d) => d.items.filter((i) => i.type === "speak").map((i) => ({ ...i, verb: d.verb })));
    const src = pool.length ? pool : FLAT_DAYS[0].items.filter((i) => i.type === "speak").map((i) => ({ ...i, verb: FLAT_DAYS[0].verb }));
    return shuffle(src).slice(0, 10);
  }, [state]);
  const [idx, setIdx] = useState(0);
  const [finished, setFinished] = useState(false);

  const next = () => {
    window.speechSynthesis.cancel();
    if (idx + 1 >= items.length) setFinished(true);
    else setIdx(idx + 1);
  };

  if (finished) {
    return (
      <div style={{ ...S.screen, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Ticket style={{ width: "100%", maxWidth: 340, textAlign: "center" }}
          stub={
            <div style={{ padding: 16, background: T.paperSoft }}>
              <Btn kind="orange" onClick={onExit} style={{ width: "100%" }}>라운지 나가기</Btn>
            </div>
          }>
          <div style={{ padding: "28px 20px 22px" }}>
            <Mono>Bonus Lounge</Mono>
            <div style={{ fontSize: 23, fontFamily: DISPLAY, color: T.ink, margin: "8px 0 14px" }}>
              스피드런 {items.length}문장 완료!
            </div>
            <div style={{ color: T.inkSoft, fontSize: 14, lineHeight: 1.6 }}>
              반복은 배신하지 않아요.<br />내일 또 새로운 조합으로 준비해 둘게요 ✈️
            </div>
          </div>
        </Ticket>
      </div>
    );
  }

  return (
    <div style={S.screen}>
      <div style={{ padding: "16px 18px 10px", background: T.navyDeep, display: "flex", alignItems: "center", gap: 12 }}>
        <button onClick={onExit} style={{ ...S.iconBtn, color: "#8FA0C9" }}>✕</button>
        <Mono style={{ color: "#8FA0C9" }}>Bonus Lounge · 스피드런</Mono>
        <div style={{ flex: 1 }} />
        <Mono style={{ color: "#fff" }}>{idx + 1}/{items.length}</Mono>
      </div>
      <div key={idx} style={{ flex: 1, overflowY: "auto", animation: "slideUp .28s ease" }}>
        <SpeakCard key={idx} item={items[idx]} onDone={next} />
      </div>
    </div>
  );
}

/* ───────────── 말하기 대기함 실행 ───────────── */

function QueueRun({ state, onExit, onClearItem }) {
  const [items] = useState(() => [...(state.queue || [])]);
  const [idx, setIdx] = useState(0);
  const [finished, setFinished] = useState(false);

  const next = () => {
    window.speechSynthesis.cancel();
    onClearItem(items[idx]);
    if (idx + 1 >= items.length) setFinished(true);
    else setIdx(idx + 1);
  };

  if (!items.length || finished) {
    return (
      <div style={{ ...S.screen, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Ticket style={{ width: "100%", maxWidth: 340, textAlign: "center" }}
          stub={
            <div style={{ padding: 16, background: T.paperSoft }}>
              <Btn kind="orange" onClick={onExit} style={{ width: "100%" }}>홈으로</Btn>
            </div>
          }>
          <div style={{ padding: "28px 20px 22px" }}>
            <Mono style={{ color: T.orange }}>Speaking Queue</Mono>
            <div style={{ fontSize: 23, fontFamily: DISPLAY, color: T.ink, margin: "8px 0 14px" }}>
              {items.length ? "대기함 비우기 완료! 🎤" : "대기함이 비어있어요"}
            </div>
            <div style={{ color: T.inkSoft, fontSize: 14, lineHeight: 1.6 }}>
              {items.length
                ? "낮에 눈으로 익히고, 지금 입으로 마무리 — 완벽한 하루예요."
                : "무음 모드로 학습하면 문장이 여기에 쌓여요."}
            </div>
          </div>
        </Ticket>
      </div>
    );
  }

  return (
    <div style={S.screen}>
      <div style={{ padding: "16px 18px 10px", background: T.navyDeep, display: "flex", alignItems: "center", gap: 12 }}>
        <button onClick={onExit} style={{ ...S.iconBtn, color: "#8FA0C9" }}>✕</button>
        <Mono style={{ color: "#F5A98F" }}>🎤 말하기 대기함</Mono>
        <div style={{ flex: 1 }} />
        <Mono style={{ color: "#fff" }}>{idx + 1}/{items.length}</Mono>
      </div>
      <div key={idx} style={{ flex: 1, overflowY: "auto", animation: "slideUp .28s ease" }}>
        <SpeakCard key={idx} item={items[idx]} onDone={next} />
      </div>
    </div>
  );
}

/* ───────────── 홈 화면 ───────────── */

function Home({ state, onStart, onBonus, onQueue, onToggleSilent }) {
  const doneSet = new Set(state.completedDays);
  const qn = (state.queue || []).length;
  let flatIdx = -1;

  return (
    <div style={{ ...S.screen, overflowY: "auto" }}>
      <div style={{ background: T.navyDeep, padding: "24px 22px 20px", color: "#fff", position: "relative" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <Mono style={{ color: "#8FA0C9" }}>Departures · 시즌 1 동사 편 + 시즌 2 구동사 편 · 90일 여정</Mono>
            <div style={{
              fontSize: 38, fontFamily: DISPLAY, fontWeight: 400,
              letterSpacing: "0.01em", marginTop: 4, lineHeight: 1.1,
            }}>말트임<span style={{ fontSize: 22, marginLeft: 6 }}>✈️</span></div>
            <div style={{ color: "#AAB6D6", fontSize: 13, marginTop: 5 }}>하루 10분, 입으로 끝내는 실전 영어</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
            <div style={{
              background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.15)",
              borderRadius: 12, padding: "8px 12px", textAlign: "center",
            }}>
              <div style={{ fontWeight: 700, fontSize: 17, fontFamily: MONO }}>🔥 {state.streak}</div>
              <div style={{ color: "#8FA0C9", fontSize: 10, letterSpacing: "0.1em" }}>STREAK</div>
            </div>
            <button onClick={onToggleSilent} style={{
              background: state.silent ? T.orange : "rgba(255,255,255,.08)",
              border: state.silent ? "none" : "1px solid rgba(255,255,255,.15)",
              color: "#fff", borderRadius: 999, padding: "6px 12px", fontSize: 12, fontWeight: 700,
              cursor: "pointer", fontFamily: "inherit", WebkitTapHighlightColor: "transparent",
            }}>
              {state.silent ? "🔇 무음 모드 ON" : "🔊 소리 모드"}
            </button>
          </div>
        </div>
        <div style={{
          position: "absolute", left: 0, right: 0, bottom: 0, height: 7,
          background: `repeating-linear-gradient(-45deg, ${T.orange} 0 10px, ${T.navyDeep} 10px 20px)`,
        }} />
      </div>

      {state.silent && (
        <div style={{
          margin: "14px 16px 0", padding: "10px 14px", borderRadius: 10,
          background: T.orangePale, border: `1.5px solid #FFC9B8`, color: T.orange,
          fontSize: 13, fontWeight: 700, lineHeight: 1.5,
        }}>
          🔇 무음 모드 — 스피킹은 조용한 문장 조립으로 바뀌고, 완료한 문장은 말하기 대기함에 쌓여요.
        </div>
      )}

      <div style={{ padding: "18px 16px 34px", display: "flex", flexDirection: "column", gap: 14 }}>
        {/* 말하기 대기함 */}
        <div onClick={() => qn > 0 && onQueue()}
          style={{ cursor: qn > 0 ? "pointer" : "default", opacity: qn > 0 ? 1 : 0.55 }}>
          <Ticket tilt={qn > 0 ? 0.5 : 0}
            stub={
              <div style={{ padding: "9px 18px", background: T.paperSoft, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Barcode width={64} height={16} />
                <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, color: qn > 0 ? T.orange : T.inkSoft, letterSpacing: "0.06em" }}>
                  {qn > 0 ? "READY TO SPEAK" : "EMPTY"}
                </span>
              </div>
            }>
            <div style={{ padding: "15px 18px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <Mono style={{ color: T.orange }}>Speaking Queue</Mono>
                <div style={{ fontSize: 19, fontFamily: DISPLAY, color: T.ink, marginTop: 3 }}>🎤 말하기 대기함</div>
                <div style={{ color: T.inkSoft, fontSize: 13, marginTop: 2 }}>
                  {qn > 0 ? `무음으로 넘어간 ${qn}문장, 지금 입으로 털어보세요` : "무음 모드로 학습하면 여기에 쌓여요"}
                </div>
              </div>
              {qn > 0 && (
                <div style={{
                  fontFamily: MONO, fontWeight: 700, fontSize: 18, color: "#fff",
                  background: T.orange, borderRadius: 999, minWidth: 38, height: 38,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>{qn}</div>
              )}
            </div>
          </Ticket>
        </div>

        {/* 보너스 라운지 */}
        <div onClick={() => doneSet.size >= 1 && onBonus()}
          style={{ cursor: doneSet.size >= 1 ? "pointer" : "default", opacity: doneSet.size >= 1 ? 1 : 0.5 }}>
          <div style={{
            background: T.navyDeep, borderRadius: 14, padding: "16px 18px",
            color: "#fff", boxShadow: "5px 5px 0 rgba(14,27,58,.18)",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <Mono style={{ color: "#F5A98F" }}>Bonus Lounge</Mono>
                <div style={{ fontSize: 18, fontFamily: DISPLAY, marginTop: 3 }}>스피드런 · 랜덤 10문장</div>
                <div style={{ color: "#8FA0C9", fontSize: 13, marginTop: 2 }}>
                  {doneSet.size >= 1 ? "시간이 남는 날, 배운 문장을 입에 붙이세요" : "Day 1을 완료하면 열려요"}
                </div>
              </div>
              <div style={{ fontSize: 26 }}>{doneSet.size >= 1 ? "🛋️" : "🔒"}</div>
            </div>
          </div>
        </div>

        {/* 챕터별 티켓 */}
        {CHAPTERS.map((ch, ci) => (
          <div key={ch.id} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {ch.season === 2 && CHAPTERS[ci - 1]?.season !== 2 && (
              <div style={{
                marginTop: 22, padding: "16px 18px", borderRadius: 14,
                background: T.ink, color: "#fff", textAlign: "center",
                border: `2px dashed ${T.accent}`,
              }}>
                <div style={{ fontFamily: MONO, fontSize: 11, letterSpacing: "0.22em", color: "#8FA0C9" }}>
                  NOW BOARDING · SEASON 2
                </div>
                <div style={{ fontFamily: DISPLAY, fontSize: 20, marginTop: 4 }}>원어민이 사랑하는 구동사</div>
                <div style={{ color: "#8FA0C9", fontSize: 12, marginTop: 3 }}>
                  파티클 8개의 그림만 잡으면, 구동사 400개가 한 번에 열려요 ✈️
                </div>
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "10px 2px 0" }}>
              <span style={{
                fontFamily: MONO, fontSize: 11, fontWeight: 700, letterSpacing: "0.14em",
                color: "#fff", background: T.ink, borderRadius: 6, padding: "4px 10px",
              }}>{ch.season === 2 ? `S2 · CHAPTER ${ci - 9}` : `CHAPTER ${ci + 1}`} · {ch.verb}</span>
              <span style={{ color: T.inkSoft, fontSize: 12 }}>{ch.caption}</span>
            </div>
            {ch.days.map((d, i) => {
              flatIdx += 1;
              const fi = FLAT_DAYS.findIndex((x) => x.id === d.id);
              const done = doneSet.has(d.id);
              const prog = !done ? ((state.progress || {})[d.id] || 0) : 0;
              const inFlight = prog > 0;
              return (
                <div key={d.id} onClick={() => onStart(d)}
                  style={{ cursor: "pointer" }}>
                  <Ticket tilt={i % 2 === 0 ? -0.7 : 0.6}
                    stub={
                      <div style={{
                        padding: "10px 18px", background: T.paperSoft,
                        display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10,
                      }}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <span style={S.tag}>퀴즈 5</span>
                          <span style={{ ...S.tag, background: T.orangePale, color: T.orange, border: `1px solid #FFC9B8` }}>스피킹 5</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <Barcode width={64} height={18} />
                          <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, color: done ? T.green : T.orange, letterSpacing: "0.06em" }}>
                            {done ? "ARRIVED" : inFlight ? `IN FLIGHT ${prog}/${d.items.length}` : "BOARDING"}
                          </span>
                        </div>
                      </div>
                    }>
                    <div style={{ padding: "16px 18px 14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <Mono>Day {String(d.day).padStart(2, "0")} · {d.code}</Mono>
                        {done && (
                          <span style={{
                            fontFamily: MONO, fontSize: 10, fontWeight: 800, color: T.green,
                            border: `2px solid ${T.green}`, borderRadius: 6, padding: "2px 8px",
                            transform: "rotate(-5deg)", background: T.greenPale, letterSpacing: "0.12em",
                          }}>PASSED</span>
                        )}
                        {inFlight && (
                          <span style={{
                            fontFamily: MONO, fontSize: 10, fontWeight: 800, color: T.orange,
                            border: `2px solid ${T.orange}`, borderRadius: 6, padding: "2px 8px",
                            transform: "rotate(-5deg)", background: T.orangePale, letterSpacing: "0.12em",
                          }}>이어하기</span>
                        )}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "10px 0 6px" }}>
                        <span style={{ fontFamily: MONO, fontSize: 22, fontWeight: 700, color: T.ink }}>{d.from}</span>
                        <div style={{ flex: 1, position: "relative", height: 14 }}>
                          <div style={{ position: "absolute", top: 6, left: 0, right: 0, borderTop: `2px dashed ${T.line}` }} />
                          {inFlight && (
                            <div style={{ position: "absolute", top: 6, left: 0, width: `${(prog / d.items.length) * 100}%`, borderTop: `2px solid ${T.orange}` }} />
                          )}
                          <div style={{
                            position: "absolute", top: -2, fontSize: 12, transition: "left 0.3s",
                            left: done ? "88%" : inFlight ? `${(prog / d.items.length) * 88}%` : "50%",
                            marginLeft: done || inFlight ? 0 : -8,
                          }}>✈️</div>
                        </div>
                        <span style={{ fontFamily: MONO, fontSize: 22, fontWeight: 700, color: T.ink }}>{d.to}</span>
                      </div>
                      <div style={{ fontSize: 21, fontFamily: DISPLAY, fontWeight: 400, color: T.ink }}>{d.title}</div>
                      <div style={{ color: T.inkSoft, fontSize: 14, marginTop: 2 }}>{d.subtitle}</div>
                    </div>
                  </Ticket>
                </div>
              );
            })}
          </div>
        ))}

        <div style={{
          border: `1.5px dashed #C4CBD8`, borderRadius: 16, padding: 18,
          color: T.inkSoft, fontSize: 14, textAlign: "center", background: "transparent",
        }}>
          🏁 시즌 1+2 · 90일 · 900표현 — 전 구간 개방 ✈️
        </div>
      </div>
    </div>
  );
}

/* ───────────── 루트 ───────────── */

export default function App() {
  const [screen, setScreen] = useState("home");
  const [activeDay, setActiveDay] = useState(null);
  const [state, setState] = useState(() => ({
    streak: 0, lastDate: null, completedDays: [], silent: false, queue: [], progress: {},
    ...(loadState() || {}),
  }));
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    try { window.speechSynthesis.getVoices(); } catch (e) {}
  }, []);

  const update = (patch) => {
    const ns = { ...stateRef.current, ...patch };
    setState(ns);
    saveState(ns);
  };

  const toggleSilent = () => update({ silent: !stateRef.current.silent });

  const saveProgress = useCallback((dayId, i) => {
    update({ progress: { ...(stateRef.current.progress || {}), [dayId]: i } });
  }, []);

  const addToQueue = useCallback((item) => {
    const cur = stateRef.current;
    if ((cur.queue || []).some((q) => q.target === item.target)) return;
    const entry = { target: item.target, display: item.display, meaning: item.meaning, situation: item.situation, verb: item.verb };
    update({ queue: [...(cur.queue || []), entry] });
  }, []);

  const removeFromQueue = (item) => {
    update({ queue: (stateRef.current.queue || []).filter((q) => q.target !== item.target) });
  };

  const completeDay = () => {
    const t = todayKey();
    let streak = state.streak;
    if (state.lastDate === t) { /* 오늘 이미 학습 */ }
    else if (state.lastDate === yesterdayKey()) streak = streak + 1;
    else streak = 1;
    const completedDays = state.completedDays.includes(activeDay.id)
      ? state.completedDays : [...state.completedDays, activeDay.id];
    const progress = { ...(state.progress || {}) };
    delete progress[activeDay.id];
    update({ streak, lastDate: t, completedDays, progress });
    setScreen("done");
  };

  return (
    <div style={S.app}>
      <style>{CSS}</style>
      <div style={S.phone}>
        {screen === "home" && (
          <Home
            state={state}
            onStart={(d) => { setActiveDay(d); setScreen("lesson"); }}
            onBonus={() => setScreen("bonus")}
            onQueue={() => setScreen("queue")}
            onToggleSilent={toggleSilent}
          />
        )}
        {screen === "bonus" && <Bonus state={state} onExit={() => setScreen("home")} />}
        {screen === "queue" && (
          <QueueRun state={state} onExit={() => setScreen("home")} onClearItem={removeFromQueue} />
        )}
        {screen === "lesson" && activeDay && (
          <Lesson
            day={activeDay}
            onExit={() => setScreen("home")}
            onComplete={completeDay}
            silent={state.silent}
            onQueue={addToQueue}
            initialIdx={(state.progress || {})[activeDay.id] || 0}
            onProgress={saveProgress}
          />
        )}
        {screen === "done" && activeDay && (
          <DoneScreen day={activeDay} streak={state.streak} onHome={() => setScreen("home")} />
        )}
      </div>
    </div>
  );
}

/* ───────────── 스타일 ───────────── */

const S = {
  app: {
    minHeight: "100vh", background: "#E2E5EA", display: "flex", justifyContent: "center",
    fontFamily: "'Pretendard', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Segoe UI', sans-serif",
    color: T.ink,
  },
  phone: {
    width: "100%", maxWidth: 430, minHeight: "100vh", background: T.bg,
    backgroundImage: "radial-gradient(rgba(21,36,73,.045) 1px, transparent 1px)",
    backgroundSize: "4px 4px",
    display: "flex", flexDirection: "column", boxShadow: "0 0 40px rgba(21,36,73,.12)",
  },
  screen: { flex: 1, display: "flex", flexDirection: "column", minHeight: "100vh" },
  cardInner: { padding: "18px 18px 44px", maxWidth: 430 },
  option: {
    borderRadius: 12, padding: "15px 16px", fontSize: 16, fontWeight: 600, textAlign: "left",
    cursor: "pointer", fontFamily: "inherit", WebkitTapHighlightColor: "transparent",
    boxShadow: "0 1px 3px rgba(21,36,73,.06)",
  },
  chip: {
    borderRadius: 10, padding: "12px 16px", fontSize: 17, fontWeight: 700, cursor: "pointer",
    fontFamily: "inherit", WebkitTapHighlightColor: "transparent",
  },
  listenChip: {
    background: T.paper, border: `1.5px solid ${T.line}`, color: T.inkSoft, borderRadius: 999,
    padding: "8px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
    WebkitTapHighlightColor: "transparent",
  },
  mic: {
    width: 80, height: 80, borderRadius: "50%", border: "none", background: T.orange, color: "#fff",
    fontSize: 30, cursor: "pointer", boxShadow: "0 8px 24px rgba(255,92,56,.35)",
    WebkitTapHighlightColor: "transparent",
  },
  iconBtn: {
    background: "transparent", border: "none", color: T.inkSoft, fontSize: 17, cursor: "pointer",
    padding: 4, fontFamily: "inherit",
  },
  tag: {
    fontSize: 11, color: T.inkSoft, background: T.paper, border: `1px solid ${T.line}`,
    borderRadius: 999, padding: "3px 9px", fontWeight: 700,
  },
  notchL: {
    position: "absolute", left: -9, top: -9, width: 18, height: 18, borderRadius: "50%",
    background: T.bg, border: `1px solid ${T.line}`,
  },
  notchR: {
    position: "absolute", right: -9, top: -9, width: 18, height: 18, borderRadius: "50%",
    background: T.bg, border: `1px solid ${T.line}`,
  },
};

const CSS = `
@keyframes wave { 0%,100% { height: 8px; } 50% { height: 30px; } }
@keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }
@keyframes stampIn {
  0% { transform: rotate(-7deg) scale(2.2); opacity: 0; }
  100% { transform: rotate(-7deg) scale(1); opacity: 1; }
}
@keyframes slideUp { from { transform: translateY(24px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
* { box-sizing: border-box; }
button { -webkit-user-select: none; user-select: none; }
html, body { overscroll-behavior-y: none; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
`;
