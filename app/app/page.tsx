"use client";

import { useState, useEffect, useRef } from "react";

/* =====================================================================
   CONFIG  – edit these to match your files in /public
   ===================================================================== */

// Exam images are loaded from:  /exam/{grade}/{track}/{device}.png
// e.g. /exam/m4/sci-math/ipad.png
const EXAM_GRADES = [
  { id: "M4", label: "ม.4" },
  { id: "M5", label: "ม.5" },
  { id: "M6", label: "ม.6" },
];

const EXAM_TRACKS = [
  { id: "sci-math", label: "วิทย์-คณิต" },
  { id: "arts-math", label: "ศิลป์-คำนวณ" },
  { id: "arts-lang", label: "ศิลป์-ภาษา" },
];

// w/h = shape of the little phone/tablet mockup on the card
const EXAM_DEVICES = [
  { id: "ipad", name: "iPad", ratio: "3:4", label: "iPad (3:4)", w: 4, h: 3 },
  { id: "iphonex", name: "iPhone X", ratio: "19.5:9", label: "iPhone X (19.5:9)", w: 9, h: 19.5 },
  { id: "iphone8", name: "iPhone 8", ratio: "16:9", label: "iPhone 8 (16:9)", w: 9, h: 16 },
  { id: "huawei", name: "Huawei", ratio: "19.5:9", label: "Huawei (19.5:9, centered)", w: 9, h: 19.5, note: "(centered)" },
];

const SEMESTER_TEXT = "ภาคเรียนที่ 1 ปีการศึกษา 2569";

type Tab = "timetable" | "exam";
type Theme = "dark" | "light";
type RoomStatus = "idle" | "checking" | "valid" | "invalid";
type ExamStatus = "loading" | "ok" | "error";

/* =====================================================================
   COMPONENT
   ===================================================================== */

