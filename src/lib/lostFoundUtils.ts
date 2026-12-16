export interface LostFoundPost {
  id: string;
  type: "lost" | "found";
  status: "active" | "reunited";
  petName: string;
  species: "สุนัข" | "แมว" | "นก" | "อื่นๆ";
  breed: string;
  color: string;
  gender: string;
  province?: string;
  location: string;
  area: string;
  lat?: number | null;
  lng?: number | null;
  eventDate: string;
  details: string;
  reward: string;
  contactName: string;
  contactPhone: string;
  sourceUrl?: string;
  imageUrl: string;
  imageUrls?: string[];
  petId?: string;
  authorUid?: string;
  helpedByUid?: string;
  helpedByName?: string;
  reunionNote?: string;
  sightingsCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export function formatThaiDate(dateStr?: string): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

import { THAI_PROVINCES } from "@/lib/thaiProvinces";

/** Return a natural Thai fallback title when a post has no petName. */
export function getPetFallbackLabel(type: "lost" | "found", species: string): string {
  const shortSpecies = species === "สุนัข" ? "หมา" : species || "สัตว์เลี้ยง";
  return type === "lost" ? `น้อง${shortSpecies}หาย` : `เจอน้อง${shortSpecies}`;
}

export interface ParsedLostFoundText {
  type?: "lost" | "found";
  species?: "แมว" | "สุนัข" | "นก" | "อื่นๆ";
  gender?: "ผู้" | "เมีย";
  petName?: string;
  province?: string;
  location?: string;
  contactPhone?: string;
  reward?: string;
  details?: string;
}

/**
 * Parse natural Thai lost/found pet text (from Facebook/LINE posts) into structured form fields.
 * Runs 100% client-side with zero API cost.
 */
export function parseLostFoundText(raw: string): ParsedLostFoundText {
  const text = raw.replace(/\r/g, "").trim();
  if (!text) return {};

  const result: ParsedLostFoundText = {};

  // 1. Type (found vs lost)
  if (/(ตามหาเจ้าของ|เก็บได้|เจอ(?:น้อง|หมา|แมว|นก)?หลง|พบ(?:สัตว์|หมา|สุนัข|แมว|นก)พลัดหลง|หลงมา)/.test(text)) {
    result.type = "found";
  } else if (/(หาย|ตามหา|หลุดออกจากบ้าน|หนีออกจากบ้าน)/.test(text)) {
    result.type = "lost";
  }

  // 2. Species
  if (/(แมว|เหมียว|สกอตติช|เปอร์เซีย|วิเชียรมาศ|บริติช|เมนคูน|อเมริกันช็อตแฮร์)/.test(text)) {
    result.species = "แมว";
  } else if (/(หมา|สุนัข|โกลเด้น|ชิสุ|พุดเดิ้ล|ปอม|ชิวาวา|ไซบีเรียน|คอร์กี้|บีเกิ้ล|เฟรนช์|ปั๊ก|ไทยหลังอาน)/.test(text)) {
    result.species = "สุนัข";
  } else if (/(นก|ซันคอนัวร์|หงส์หยก|ค็อกคาเทล|ฟอพัส|เลิฟเบิร์ด)/.test(text)) {
    result.species = "นก";
  } else if (/(กระต่าย|ชูการ์|แฮมสเตอร์|เต่า|แกสบี้|เฟอร์เร็ต)/.test(text)) {
    result.species = "อื่นๆ";
  }

  // 3. Gender
  if (/(เพศผู้|ตัวผู้|\bผู้\b)/.test(text)) {
    result.gender = "ผู้";
  } else if (/(เพศเมีย|ตัวเมีย|\bเมีย\b)/.test(text)) {
    result.gender = "เมีย";
  }

  // 4. Phone number (Thai 9-10 digits)
  const phoneMatch = text.match(/(0[689]\d[-\s]?\d{3}[-\s]?\d{4}|0[2-7]\d[-\s]?\d{3}[-\s]?\d{3,4})/);
  if (phoneMatch) {
    const digits = phoneMatch[1].replace(/\D/g, "");
    result.contactPhone =
      digits.length === 10
        ? `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
        : digits;
  }

  // 5. Province (check all 77 provinces + common Thai abbreviations)
  const aliases: [RegExp, string][] = [
    [/(กทม\.?|กรุงเทพฯ?)/, "กรุงเทพมหานคร"],
    [/โคราช/, "นครราชสีมา"],
    [/สารคาม/, "มหาสารคาม"],
    [/เชียงใหม่/, "เชียงใหม่"],
  ];
  for (const [regex, pv] of aliases) {
    if (regex.test(text)) {
      result.province = pv;
      break;
    }
  }
  if (!result.province) {
    for (const pv of THAI_PROVINCES) {
      if (text.includes(pv)) {
        result.province = pv;
        break;
      }
    }
  }

  // 6. Reward
  const rewardMatch = text.match(/(?:มี)?(?:สินน้ำใจ|รางวัล(?:นำส่ง)?)\s*[:\-]?\s*([0-9,]+\s*(?:บาท|บ\.?)?)/);
  if (rewardMatch && rewardMatch[1]?.trim()) {
    const val = rewardMatch[1].trim();
    result.reward = /บาท|บ\.?/.test(val) ? val : `${val} บาท`;
  } else if (/มีสินน้ำใจ/.test(text)) {
    result.reward = "มีสินน้ำใจให้";
  }

  // 7. Pet name
  const nameMatch = text.match(/(?:น้องชื่อ|ชื่อน้อง|ชื่อ)\s*[:\-]?\s*([ก-๙a-zA-Z0-9]{1,20})/);
  if (nameMatch?.[1]) {
    result.petName = nameMatch[1].trim();
  } else {
    const prefixName = text.match(/น้อง([ก-๙a-zA-Z]{2,15})(?=\s|$|หาย|หลุด|แมว|หมา|สุนัข|นก)/);
    if (prefixName?.[1] && !/^(หมา|แมว|สุนัข|นก|ขี้ตกใจ|กลัว)$/.test(prefixName[1])) {
      result.petName = prefixName[1].trim();
    }
  }

  // 8. Location
  const locMatch = text.match(
    /(?:พิกัด(?:ล่าสุด)?|บริเวณ|แถว(?:ๆ)?|สถานที่(?:หาย|พบ)?|หาย(?:ที่|แถว|บริเวณ)|พบ(?:ที่|แถว|บริเวณ)|ซอย|หมู่บ้าน|ตลาด|หน้า)\s*[:\-]?\s*([^\n,]{4,65})/
  );
  if (locMatch?.[1]) {
    result.location = locMatch[1]
      .replace(/(0[689]\d[-\s]?\d{3}[-\s]?\d{4}|โทร.*|ติดต่อ.*|มีสินน้ำใจ.*)$/i, "")
      .trim();
  }

  // 9. Details fallback (compact single-line summary excluding phone)
  const cleanDetails = text
    .replace(/\s+/g, " ")
    .replace(/(0[689]\d[-\s]?\d{3}[-\s]?\d{4})/g, "")
    .trim();
  if (cleanDetails) {
    result.details = cleanDetails.slice(0, 140);
  }

  return result;
}

/** Build a ready-to-paste Thai caption for Facebook groups / LINE. */
export function buildLostFoundShareCaption(params: {
  type: "lost" | "found";
  petName?: string;
  species: string;
  breed?: string;
  color?: string;
  gender?: string;
  province: string;
  location: string;
  eventDate?: string;
  reward?: string;
  contactPhone: string;
  details?: string;
  postId?: string | null;
}): string {
  const shortSpecies = params.species === "สุนัข" ? "หมา" : params.species || "สัตว์เลี้ยง";
  const header =
    params.type === "lost"
      ? `🚨 ประกาศ${shortSpecies}หาย จ.${params.province}${params.petName ? ` — น้อง${params.petName}` : ""}`
      : `🐾 ตามหาเจ้าของ (เจอ${shortSpecies}) จ.${params.province}`;

  const lines = [header];
  const traits = [
    params.species,
    params.breed?.trim(),
    params.color?.trim() ? `สี${params.color.trim()}` : "",
    params.gender && params.gender !== "ไม่ทราบ" ? `เพศ${params.gender}` : "",
  ].filter(Boolean);
  if (traits.length) lines.push(`• ลักษณะ: ${traits.join(" / ")}`);
  if (params.location.trim()) {
    lines.push(`• พิกัดล่าสุด: ${params.location.trim()} จ.${params.province}`);
  }
  if (params.eventDate) {
    lines.push(`• วันที่: ${formatThaiDate(params.eventDate)}`);
  }
  if (params.details?.trim()) {
    lines.push(`• จุดสังเกต: ${params.details.trim()}`);
  }
  if (params.type === "lost" && params.reward?.trim()) {
    lines.push(`• สินน้ำใจ: ${params.reward.trim()}`);
  }
  lines.push(`📞 ติดต่อ: ${params.contactPhone.trim()}`);
  lines.push(
    `📍 ดูพิกัดแผนที่ / แจ้งเบาะแส: ${
      params.postId ? `https://smilepet.site/find/${params.postId}` : "https://smilepet.site/find"
    }`
  );
  return lines.join("\n");
}

export interface PetHeroProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  points: number;
  foundCount: number;
  sightingCount: number;
  reunitedCount: number;
  updatedAt: string;
}

export interface LostFoundUserProfile {
  uid: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  phone?: string;
  role?: "member" | "verified_volunteer";
  status?: "active" | "suspended";
  banReason?: string;
  note?: string;
  createdAt?: string;
  lastLoginAt?: string;
  updatedAt?: string;
}

export function getPetHeroRank(points: number): {
  title: string;
  emoji: string;
  badgeClass: string;
} {
  if (points >= 100) {
    return {
      title: "Gold Pet Hero",
      emoji: "🏅",
      badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
    };
  }
  if (points >= 50) {
    return {
      title: "Silver Pet Hero",
      emoji: "🥈",
      badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
    };
  }
  if (points >= 15) {
    return {
      title: "Bronze Pet Hero",
      emoji: "🥉",
      badgeClass: "bg-orange-100 text-orange-800 border-orange-200",
    };
  }
  return {
    title: "อาสาใจดี",
    emoji: "🌱",
    badgeClass: "bg-mint-100 text-mint-800 border-mint-200",
  };
}

export interface LostFoundSighting {
  id: string;
  postId: string;
  message: string;
  location: string;
  reporterPhone: string;
  reporterUid?: string;
  reporterName?: string;
  thanked?: boolean;
  imageUrl?: string;
  lat?: number | null;
  lng?: number | null;
  createdAt: string;
}

/**
 * Calculate Haversine distance in kilometers between two GPS coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export interface MatchedLostFoundPost {
  post: LostFoundPost;
  score: number;
  distanceKm: number | null;
  reasons: string[];
}

const tokenizeThaiWords = (text: string): string[] => {
  return text
    .toLowerCase()
    .split(/[\s,•/()-]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2);
};

/**
 * Find opposite-type active posts (Lost <-> Found) that closely match species, location, breed, color, and gender.
 */
export function findMatchingLostFoundPosts(
  target: Partial<LostFoundPost> & { type: "lost" | "found"; species: string },
  allPosts: LostFoundPost[],
  minScore = 25
): MatchedLostFoundPost[] {
  const oppositeType = target.type === "lost" ? "found" : "lost";
  const targetTokens = tokenizeThaiWords(`${target.color || ""} ${target.details || ""}`);
  const targetBreed = (target.breed || "").trim().toLowerCase();
  const targetProvince = (target.province || "มหาสารคาม").trim();
  const targetArea = (target.area || "").trim().toLowerCase();

  const results: MatchedLostFoundPost[] = [];

  for (const p of allPosts) {
    if (p.id === target.id) continue;
    if (p.status === "reunited") continue;
    if (p.type !== oppositeType) continue;
    if (p.species !== target.species) continue;

    let score = 0;
    const reasons: string[] = [];
    let distanceKm: number | null = null;

    if (
      typeof target.lat === "number" &&
      typeof target.lng === "number" &&
      typeof p.lat === "number" &&
      typeof p.lng === "number"
    ) {
      distanceKm = haversineDistanceKm(target.lat, target.lng, p.lat, p.lng);
      if (distanceKm <= 2) {
        score += 45;
        reasons.push(`ห่าง ${distanceKm.toFixed(1)} กม.`);
      } else if (distanceKm <= 10) {
        score += 30;
        reasons.push(`ห่าง ${distanceKm.toFixed(1)} กม.`);
      } else if (distanceKm <= 30) {
        score += 18;
        reasons.push(`ห่าง ${distanceKm.toFixed(1)} กม.`);
      }
    } else if ((p.province || "มหาสารคาม").trim() === targetProvince) {
      score += 25;
      reasons.push(`จ.${targetProvince}`);
      if (
        targetArea &&
        (p.area || "").toLowerCase().includes(targetArea)
      ) {
        score += 10;
      }
    }

    const pBreed = (p.breed || "").trim().toLowerCase();
    if (targetBreed && pBreed && (pBreed.includes(targetBreed) || targetBreed.includes(pBreed))) {
      score += 20;
      reasons.push("สายพันธุ์ตรงกัน");
    }

    const pText = `${p.color || ""} ${p.details || ""}`.toLowerCase();
    const matchedWords = targetTokens.filter((w) => pText.includes(w));
    if (matchedWords.length > 0) {
      score += Math.min(20, matchedWords.length * 10);
      reasons.push("สี/ลักษณะคล้ายกัน");
    }

    if (
      target.gender &&
      target.gender !== "ไม่ทราบ" &&
      p.gender &&
      p.gender !== "ไม่ทราบ" &&
      target.gender === p.gender
    ) {
      score += 15;
      reasons.push(`เพศ${p.gender}`);
    }

    if (score >= minScore) {
      results.push({
        post: p,
        score: Math.min(99, score),
        distanceKm,
        reasons,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 5);
}

/**
 * Resize and compress an image File client-side to save Firebase Storage / Firestore quota.
 */
export async function compressImageFile(
  file: File,
  maxSize = 960,
  quality = 0.78
): Promise<File> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(file);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(file);
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file);
              return;
            }
            const compressed = new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
              type: "image/jpeg",
              lastModified: Date.now(),
            });
            resolve(compressed);
          },
          "image/jpeg",
          quality
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

const loadImageForCanvas = (src: string): Promise<HTMLImageElement | null> => {
  return new Promise((resolve) => {
    const img = new Image();
    let finalSrc = src;

    // Route Firebase Storage images through same-origin proxy to avoid CORS canvas blocking
    if (
      src.startsWith("https://firebasestorage.googleapis.com/") ||
      src.startsWith("https://storage.googleapis.com/")
    ) {
      finalSrc = `/api/image-proxy?url=${encodeURIComponent(src)}`;
    } else if (!src.startsWith("data:") && !src.startsWith("blob:") && !src.startsWith("/")) {
      img.crossOrigin = "anonymous";
    }

    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = finalSrc;
  });
};

const segmentThaiText = (text: string): string[] => {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    try {
      const seg = new (Intl as any).Segmenter("th", { granularity: "word" });
      return Array.from(seg.segment(text), (s: any) => s.segment as string);
    } catch {
      // Fallback below
    }
  }
  return text.split(/(\s+)/);
};

const wrapCanvasText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number => {
  const segments = segmentThaiText(text);
  let line = "";
  let lineCount = 0;
  let currentY = y;

  for (let i = 0; i < segments.length; i++) {
    const token = segments[i];
    const testLine = line + token;
    if (ctx.measureText(testLine).width > maxWidth && line.trim()) {
      ctx.fillText(line.trim(), x, currentY);
      line = token.trimStart();
      currentY += lineHeight;
      lineCount++;
      if (lineCount >= maxLines) return currentY;
    } else {
      line = testLine;
    }
  }
  if (line.trim() && lineCount < maxLines) {
    ctx.fillText(line.trim(), x, currentY);
    currentY += lineHeight;
  }
  return currentY;
};

const wrapCenteredCanvasText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number => {
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmedPara = para.trim();
    if (!trimmedPara) continue;
    const segments = segmentThaiText(trimmedPara);
    let currentLine = "";

    for (const token of segments) {
      const testLine = currentLine + token;
      if (ctx.measureText(testLine).width <= maxWidth) {
        currentLine = testLine;
        continue;
      }

      if (currentLine.trim()) {
        lines.push(currentLine.trim());
        currentLine = token.trimStart();
      } else {
        // Token itself is wider than maxWidth — split by grapheme/char so it never overflows
        let chunk = "";
        for (const ch of Array.from(token)) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        currentLine = chunk;
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }
  }

  const truncated = lines.length > maxLines;
  const visibleLines = lines.slice(0, maxLines);
  if (truncated && visibleLines.length > 0) {
    let last = visibleLines[visibleLines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    visibleLines[visibleLines.length - 1] = `${last.trimEnd()}…`;
  }

  let currentY = y;
  for (const l of visibleLines) {
    ctx.fillText(l, centerX, currentY);
    currentY += lineHeight;
  }
  return currentY;
};

const drawVectorMapPin = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) => {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.18, size * 0.36, Math.PI, 0, false);
  ctx.bezierCurveTo(
    cx + size * 0.36,
    cy + size * 0.14,
    cx,
    cy + size * 0.48,
    cx,
    cy + size * 0.54
  );
  ctx.bezierCurveTo(
    cx,
    cy + size * 0.48,
    cx - size * 0.36,
    cy + size * 0.14,
    cx - size * 0.36,
    cy - size * 0.18
  );
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.18, size * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const drawVectorCalendar = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) => {
  const s = size * 0.44;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(cx - s, cy - s * 0.85, s * 2, s * 1.85, 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s, cy - s * 0.25);
  ctx.lineTo(cx + s, cy - s * 0.25);
  ctx.moveTo(cx - s * 0.45, cy - s * 1.15);
  ctx.lineTo(cx - s * 0.45, cy - s * 0.6);
  ctx.moveTo(cx + s * 0.45, cy - s * 1.15);
  ctx.lineTo(cx + s * 0.45, cy - s * 0.6);
  ctx.stroke();
  ctx.restore();
};

const drawVectorPhone = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) => {
  ctx.save();
  ctx.translate(cx, cy);
  const scale = size / 24;
  ctx.scale(scale, scale);
  ctx.translate(-12, -12);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const path = new Path2D(
    "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"
  );
  ctx.stroke(path);
  ctx.restore();
};

export type PosterFormat = "social" | "a4_tearoff";
export type PosterTheme = "urgent" | "yellow" | "mint";
export interface PosterOptions {
  format?: PosterFormat;
  theme?: PosterTheme;
}

/**
 * Render a Lost/Found pet poster to an HTML5 Canvas.
 * - social: 1080x1350 (4:5 Facebook/IG/LINE)
 * - a4_tearoff: 1080x1528 (exact A4 1:1.414 ratio with 6 tear-off phone strips)
 */
async function renderLostFoundPosterCanvas(
  post: LostFoundPost,
  options?: PosterOptions
): Promise<HTMLCanvasElement | null> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if font readiness fails
    }
  }

  const format: PosterFormat = options?.format || "social";
  const isReunited = post.status === "reunited";
  const isLost = post.type === "lost";
  const theme: PosterTheme =
    options?.theme || (isReunited ? "mint" : isLost ? "urgent" : "mint");

  const W = 1080;
  const H = format === "a4_tearoff" ? 1528 : 1350;
  const FONT = '"Anuphan", "Prompt", "Sukhumvit Set", "Thonburi", sans-serif';
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const isYellowTheme = theme === "yellow" && !isReunited;
  const isMintTheme = theme === "mint" || isReunited;

  // Clean Iconic Graphic Poster Palettes (Flat Editorial — Zero Clutter)
  const palette = isYellowTheme
    ? {
        canvasBg: "#fef08a",
        headlineColor: "#09090b",
        bubbleBg: "#09090b",
        bubbleText: "#fef08a",
        ribbonBg: "#ef2323",
        ribbonText: "#ffffff",
        bodyText: "#09090b",
        subText: "#27272a",
        barBg: "#09090b",
        barText: "#fef08a",
        barAccent: "#ffffff",
      }
    : isMintTheme
      ? {
          canvasBg: "#eef2f1",
          headlineColor: "#065f46",
          bubbleBg: "#fef08a",
          bubbleText: "#064e3b",
          ribbonBg: "#059669",
          ribbonText: "#ffffff",
          bodyText: "#0f172a",
          subText: "#334155",
          barBg: "#059669",
          barText: "#ffffff",
          barAccent: "#d1fae5",
        }
      : {
          // Classic Iconic Reference Style: Clean Gray Canvas + Yellow Speech Bubble + Vivid Red Ribbon & Bottom Bar
          canvasBg: "#e5e7eb",
          headlineColor: "#4b5563",
          bubbleBg: "#fff176",
          bubbleText: "#09090b",
          ribbonBg: "#ef2323",
          ribbonText: "#ffffff",
          bodyText: "#09090b",
          subText: "#1f2937",
          barBg: "#ef2323",
          barText: "#ffffff",
          barAccent: "#fee2e2",
        };

  // 1. Clean Flat Solid Canvas
  ctx.fillStyle = palette.canvasBg;
  ctx.fillRect(0, 0, W, H);

  // 2. GIANT Edge-to-Edge Headline (Top 0..215px)
  const headlineText = isReunited
    ? "น้องกลับบ้านแล้ว!"
    : isLost
      ? post.species === "แมว"
        ? "แมวหาย"
        : post.species === "สุนัข"
          ? "หมาหาย"
          : post.species === "นก"
            ? "นกหาย"
            : "สัตว์เลี้ยงหาย"
      : "ตามหาเจ้าของ";

  ctx.textAlign = "center";
  ctx.fillStyle = palette.headlineColor;
  let headlineSize = 148;
  ctx.font = `800 ${headlineSize}px ${FONT}`;
  while (ctx.measureText(headlineText).width > W - 120 && headlineSize > 84) {
    headlineSize -= 6;
    ctx.font = `800 ${headlineSize}px ${FONT}`;
  }
  ctx.fillText(headlineText, W / 2, 168);

  // 3. Clean Sharp-Edged Rectangular Photo (No card box, no heavy vignette!)
  const photoX = 72;
  const photoY = 224;
  const photoW = W - 144;
  const photoH = 610;

  ctx.fillStyle = "#d1d5db";
  ctx.fillRect(photoX, photoY, photoW, photoH);

  if (post.imageUrl) {
    const img = await loadImageForCanvas(post.imageUrl);
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(photoX, photoY, photoW, photoH);
      ctx.clip();

      // Soft blurred cover backdrop so portrait photos fill edge-to-edge cleanly
      const coverScale = Math.max(photoW / img.width, photoH / img.height);
      const coverW = img.width * coverScale;
      const coverH = img.height * coverScale;
      ctx.save();
      ctx.filter = "blur(24px)";
      ctx.globalAlpha = 0.6;
      ctx.drawImage(
        img,
        photoX + (photoW - coverW) / 2,
        photoY + (photoH - coverH) / 2,
        coverW,
        coverH
      );
      ctx.restore();

      // Sharp contain foreground so the pet's face is NEVER cropped
      const containScale = Math.min(photoW / img.width, photoH / img.height);
      const drawW = img.width * containScale;
      const drawH = img.height * containScale;
      ctx.drawImage(
        img,
        photoX + (photoW - drawW) / 2,
        photoY + (photoH - drawH) / 2,
        drawW,
        drawH
      );
      ctx.restore();
    }
  } else {
    ctx.fillStyle = "#6b7280";
    ctx.font = `700 36px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("ยังไม่ได้แนบรูปภาพ", W / 2, photoY + photoH / 2);
  }

  // 4. Iconic Yellow Speech Bubble overlapping Top-Right of Photo!
  const bubbleName = post.petName ? post.petName : `${post.species}หลง`;
  const bubbleR = 148;
  const bubbleCx = W - 178;
  const bubbleCy = photoY + 72;

  ctx.save();
  ctx.fillStyle = palette.bubbleBg;
  ctx.beginPath();
  ctx.arc(bubbleCx, bubbleCy, bubbleR, 0, Math.PI * 2);
  ctx.fill();
  // Speech bubble pointer tail pointing down-left toward the pet
  ctx.beginPath();
  ctx.moveTo(bubbleCx - 115, bubbleCy + 78);
  ctx.lineTo(bubbleCx - 176, bubbleCy + 148);
  ctx.lineTo(bubbleCx - 58, bubbleCy + 128);
  ctx.closePath();
  ctx.fill();

  // Speech bubble text
  ctx.textAlign = "center";
  ctx.fillStyle = palette.bubbleText;
  ctx.font = `700 28px ${FONT}`;
  ctx.fillText(isLost ? "น้องชื่อ" : "ประกาศ", bubbleCx, bubbleCy - 38);

  let nameFontSize = 62;
  ctx.font = `800 ${nameFontSize}px ${FONT}`;
  while (ctx.measureText(bubbleName).width > bubbleR * 1.65 && nameFontSize > 30) {
    nameFontSize -= 4;
    ctx.font = `800 ${nameFontSize}px ${FONT}`;
  }
  ctx.fillText(bubbleName, bubbleCx, bubbleCy + 34);

  if (post.species) {
    ctx.font = `700 24px ${FONT}`;
    ctx.globalAlpha = 0.78;
    ctx.fillText(`(${post.species})`, bubbleCx, bubbleCy + 78);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // 5. Iconic Tilted Red Ribbon overlapping Bottom-Center of Photo!
  const ribbonLabel =
    post.reward && !isReunited
      ? `สินน้ำใจ: ${post.reward}`
      : `จ.${post.province || "มหาสารคาม"}`;
  ctx.save();
  ctx.translate(W / 2, photoY + photoH - 6);
  ctx.rotate(-0.045); // Classic -2.6deg graphic tilt
  ctx.font = `800 54px ${FONT}`;
  const ribbonW = Math.min(W - 180, Math.max(520, ctx.measureText(ribbonLabel).width + 96));
  const ribbonH = 112;
  ctx.fillStyle = palette.ribbonBg;
  ctx.fillRect(-ribbonW / 2, -ribbonH / 2, ribbonW, ribbonH);
  ctx.fillStyle = palette.ribbonText;
  ctx.textAlign = "center";
  ctx.fillText(ribbonLabel, 0, 20);
  ctx.restore();

  // 6. Clean Centered Editorial Body Text Directly on Canvas (890..1155px)
  ctx.textAlign = "center";
  ctx.fillStyle = palette.bodyText;
  ctx.font = `800 38px ${FONT}`;
  ctx.fillText(
    isReunited
      ? "ขอบคุณทุกท่านที่ช่วยแชร์จนเจอน้องครับ!"
      : isLost
        ? "ช่วยตามหาน้องกลับบ้านด้วยนะครับ!"
        : "ช่วยแชร์ตามหาเจ้าของน้องด้วยนะครับ!",
    W / 2,
    938
  );

  // Location & Date line
  const locLine = [
    post.province ? `จ.${post.province}` : null,
    post.area || null,
    post.location || null,
  ]
    .filter(Boolean)
    .join(" • ");
  ctx.fillStyle = palette.bodyText;
  ctx.font = `700 30px ${FONT}`;
  const afterLocY = wrapCenteredCanvasText(
    ctx,
    `พิกัดล่าสุด: ${locLine}`,
    W / 2,
    992,
    W - 140,
    40,
    2
  );

  // Traits & Details centered cleanly (auto-fit remaining vertical space before bottom bar)
  const traitBits = [
    post.breed ? `พันธุ์${post.breed}` : null,
    post.color ? `สี${post.color}` : null,
    post.gender && post.gender !== "ไม่ทราบ" && post.gender !== "ไม่ระบุ"
      ? `เพศ${post.gender}`
      : null,
    post.eventDate ? `วันที่${isLost ? "หาย" : "พบ"} ${formatThaiDate(post.eventDate)}` : null,
  ].filter(Boolean);
  const subDetails = [traitBits.join(" • "), post.details?.trim()].filter(Boolean).join("\n");
  if (subDetails) {
    const remainingHeight = 1156 - afterLocY;
    const detailLines = remainingHeight >= 96 ? 3 : 2;
    ctx.fillStyle = palette.subText;
    ctx.font = `600 24px ${FONT}`;
    wrapCenteredCanvasText(ctx, subDetails, W / 2, afterLocY + 6, W - 140, 33, detailLines);
  }

  // 7. Full-Bleed Edge-to-Edge High-Impact Bottom Call Bar + QR Code (1175..1350px)
  const barY = 1176;
  const barH = 174;
  ctx.fillStyle = palette.barBg;
  ctx.fillRect(0, barY, W, barH);

  const hasDirectPhone = Boolean(post.contactPhone && /\d{6,}/.test(post.contactPhone));
  ctx.textAlign = "left";
  ctx.fillStyle = palette.barAccent;
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText(
    hasDirectPhone
      ? `พบเห็นกรุณาติดต่อ${post.contactName ? ` (${post.contactName})` : ""}`
      : "เคสแชร์พิกัดจากโพสต์สาธารณะ (สแกน QR ดูต้นทาง)",
    56,
    barY + 52
  );

  ctx.fillStyle = palette.barText;
  ctx.font = hasDirectPhone ? `800 68px ${FONT}` : `800 40px ${FONT}`;
  ctx.fillText(
    hasDirectPhone ? `โทร ${post.contactPhone}` : "ติดต่อผ่านโพสต์ต้นทาง FB",
    56,
    barY + (hasDirectPhone ? 124 : 114)
  );

  ctx.fillStyle = palette.barAccent;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText("SmilePet Find • smilepet.site/find", 56, barY + 156);

  // Right-side Crisp White QR Code Box
  const hasRealId = Boolean(post.id && !post.id.startsWith("poster-"));
  const qrTargetUrl = hasRealId
    ? `https://smilepet.site/find/${post.id}`
    : "https://smilepet.site/find";

  const qrBoxSize = 136;
  const qrBoxX = W - 44 - qrBoxSize;
  const qrBoxY = barY + (barH - qrBoxSize) / 2;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);

  try {
    const QRCode = await import("qrcode");
    const qrDataUrl = await QRCode.toDataURL(qrTargetUrl, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#09090b", light: "#ffffff" },
    });
    const qrImg = await loadImageForCanvas(qrDataUrl);
    if (qrImg) {
      ctx.drawImage(qrImg, qrBoxX + 6, qrBoxY + 6, qrBoxSize - 12, qrBoxSize - 12);
    }
  } catch (err) {
    console.warn("QR generation skipped:", err);
  }

  // 8. Optional A4 Tear-off Phone Strips (1350..1528px)
  if (format === "a4_tearoff") {
    const stripTop = 1360;
    const stripBottom = H - 12;
    const stripCount = 6;
    const stripX = 36;
    const stripW = (W - 72) / stripCount;

    ctx.save();
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(stripX, stripTop);
    ctx.lineTo(W - stripX, stripTop);
    ctx.stroke();
    ctx.restore();

    const cutLabel = "ตัดตามเส้นประ • ฉีกเบอร์โทรติดต่อ";
    ctx.font = `700 16px ${FONT}`;
    const cutW = ctx.measureText(cutLabel).width + 24;
    ctx.fillStyle = palette.canvasBg;
    ctx.fillRect((W - cutW) / 2, stripTop - 12, cutW, 24);
    ctx.fillStyle = "#374151";
    ctx.textAlign = "center";
    ctx.fillText(cutLabel, W / 2, stripTop + 5);

    const tearPhone = hasDirectPhone ? post.contactPhone : "smilepet.site/find";
    const tearPet = (post.petName || post.species).slice(0, 14);

    for (let i = 0; i < stripCount; i++) {
      const cellX = stripX + i * stripW;
      const cellY = stripTop + 14;
      const cellH = stripBottom - cellY;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cellX + 4, cellY, stripW - 8, cellH);
      ctx.strokeStyle = "#9ca3af";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cellX + 4, cellY, stripW - 8, cellH);

      if (i > 0) {
        ctx.save();
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(cellX, stripTop);
        ctx.lineTo(cellX, stripBottom);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = palette.barBg;
      ctx.fillRect(cellX + 4, cellY, stripW - 8, 10);

      ctx.textAlign = "center";
      ctx.fillStyle = "#09090b";
      ctx.font = `800 18px ${FONT}`;
      ctx.fillText(tearPet, cellX + stripW / 2, cellY + 42);

      ctx.fillStyle = palette.ribbonBg;
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText(tearPhone, cellX + stripW / 2, cellY + 84);

      ctx.fillStyle = "#4b5563";
      ctx.font = `600 13px ${FONT}`;
      ctx.fillText(`จ.${(post.province || "").slice(0, 12)}`, cellX + stripW / 2, cellY + 114);
      ctx.fillStyle = "#059669";
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText("smilepet.site/find", cellX + stripW / 2, cellY + 142);
    }
  }

  return canvas;
}

/**
 * Generate & download a Lost/Found pet poster PNG, and return a File for Web Share API.
 */
export async function generateLostFoundPoster(
  post: LostFoundPost,
  options?: PosterOptions
): Promise<File | null> {
  const canvas = await renderLostFoundPosterCanvas(post, options);
  if (!canvas) return null;

  const formatSuffix = options?.format === "a4_tearoff" ? "-a4" : "";
  const filename = `smilepet-find-${post.type}${formatSuffix}-${post.id.slice(0, 8)}.png`;

  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.download = filename;
  link.href = dataUrl;
  link.click();

  try {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (blob) {
      return new File([blob], filename, { type: "image/png" });
    }
  } catch {
    // Fallback if toBlob unsupported
  }
  return null;
}
