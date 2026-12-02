import "server-only";

import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|avif)$/i;
const DEFAULT_BG_RE = /^default\.(png|jpe?g|webp|avif)$/i;
const ROOM_ID_RE = /^\d+$/;

export interface AssetManifest {
  /** Default background filename inside /public/bg */
  defaultBackground: string;
  /** Additional background filenames inside /public/bg (excluding default) */
  backgrounds: string[];
  /** Map of numeric room ID -> filename inside /public/img (e.g. "65" -> "65.png") */
  roomFiles: Record<string, string>;
  /**
   * Map of normalized lowercase key "${grade}/${device}/${track}" -> exact public URL path
   * e.g. "m4/iphonex/sci-math" -> "/exam/M4/iphoneX/sci-math.png"
   */
  examFiles: Record<string, string>;
}

const naturalCompare = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

function safeReadDir(dirPath: string) {
  if (!existsSync(dirPath)) return [];
  try {
    return readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
}

/**
 * Scans /public once at build time (or on dev refresh) to build a lightweight
 * static manifest embedded directly into the prerendered page.
 * Zero runtime API routes and zero per-request filesystem I/O in production.
 */
export function getAssetManifest(): AssetManifest {
  const publicDir = path.join(process.cwd(), "public");

  // 1. Backgrounds (/public/bg)
  const bgEntries = safeReadDir(path.join(publicDir, "bg"))
    .filter((entry) => entry.isFile() && IMAGE_EXT_RE.test(entry.name))
    .map((entry) => entry.name)
    .sort(naturalCompare);

  const defaultBackground =
    bgEntries.find((name) => DEFAULT_BG_RE.test(name)) ?? "default.png";
  const backgrounds = bgEntries.filter((name) => name !== defaultBackground);

  // 2. Room overlays (/public/img)
  const roomFiles: Record<string, string> = {};
  const imgEntries = safeReadDir(path.join(publicDir, "img"))
    .filter((entry) => entry.isFile() && IMAGE_EXT_RE.test(entry.name))
    .map((entry) => entry.name)
    .sort(naturalCompare);

  for (const filename of imgEntries) {
    const stem = filename.replace(IMAGE_EXT_RE, "");
    if (ROOM_ID_RE.test(stem) && !(stem in roomFiles)) {
      roomFiles[stem] = filename;
    }
  }

  // 3. Exam schedules (/public/exam/{grade}/{device}/{track}.ext)
  const examFiles: Record<string, string> = {};
  const examRoot = path.join(publicDir, "exam");

  for (const gradeEntry of safeReadDir(examRoot)) {
    if (!gradeEntry.isDirectory()) continue;
    const gradeDir = path.join(examRoot, gradeEntry.name);

    for (const deviceEntry of safeReadDir(gradeDir)) {
      if (!deviceEntry.isDirectory()) continue;
      const deviceDir = path.join(gradeDir, deviceEntry.name);

      for (const fileEntry of safeReadDir(deviceDir)) {
        if (!fileEntry.isFile() || !IMAGE_EXT_RE.test(fileEntry.name)) continue;
        const trackStem = fileEntry.name.replace(IMAGE_EXT_RE, "");
        const key = `${gradeEntry.name.toLowerCase()}/${deviceEntry.name.toLowerCase()}/${trackStem.toLowerCase()}`;
        if (!(key in examFiles)) {
          examFiles[key] = `/exam/${encodeURIComponent(gradeEntry.name)}/${encodeURIComponent(deviceEntry.name)}/${encodeURIComponent(fileEntry.name)}`;
        }
      }
    }
  }

  return {
    defaultBackground,
    backgrounds,
    roomFiles,
    examFiles,
  };
}