const Claudetest = () => {
  // ---------- STORAGE ----------
  const [tab, setTab] = useState<Tab>("timetable");
  const [theme, setTheme] = useState<Theme>("dark");

  // timetable tab
  const [roomId, setRoomId] = useState("");
  const [RoomInfoOverlay, setRoomInfoOverlay] = useState(""); // only set once the room image is confirmed to exist
  const [roomStatus, setRoomStatus] = useState<RoomStatus>("idle");
  const [bgFiles, setBgFiles] = useState<string[]>([]);
  const [selectedBg, setSelectedBg] = useState("");
  const [finalImage, setFinalImage] = useState("");

  // exam tab
  const [examGrade, setExamGrade] = useState("m4");
  const [examTrack, setExamTrack] = useState("sci-math");
  const [examDevice, setExamDevice] = useState("ipad");
  const [examStatus, setExamStatus] = useState<ExamStatus>("loading");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  const examPath = `/exam/${examGrade}/${examDevice}/${examTrack}.png`;

  // ---------- LOAD BACKGROUND LIST ----------
  useEffect(() => {
    fetch("/api/listBackgrounds")
      .then((res) => res.json())
      .then((files) => setBgFiles(Array.isArray(files) ? files : []))
      .catch(() => setBgFiles([]));
  }, []);

  // ---------- VALIDATE ROOM ID (debounced, runs while typing) ----------
  useEffect(() => {
    if (roomId.trim() === "") {
      setRoomStatus("idle");
      setRoomInfoOverlay("");
      return;
    }

    setRoomStatus("checking");
    let cancelled = false;

    const timer = setTimeout(() => {
      const path = "/img/" + String(roomId).trim() + ".png";
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        setRoomInfoOverlay(path);
        setRoomStatus("valid");
      };
      img.onerror = () => {
        if (cancelled) return;
        setRoomInfoOverlay("");
        setRoomStatus("invalid");
      };
      img.src = path;
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [roomId]);

  // ---------- AUTO-COMBINE WHENEVER ROOM OR BACKGROUND CHANGES ----------
  useEffect(() => {
    if (!RoomInfoOverlay) {
      setFinalImage("");
      return;
    }
    let cancelled = false;
    drawCombinedImage(selectedBg || "default.png", () => cancelled);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [RoomInfoOverlay, selectedBg]);

  // ---------- RESET EXAM STATUS WHEN THE SOURCE CHANGES ----------
  useEffect(() => {
    setExamStatus("loading");
  }, [examPath]);

  // ---------- FUNCTIONS ----------

  function handleRoomIdChange(e: React.ChangeEvent<HTMLInputElement>) {
    setRoomId(e.target.value);
  }

  // draws background + room image together onto the hidden canvas
  function drawCombinedImage(backgroundFile: string, isCancelled: () => boolean) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bg = new Image();
    bg.onload = () => {
      if (isCancelled()) return;
      const rio = new Image();
      rio.onload = () => {
        if (isCancelled()) return;
        canvas.width = bg.width;
        canvas.height = bg.height;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
        ctx.drawImage(rio, 0, 0, canvas.width, canvas.height);
        setFinalImage(canvas.toDataURL("image/png"));
      };
      rio.src = RoomInfoOverlay;
    };
    bg.src = "/bg/" + backgroundFile;
  }

  function downloadCurrent() {
    const a = document.createElement("a");
    if (tab === "timetable") {
      if (!finalImage) return;
      a.href = finalImage;
      a.download = "room-" + roomId + ".png";
    } else {
      if (examStatus !== "ok") return;
      a.href = examPath;
      a.download = `exam-${examGrade}-${examTrack}-${examDevice}.png`;
    }
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function toggleFullscreen() {
    const el = frameRef.current as any;
    if (!el) return;
    const doc = document as any;
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      if (el.requestFullscreen) el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen(); // Safari / iOS
    } else {
      if (doc.exitFullscreen) doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    }
  }

  // ---------- DERIVED ----------
  const previewSrc = tab === "timetable" ? finalImage : examPath;
  const canAct = tab === "timetable" ? !!finalImage : examStatus === "ok";

  // ---------- UI ----------
  return (
    <main className="ct" data-theme={theme}>
      <style>{css}</style>

      {/* hidden canvas - only used behind the scenes for drawing */}
      <canvas ref={canvasRef} style={{ display: "none" }} />

      {/* ============ TOP BAR ============ */}
      <header className="ct-top">
        <div className="ct-brand">
          <span className="ct-brand-mark" aria-hidden>
            ▦
          </span>
          <span className="ct-brand-text">
            <b>Schedule</b>
            <small>{SEMESTER_TEXT}</small>
          </span>
        </div>

        <nav className="ct-tabs" role="tablist" aria-label="เลือกประเภท">
          <button
            role="tab"
            aria-selected={tab === "timetable"}
            className={tab === "timetable" ? "on" : ""}
            onClick={() => setTab("timetable")}
          >
            ตารางเรียน
          </button>
          <button
            role="tab"
            aria-selected={tab === "exam"}
            className={tab === "exam" ? "on" : ""}
            onClick={() => setTab("exam")}
          >
            ตารางสอบ
          </button>
        </nav>

        <button
          className="ct-switch"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label="สลับโหมดมืด/สว่าง"
          aria-pressed={theme === "dark"}
        >
          <span className="ct-knob">{theme === "dark" ? "🌙" : "☀️"}</span>
        </button>
      </header>

      {/* ============ BODY ============ */}
      <div className="ct-body">
        {/* ---------- CONTROLS ---------- */}
        <section className="ct-panel">
          {tab === "timetable" ? (
            <>
              <div className="ct-head">
                <h1>ระบบจัดการตารางเรียน</h1>
                <p className="ct-sub">{SEMESTER_TEXT}</p>
              </div>
              <p className="ct-note">
                ระบบนี้เป็นระบบสำหรับดาวน์โหลดตารางเรียนที่ทาง กช. จัดทำขึ้น
                ไม่ได้มีความเกี่ยวข้องกับทางโรงเรียนแต่อย่างใด
              </p>

              <h2 className="ct-label">ใส่เลขห้องเรียน</h2>
              <div className={"ct-input " + roomStatus}>
                <input
                  type="number"
                  inputMode="numeric"
                  value={roomId}
                  onChange={handleRoomIdChange}
                  placeholder="เช่น 65"
                  aria-label="เลขห้องเรียน"
                />
                <span className="ct-input-icon" aria-hidden>
                  {roomStatus === "valid" && "✓"}
                  {roomStatus === "invalid" && "✕"}
                  {roomStatus === "checking" && <i className="ct-spin" />}
                </span>
              </div>
              {roomStatus === "invalid" && (
                <p className="ct-error">ไม่พบตารางเรียนของห้องนี้ ลองตรวจสอบเลขห้องอีกครั้ง</p>
              )}

              <div className={"ct-collapse" + (RoomInfoOverlay ? " open" : "")}>
                <div>
                  <h2 className="ct-title">ปรับแต่งตารางเรียน</h2>
                  <h3 className="ct-label sm">พื้นหลัง</h3>
                  <div className="ct-select">
                    <select
                      value={selectedBg}
                      onChange={(e) => setSelectedBg(e.target.value)}
                      aria-label="พื้นหลัง"
                    >
                      <option value="">default</option>
                      {bgFiles
                        .filter((file) => file !== "default.png")
                        .map((file) => (
                          <option key={file} value={file}>
                            {file.replace(/\.[^.]+$/, "")}
                          </option>
                        ))}
                    </select>
                    <span className="ct-chev" aria-hidden />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="ct-head">
                <h1>ตารางสอบปลายภาค (FINAL)</h1>
                <p className="ct-sub">{SEMESTER_TEXT}</p>
              </div>
              <p className="ct-note">เลือกแบบที่ต้องการแล้วกด Download เลย !</p>

              <h2 className="ct-label">ระดับชั้น</h2>
              <div className="ct-chips" role="radiogroup" aria-label="ระดับชั้น">
                {EXAM_GRADES.map((g) => (
                  <button
                    key={g.id}
                    role="radio"
                    aria-checked={examGrade === g.id}
                    className={"ct-chip" + (examGrade === g.id ? " on" : "")}
                    onClick={() => setExamGrade(g.id)}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              <h2 className="ct-label">สายการเรียน</h2>
              <div className="ct-select">
                <select
                  value={examTrack}
                  onChange={(e) => setExamTrack(e.target.value)}
                  aria-label="สายการเรียน"
                >
                  {EXAM_TRACKS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <span className="ct-chev" aria-hidden />
              </div>

              <h2 className="ct-label">ขนาดหน้าจอ</h2>
              <div className="ct-devices" role="radiogroup" aria-label="ขนาดหน้าจอ">
                {EXAM_DEVICES.map((d) => (
                  <button
                    key={d.id}
                    role="radio"
                    aria-checked={examDevice === d.id}
                    className={"ct-device" + (examDevice === d.id ? " on" : "")}
                    onClick={() => setExamDevice(d.id)}
                  >
                    <span className="ct-device-box">
                      <span
                        className="ct-mock"
                        style={{ aspectRatio: `${d.w} / ${d.h}` }}
                      >
                        <b>{d.name}</b>
                        <em>{d.ratio}</em>
                        {d.note && <small>{d.note}</small>}
                      </span>
                    </span>
                    <span className="ct-device-name">{d.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* mobile-only sticky-ish action buttons live under the preview; desktop has them in the stage bar */}
        </section>

        {/* ---------- PREVIEW STAGE ---------- */}
        <section className="ct-stage">
          <div className="ct-stage-bar">
            <span className="ct-stage-title">
              {tab === "timetable"
                ? roomId && roomStatus === "valid"
                  ? `ห้อง ${roomId}`
                  : "ตัวอย่างตารางเรียน"
                : `${EXAM_GRADES.find((g) => g.id === examGrade)?.label} · ${
                    EXAM_TRACKS.find((t) => t.id === examTrack)?.label
                  }`}
            </span>
            <div className="ct-actions top">
              <button className="ct-btn ghost" onClick={toggleFullscreen} disabled={!canAct}>
                เต็มจอ
              </button>
              <button className="ct-btn solid" onClick={downloadCurrent} disabled={!canAct}>
                Download
              </button>
            </div>
          </div>

          <div ref={frameRef} className="ct-frame">
            {tab === "timetable" ? (
              finalImage ? (
                <img src={finalImage} alt="ตัวอย่างตารางเรียน" />
              ) : (
                <Empty
                  text={
                    roomStatus === "checking"
                      ? "กำลังตรวจสอบ..."
                      : "ใส่เลขห้องเรียนเพื่อดูตัวอย่างตารางเรียน"
                  }
                />
              )
            ) : (
              <>
                <img
                  key={examPath}
                  src={previewSrc}
                  alt="ตัวอย่างตารางสอบ"
                  onLoad={() => setExamStatus("ok")}
                  onError={() => setExamStatus("error")}
                  style={{ display: examStatus === "ok" ? "block" : "none" }}
                />
                {examStatus === "loading" && <Empty text="กำลังโหลดตารางสอบ..." />}
                {examStatus === "error" && (
                  <Empty text="ยังไม่มีตารางสอบสำหรับตัวเลือกนี้" />
                )}
              </>
            )}
          </div>

          {/* mobile action buttons */}
          <div className="ct-actions bottom">
            <button className="ct-btn ghost" onClick={toggleFullscreen} disabled={!canAct}>
              เต็มจอ
            </button>
            <button className="ct-btn solid" onClick={downloadCurrent} disabled={!canAct}>
              Download
            </button>
          </div>
        </section>
      </div>
    </main>
  );
};

function Empty({ text }: { text: string }) {
  return (
    <div className="ct-empty">
      <span className="ct-empty-icon" aria-hidden>
        ▤
      </span>
      <p>{text}</p>
    </div>
  );
}

export default Claudetest;

/* =====================================================================
   STYLES  (plain CSS so media queries work; scoped under .ct)
   ===================================================================== */

const css = `
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&display=swap');

.ct{
  --pink:#d4488a; --pink-soft:#e88fb7; --pink-glow:rgba(232,143,183,.55);
  --bg:#242424; --card:#2e2e2e; --card-2:#383838; --line:rgba(255,255,255,.28);
  --line-soft:rgba(255,255,255,.12); --text:#f4f4f4; --muted:#a9a9a9;
  --ok:#2fc58a; --bad:#ff6b7a; --shadow:0 20px 60px rgba(0,0,0,.45);
  min-height:100vh; box-sizing:border-box; color:var(--text);
  font-family:'IBM Plex Sans Thai',system-ui,-apple-system,'Segoe UI',sans-serif;
  background:
    radial-gradient(700px 380px at 100% 0%, rgba(232,143,183,.28), transparent 65%),
    var(--bg);
  padding:16px; display:flex; flex-direction:column; gap:14px;
}
.ct[data-theme=light]{
  --bg:#f6eef2; --card:#ffffff; --card-2:#fbf3f7; --line:rgba(60,20,40,.28);
  --line-soft:rgba(60,20,40,.12); --text:#2a1a22; --muted:#7d6a74;
  --shadow:0 20px 60px rgba(120,40,80,.14); --pink-glow:rgba(212,72,138,.25);
  background:radial-gradient(700px 380px at 100% 0%, rgba(212,72,138,.18), transparent 65%), var(--bg);
}
.ct *{box-sizing:border-box}
.ct button,.ct input,.ct select{font-family:inherit;color:inherit}
.ct button{cursor:pointer}
.ct :focus-visible{outline:2px solid var(--pink-soft);outline-offset:2px}

/* ---------- top bar (mobile first) ---------- */
.ct-top{
  display:grid; grid-template-columns:1fr auto; grid-template-areas:"brand switch" "tabs tabs";
  gap:12px; align-items:center; max-width:520px; width:100%; margin:0 auto;
}
.ct-brand{grid-area:brand;display:flex;align-items:center;gap:10px;min-width:0}
.ct-brand-mark{
  width:34px;height:34px;border-radius:10px;display:grid;place-items:center;flex:none;
  background:var(--pink);color:#fff;font-size:16px;
}
.ct-brand-text{display:flex;flex-direction:column;line-height:1.2;min-width:0}
.ct-brand-text b{font-size:15px;font-weight:600}
.ct-brand-text small{font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.ct-tabs{
  grid-area:tabs; display:grid; grid-template-columns:1fr 1fr;
  border:1px solid var(--line); border-radius:14px; overflow:hidden; background:var(--card);
}
.ct-tabs button{
  border:0; background:transparent; padding:14px 8px; font-size:15px; color:var(--pink-soft);
  transition:background .2s,color .2s;
}
.ct-tabs button.on{background:var(--pink);color:#fff;font-weight:600}
.ct-tabs button:not(.on):hover{background:var(--card-2)}

.ct-switch{
  grid-area:switch; width:60px;height:30px;border-radius:999px;border:0;padding:3px;
  background:#1b1b1b; display:flex; align-items:center; justify-content:flex-start; transition:background .2s;
}
.ct[data-theme=dark] .ct-switch{justify-content:flex-end}
.ct[data-theme=light] .ct-switch{background:#e6cfdb}
.ct-knob{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:14px;background:rgba(255,255,255,.12)}
.ct[data-theme=light] .ct-knob{background:#fff}

/* ---------- body / cards ---------- */
.ct-body{
  width:100%; max-width:520px; margin:0 auto; display:flex; flex-direction:column; gap:14px;
}
.ct-panel,.ct-stage{
  background:var(--card); border:1px solid var(--line-soft); border-radius:24px;
  padding:22px 20px; box-shadow:var(--shadow);
}
.ct-head h1{margin:0;font-size:22px;line-height:1.3;font-weight:600}
.ct-sub{margin:2px 0 0;font-size:22px;line-height:1.3;font-weight:600}
.ct-head{margin-bottom:12px}
.ct-note{font-size:13px;line-height:1.6;color:var(--muted);margin:0 0 22px}

.ct-label{font-size:20px;font-weight:600;margin:24px 0 12px}
.ct-label.sm{font-size:15px;font-weight:500;margin:14px 0 8px}
.ct-title{font-size:20px;font-weight:600;margin:28px 0 0}

/* number input */
.ct-input{
  display:flex;align-items:center;gap:8px;border:1.5px solid var(--line);border-radius:14px;
  padding:0 14px;height:52px;transition:border-color .2s, box-shadow .2s; background:transparent; max-width:320px;
}
.ct-input:focus-within{border-color:var(--pink-soft);box-shadow:0 0 0 4px var(--pink-glow)}
.ct-input.valid{border-color:var(--ok)}
.ct-input.invalid{border-color:var(--bad)}
.ct-input input{
  flex:1;min-width:0;background:transparent;border:0;outline:0;font-size:18px;height:100%;
  -moz-appearance:textfield;
}
.ct-input input::-webkit-outer-spin-button,.ct-input input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.ct-input input::placeholder{color:var(--muted)}
.ct-input-icon{width:22px;text-align:center;font-weight:700}
.ct-input.valid .ct-input-icon{color:var(--ok)}
.ct-input.invalid .ct-input-icon{color:var(--bad)}
.ct-spin{display:inline-block;width:16px;height:16px;border:2px solid var(--line);border-top-color:var(--pink-soft);border-radius:50%;animation:ctspin .7s linear infinite}
@keyframes ctspin{to{transform:rotate(360deg)}}
.ct-error{color:var(--bad);font-size:13px;margin:8px 2px 0}

/* collapsible customize block */
.ct-collapse{display:grid;grid-template-rows:0fr;transition:grid-template-rows .3s ease;}
.ct-collapse > div{overflow:hidden;min-height:0}
.ct-collapse.open{grid-template-rows:1fr}

/* select */
.ct-select{position:relative;max-width:320px}
.ct-select select{
  appearance:none;-webkit-appearance:none;width:100%;height:50px;border-radius:14px;
  border:1px solid var(--line);background:transparent;padding:0 46px 0 16px;font-size:16px;text-align:center;
  text-align-last:center;color:var(--pink-soft);
}
.ct-select select option{color:#222;background:#fff}
.ct-select select:hover{background:var(--card-2)}
.ct-chev{
  position:absolute;right:0;top:0;bottom:0;width:46px;border-left:1px solid var(--line);pointer-events:none;
}
.ct-chev::after{
  content:"";position:absolute;left:50%;top:50%;width:8px;height:8px;
  border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);
  transform:translate(-50%,-70%) rotate(45deg);
}

/* grade chips */
.ct-chips{display:flex;gap:10px;flex-wrap:wrap}
.ct-chip{
  min-width:64px;height:44px;padding:0 18px;border-radius:14px;border:1px solid var(--line);
  background:transparent;color:var(--pink-soft);font-size:15px;transition:all .18s;
}
.ct-chip:hover{background:var(--card-2)}
.ct-chip.on{background:var(--pink);border-color:var(--pink);color:#fff;font-weight:600}

/* device cards */
.ct-devices{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.ct-device{
  display:flex;flex-direction:column;align-items:center;gap:8px;background:transparent;border:0;padding:0;
  font-size:13px;color:var(--text);
}
.ct-device-box{
  width:100%;height:170px;display:grid;place-items:center;border:1px solid var(--line);border-radius:12px;
  background:transparent;transition:background .18s,border-color .18s;
}
.ct-device:hover .ct-device-box{background:var(--card-2)}
.ct-device.on .ct-device-box{background:var(--pink);border-color:var(--pink)}
.ct-mock{
  height:76%;max-width:80%;background:#d9d9d9;border-radius:4px;color:#111;
  display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.15;
}
.ct-mock b{font-size:13px}
.ct-mock em{font-style:normal;font-size:11px;font-weight:600}
.ct-mock small{font-size:8px}
.ct-device-name{padding-bottom:4px}

/* ---------- stage / preview ---------- */
.ct-stage{display:flex;flex-direction:column;gap:14px}
.ct-stage-bar{display:none}
.ct-frame{
  display:flex;align-items:center;justify-content:center;width:100%;min-height:220px;
  background:var(--card-2);border-radius:14px;padding:8px;overflow:hidden;
}
.ct-frame img{
  display:block;max-width:100%;max-height:70vh;width:auto;height:auto;object-fit:contain;border-radius:6px;
}
.ct-frame:fullscreen{background:#000;padding:0;border-radius:0}
.ct-frame:-webkit-full-screen{background:#000;padding:0;border-radius:0}
.ct-frame:fullscreen img{max-height:100vh;max-width:100vw;border-radius:0}
.ct-frame:-webkit-full-screen img{max-height:100vh;max-width:100vw;border-radius:0}

.ct-empty{display:flex;flex-direction:column;align-items:center;gap:8px;color:var(--muted);text-align:center;padding:36px 16px}
.ct-empty-icon{font-size:34px;opacity:.6}
.ct-empty p{margin:0;font-size:14px}

.ct-actions{display:flex;gap:10px}
.ct-actions.top{display:none}
.ct-btn{
  flex:1;height:48px;padding:0 22px;border-radius:14px;font-size:15px;font-weight:600;border:1px solid var(--line);
  background:transparent;transition:transform .12s,background .18s,opacity .18s;
}
.ct-btn.solid{background:var(--pink);border-color:var(--pink);color:#fff}
.ct-btn.solid:hover:not(:disabled){background:#e2559a}
.ct-btn.ghost:hover:not(:disabled){background:var(--card-2)}
.ct-btn:active:not(:disabled){transform:scale(.98)}
.ct-btn:disabled{opacity:.4;cursor:not-allowed}

/* ---------- desktop ---------- */
@media (min-width:960px){
  .ct{padding:24px 32px 32px;gap:22px}
  .ct-top{
    max-width:1320px;grid-template-columns:1fr auto 1fr;grid-template-areas:"brand tabs switch";
  }
  .ct-switch{justify-self:end}
  .ct-tabs{width:340px;border-radius:999px;padding:4px;gap:4px;background:var(--card)}
  .ct-tabs button{border-radius:999px;padding:10px 8px}
  .ct-brand-text small{font-size:12px}

  .ct-body{
    max-width:1320px;display:grid;grid-template-columns:400px minmax(0,1fr);gap:24px;align-items:start;
  }
  .ct-panel{padding:28px 26px;position:sticky;top:24px;max-height:calc(100vh - 48px);overflow:auto}
  .ct-head h1,.ct-sub{font-size:24px}
  .ct-stage{padding:20px;min-height:calc(100vh - 150px)}
  .ct-stage-bar{display:flex;align-items:center;justify-content:space-between;gap:16px}
  .ct-stage-title{font-size:18px;font-weight:600}
  .ct-actions.top{display:flex}
  .ct-actions.top .ct-btn{flex:none;height:42px;min-width:120px}
  .ct-actions.bottom{display:none}
  .ct-frame{flex:1;padding:24px;min-height:0}
  .ct-frame img{max-height:calc(100vh - 260px);max-width:100%;box-shadow:0 12px 40px rgba(0,0,0,.35)}
  .ct-frame:fullscreen img,.ct-frame:-webkit-full-screen img{max-height:100vh;box-shadow:none}
  .ct-device-box{height:150px}
  .ct-input,.ct-select{max-width:none}
}

@media (prefers-reduced-motion:reduce){
  .ct *{transition:none!important;animation:none!important}
}
`;