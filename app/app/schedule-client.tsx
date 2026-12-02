"use client";
/* eslint-disable @next/next/no-img-element -- Raw <img> is required for zero-server-load static delivery and direct canvas compositing on download */

import { useEffect, useMemo, useRef, useState } from "react";
import type { AssetManifest } from "@/lib/assets";
import "./schedule.css";

/* =====================================================================
   CONFIG
   ===================================================================== */

const EXAM_GRADES = [
  { id: "M4", label: "ม.4" },
  { id: "M5", label: "ม.5" },
  { id: "M6", label: "ม.6" },
] as const;

const BASE_EXAM_TRACKS = [
  { id: "sci-math", label: "วิทย์-คณิต" },
  { id: "arts-math", label: "ศิลป์-คำนวณ" },
  { id: "arts-lang", label: "ศิลป์-ภาษา" },
] as const;

const EXTRA_TRACK_LABELS: Record<string, string> = {
  "arts-math-sci": "ศิลป์-คำนวณ (เน้นวิทย์)",
};

// w/h = shape of the device mockup on the selector card
const EXAM_DEVICES = [
  { id: "ipad", folder: "ipad", name: "iPad", ratio: "3:4", label: "iPad (3:4)", w: 4, h: 3 },
  { id: "iphonex", folder: "iphoneX", name: "iPhone X", ratio: "19.5:9", label: "iPhone X (19.5:9)", w: 9, h: 19.5 },
  { id: "iphone8", folder: "iphone8", name: "iPhone 8", ratio: "16:9", label: "iPhone 8 (16:9)", w: 9, h: 16 },
  { id: "huawei", folder: "huawei", name: "Huawei", ratio: "19.5:9", label: "Huawei (19.5:9, centered)", w: 9, h: 19.5, note: "(centered)" },
] as const;

const SEMESTER_TEXT = "ภาคเรียนที่ 1 ปีการศึกษา 2569";

type Tab = "timetable" | "exam";
type Theme = "dark" | "light";
type RoomStatus = "idle" | "checking" | "valid" | "invalid";
type ExamStatus = "loading" | "ok" | "error";

interface FullscreenElement extends HTMLDivElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

/* =====================================================================
   COMPONENT
   ===================================================================== */

export default function ScheduleClient({ manifest }: { manifest: AssetManifest }) {
  const [tab, setTab] = useState<Tab>("timetable");
  const [theme, setTheme] = useState<Theme>("dark");

  // Timetable state
  const [roomId, setRoomId] = useState("");
  const [selectedBg, setSelectedBg] = useState("");
  const [loadedBgUrl, setLoadedBgUrl] = useState("");
  const [failedBgUrl, setFailedBgUrl] = useState("");
  const [loadedFgUrl, setLoadedFgUrl] = useState("");
  const [failedFgUrl, setFailedFgUrl] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);

  // Fallback room probe state (only used if /public/img was empty at build time)
  const [probedRoom, setProbedRoom] = useState<{
    id: string;
    status: "valid" | "invalid";
    url: string;
  } | null>(null);

  // Exam state (defaults to "M4" to match EXAM_GRADES)
  const [examGrade, setExamGrade] = useState<string>("M4");
  const [examTrack, setExamTrack] = useState<string>("sci-math");
  const [examDevice, setExamDevice] = useState<string>("ipad");
  const [examImageState, setExamImageState] = useState<{
    src: string;
    status: "ok" | "error";
  } | null>(null);

  const frameRef = useRef<HTMLDivElement>(null);
  const bgImgRef = useRef<HTMLImageElement>(null);
  const fgImgRef = useRef<HTMLImageElement>(null);

  const hasRoomManifest = useMemo(
    () => Object.keys(manifest.roomFiles).length > 0,
    [manifest.roomFiles]
  );
  const hasExamManifest = useMemo(
    () => Object.keys(manifest.examFiles).length > 0,
    [manifest.examFiles]
  );

  // ---------- ROOM VALIDATION (O(1) instant manifest lookup; fallback probe if empty) ----------
  const trimmedRoom = roomId.trim();

  useEffect(() => {
    if (hasRoomManifest || !trimmedRoom) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      const candidateUrl = `/img/${encodeURIComponent(trimmedRoom)}.png`;
      const img = new Image();
      img.onload = () => {
        if (!cancelled) {
          setProbedRoom({ id: trimmedRoom, status: "valid", url: candidateUrl });
        }
      };
      img.onerror = () => {
        if (!cancelled) {
          setProbedRoom({ id: trimmedRoom, status: "invalid", url: "" });
        }
      };
      img.src = candidateUrl;
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hasRoomManifest, trimmedRoom]);

  let roomStatus: RoomStatus = "idle";
  let roomOverlayUrl = "";

  if (trimmedRoom) {
    if (hasRoomManifest) {
      const filename = manifest.roomFiles[trimmedRoom];
      if (filename) {
        roomStatus = "valid";
        roomOverlayUrl = `/img/${encodeURIComponent(filename)}`;
      } else {
        roomStatus = "invalid";
      }
    } else if (probedRoom && probedRoom.id === trimmedRoom) {
      roomStatus = probedRoom.status;
      roomOverlayUrl = probedRoom.url;
    } else {
      roomStatus = "checking";
    }
  }

  // ---------- TIMETABLE LAYER URLS & READINESS ----------
  const activeBgFile = selectedBg || manifest.defaultBackground;
  const bgUrl = `/bg/${encodeURIComponent(activeBgFile)}`;

  const bgReady = loadedBgUrl === bgUrl;
  const fgReady = Boolean(roomOverlayUrl) && loadedFgUrl === roomOverlayUrl;
  const timetableFailed =
    Boolean(roomOverlayUrl) &&
    (failedBgUrl === bgUrl || failedFgUrl === roomOverlayUrl);
  const timetableReady = Boolean(roomOverlayUrl) && bgReady && fgReady;

  // ---------- EXAM TRACKS & EXACT PATH RESOLUTION ----------
  const availableTracks = useMemo(() => {
    const tracks: Array<{ id: string; label: string }> = [...BASE_EXAM_TRACKS];
    if (!hasExamManifest) return tracks;

    const gradePrefix = `${examGrade.toLowerCase()}/`;
    const knownIds = new Set(tracks.map((t) => t.id));
    const discoveredExtras = new Set<string>();

    for (const key of Object.keys(manifest.examFiles)) {
      if (!key.startsWith(gradePrefix)) continue;
      const parts = key.split("/");
      const trackId = parts[2];
      if (trackId && !knownIds.has(trackId)) {
        discoveredExtras.add(trackId);
      }
    }

    for (const extraId of Array.from(discoveredExtras).sort()) {
      tracks.push({
        id: extraId,
        label: EXTRA_TRACK_LABELS[extraId] ?? extraId,
      });
    }

    return tracks;
  }, [examGrade, hasExamManifest, manifest.examFiles]);

  const effectiveExamTrack = availableTracks.some((t) => t.id === examTrack)
    ? examTrack
    : availableTracks[0].id;

  const selectedDeviceObj =
    EXAM_DEVICES.find((d) => d.id === examDevice) ?? EXAM_DEVICES[0];

  const examKey = `${examGrade.toLowerCase()}/${examDevice.toLowerCase()}/${effectiveExamTrack.toLowerCase()}`;
  const examPath = hasExamManifest
    ? (manifest.examFiles[examKey] ?? "")
    : `/exam/${examGrade}/${selectedDeviceObj.folder}/${effectiveExamTrack}.png`;

  const examStatus: ExamStatus = !examPath
    ? "error"
    : examImageState?.src === examPath
      ? examImageState.status
      : "loading";

  const canAct =
    tab === "timetable" ? timetableReady && !isDownloading : examStatus === "ok";

  // ---------- ON-DEMAND ASYNC DOWNLOAD ----------
  function downloadCurrent() {
    if (tab === "exam") {
      if (!examPath || examStatus !== "ok") return;
      const a = document.createElement("a");
      a.href = examPath;
      a.download = `exam-${examGrade}-${effectiveExamTrack}-${examDevice}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    const bg = bgImgRef.current;
    const fg = fgImgRef.current;
    if (!timetableReady || !bg || !fg || isDownloading) return;

    const width = bg.naturalWidth || fg.naturalWidth;
    const height = bg.naturalHeight || fg.naturalHeight;
    if (!width || !height) return;

    setIsDownloading(true);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      setIsDownloading(false);
      return;
    }

    ctx.drawImage(bg, 0, 0, width, height);
    ctx.drawImage(fg, 0, 0, width, height);

    canvas.toBlob((blob) => {
      setIsDownloading(false);
      if (!blob) return;
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `room-${trimmedRoom}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    }, "image/png");
  }

  function toggleFullscreen() {
    const el = frameRef.current as FullscreenElement | null;
    if (!el) return;
    const doc = document as FullscreenDocument;
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      if (el.requestFullscreen) el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } else {
      if (doc.exitFullscreen) doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    }
  }

  // ---------- UI ----------
  return (
    <main className="ct" data-theme={theme}>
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
                  onChange={(e) => setRoomId(e.target.value)}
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
                <p className="ct-error">
                  ไม่พบตารางเรียนของห้องนี้ ลองตรวจสอบเลขห้องอีกครั้ง
                </p>
              )}

              <div className={"ct-collapse" + (roomOverlayUrl ? " open" : "")}>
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
                      {manifest.backgrounds.map((file) => (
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
                  value={effectiveExamTrack}
                  onChange={(e) => setExamTrack(e.target.value)}
                  aria-label="สายการเรียน"
                >
                  {availableTracks.map((t) => (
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
                        {"note" in d && d.note && <small>{d.note}</small>}
                      </span>
                    </span>
                    <span className="ct-device-name">{d.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        {/* ---------- PREVIEW STAGE ---------- */}
        <section className="ct-stage">
          <div className="ct-stage-bar">
            <span className="ct-stage-title">
              {tab === "timetable"
                ? trimmedRoom && roomStatus === "valid"
                  ? `ห้อง ${trimmedRoom}`
                  : "ตัวอย่างตารางเรียน"
                : `${EXAM_GRADES.find((g) => g.id === examGrade)?.label ?? examGrade} · ${
                    availableTracks.find((t) => t.id === effectiveExamTrack)?.label ??
                    effectiveExamTrack
                  }`}
            </span>
            <div className="ct-actions top">
              <button
                className="ct-btn ghost"
                onClick={toggleFullscreen}
                disabled={!canAct}
              >
                เต็มจอ
              </button>
              <button
                className="ct-btn solid"
                onClick={downloadCurrent}
                disabled={!canAct}
              >
                {isDownloading ? "กำลังสร้าง..." : "Download"}
              </button>
            </div>
          </div>

          <div ref={frameRef} className="ct-frame">
            {tab === "timetable" ? (
              roomOverlayUrl ? (
                <>
                  {/* GPU-layered preview: zero canvas work until Download is clicked */}
                  <div className={"ct-composite" + (timetableReady ? "" : " hidden")}>
                    <img
                      ref={bgImgRef}
                      src={bgUrl}
                      alt=""
                      decoding="async"
                      className="ct-layer-bg"
                      onLoad={() => setLoadedBgUrl(bgUrl)}
                      onError={() => setFailedBgUrl(bgUrl)}
                    />
                    <img
                      ref={fgImgRef}
                      src={roomOverlayUrl}
                      alt={`ตัวอย่างตารางเรียนห้อง ${trimmedRoom}`}
                      decoding="async"
                      className="ct-layer-fg"
                      onLoad={() => setLoadedFgUrl(roomOverlayUrl)}
                      onError={() => setFailedFgUrl(roomOverlayUrl)}
                    />
                  </div>
                  {!timetableReady && (
                    <Empty
                      text={
                        timetableFailed
                          ? "ไม่สามารถโหลดรูปภาพตารางเรียนได้"
                          : "กำลังโหลดตารางเรียน..."
                      }
                    />
                  )}
                </>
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
                {examPath && (
                  <img
                    key={examPath}
                    src={examPath}
                    alt="ตัวอย่างตารางสอบ"
                    decoding="async"
                    onLoad={() => setExamImageState({ src: examPath, status: "ok" })}
                    onError={() => setExamImageState({ src: examPath, status: "error" })}
                    style={{ display: examStatus === "ok" ? "block" : "none" }}
                  />
                )}
                {examStatus === "loading" && <Empty text="กำลังโหลดตารางสอบ..." />}
                {examStatus === "error" && (
                  <Empty text="ยังไม่มีตารางสอบสำหรับตัวเลือกนี้" />
                )}
              </>
            )}
          </div>

          {/* mobile action buttons */}
          <div className="ct-actions bottom">
            <button
              className="ct-btn ghost"
              onClick={toggleFullscreen}
              disabled={!canAct}
            >
              เต็มจอ
            </button>
            <button
              className="ct-btn solid"
              onClick={downloadCurrent}
              disabled={!canAct}
            >
              {isDownloading ? "กำลังสร้าง..." : "Download"}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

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
