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

/**
 * Generate a 1080x1350 high-impact social-shareable Lost/Found pet poster using HTML5 Canvas.
 */
export async function generateLostFoundPoster(post: LostFoundPost): Promise<void> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if font readiness fails
    }
  }

  const W = 1080;
  const H = 1350;
  const FONT = '"Anuphan", "Prompt", "Sukhumvit Set", "Thonburi", sans-serif';
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const isReunited = post.status === "reunited";
  const isLost = post.type === "lost";

  const accentPrimary = isReunited ? "#16a34a" : isLost ? "#e11d48" : "#059669";
  const accentDark = isReunited ? "#0f766e" : isLost ? "#9f1239" : "#065f46";
  const accentSoft = isReunited ? "#dcfce7" : isLost ? "#ffe4e6" : "#d1fae5";
  const accentText = isReunited ? "#15803d" : isLost ? "#be123c" : "#047857";

  // Clean crisp off-white canvas
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, W, H);

  // 1. High-Impact Top Masthead Banner
  const headerH = 196;
  const headerGrad = ctx.createLinearGradient(0, 0, W, headerH);
  headerGrad.addColorStop(0, accentPrimary);
  headerGrad.addColorStop(1, accentDark);
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, W, headerH);

  // Subtle diagonal light sheen on header
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.beginPath();
  ctx.moveTo(W * 0.62, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, headerH);
  ctx.lineTo(W * 0.45, headerH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Eyebrow urgency pill
  const eyebrowText = isReunited
    ? "ข่าวดี • พาน้องกลับบ้านสำเร็จแล้ว"
    : isLost
      ? "URGENT • ช่วยแชร์ตามหาน้องกลับบ้าน"
      : "FOUND PET • ช่วยแชร์ตามหาเจ้าของ";
  ctx.font = `700 22px ${FONT}`;
  const eyebrowW = ctx.measureText(eyebrowText).width + 44;
  ctx.fillStyle = isLost ? "#fef08a" : "rgba(255,255,255,0.2)";
  ctx.beginPath();
  ctx.roundRect((W - eyebrowW) / 2, 24, eyebrowW, 40, 20);
  ctx.fill();
  ctx.fillStyle = isLost ? "#881337" : "#ffffff";
  ctx.textAlign = "center";
  ctx.fillText(eyebrowText, W / 2, 52);

  // Giant Masthead Title
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 66px ${FONT}`;
  ctx.fillText(
    isReunited
      ? "เจอตัวแล้ว กลับบ้านแล้ว!"
      : isLost
        ? "ประกาศตามหาสัตว์หาย"
        : "ประกาศพบสัตว์พลัดหลง",
    W / 2,
    136
  );

  // 2. Hero Photo Frame (Overlapping header for modern editorial depth)
  const photoX = 44;
  const photoY = 166;
  const photoW = W - 88;
  const photoH = 610;

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.2)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(photoX - 10, photoY - 10, photoW + 20, photoH + 20, 34);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 26);
  ctx.fill();

  if (post.imageUrl) {
    const img = await loadImageForCanvas(post.imageUrl);
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(photoX, photoY, photoW, photoH, 26);
      ctx.clip();

      // Soft blurred cover backdrop so portrait photos never have harsh bars
      const coverScale = Math.max(photoW / img.width, photoH / img.height);
      const coverW = img.width * coverScale;
      const coverH = img.height * coverScale;
      ctx.save();
      ctx.filter = "blur(26px)";
      ctx.globalAlpha = 0.5;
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
    ctx.fillStyle = "#94a3b8";
    ctx.font = `700 36px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("ยังไม่ได้แนบรูปภาพ", W / 2, photoY + photoH / 2);
  }

  // Always draw sleek bottom vignette overlay inside photo frame so white Pet Name is always legible
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 26);
  ctx.clip();
  const vignette = ctx.createLinearGradient(0, photoY + photoH - 180, 0, photoY + photoH);
  vignette.addColorStop(0, "rgba(15, 23, 42, 0)");
  vignette.addColorStop(0.5, "rgba(15, 23, 42, 0.58)");
  vignette.addColorStop(1, "rgba(15, 23, 42, 0.88)");
  ctx.fillStyle = vignette;
  ctx.fillRect(photoX, photoY + photoH - 180, photoW, 180);
  ctx.restore();

  // Top-left Province pill on Photo
  const provText = `จ.${post.province || "มหาสารคาม"}`;
  ctx.font = `700 24px ${FONT}`;
  const provW = Math.min(360, ctx.measureText(provText).width + 66);
  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
  ctx.beginPath();
  ctx.roundRect(photoX + 20, photoY + 20, provW, 48, 24);
  ctx.fill();
  drawVectorMapPin(ctx, photoX + 46, photoY + 44, 24, "#34d399");
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText(provText, photoX + 66, photoY + 52);

  // Top-right High-Contrast Reward Badge on Photo
  if (post.reward && !isReunited) {
    const rewardText = `มีสินน้ำใจ ${post.reward}`;
    ctx.font = `800 28px ${FONT}`;
    const rw = Math.min(460, ctx.measureText(rewardText).width + 52);
    ctx.save();
    ctx.shadowColor = "rgba(245, 158, 11, 0.45)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.roundRect(photoX + photoW - rw - 20, photoY + 18, rw, 54, 27);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(photoX + photoW - rw - 20, photoY + 18, rw, 54, 27);
    ctx.stroke();

    ctx.fillStyle = "#451a03";
    ctx.textAlign = "center";
    ctx.fillText(rewardText, photoX + photoW - rw / 2 - 20, photoY + 55);
  }

  // Bottom-left Giant Pet Name + Species Badge overlaid cleanly on vignette
  const titleText = post.petName ? post.petName : `พบ${post.species}พลัดหลง`;
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 58px ${FONT}`;
  ctx.fillText(titleText, photoX + 28, photoY + photoH - 30);

  const spBadge = post.species;
  ctx.font = `800 26px ${FONT}`;
  const spW = ctx.measureText(spBadge).width + 44;
  ctx.fillStyle = accentPrimary;
  ctx.beginPath();
  ctx.roundRect(photoX + photoW - spW - 24, photoY + photoH - 72, spW, 48, 24);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.fillText(spBadge, photoX + photoW - spW / 2 - 24, photoY + photoH - 39);

  // 3. Clean Editorial Info Card (802..1122px)
  const infoY = 804;
  const infoH = 318;
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.05)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(44, infoY, W - 88, infoH, 28);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(44, infoY, W - 88, infoH, 28);
  ctx.stroke();

  // Trait Chips Row
  ctx.textAlign = "left";
  const traitList = [
    post.breed ? `พันธุ์ ${post.breed}` : null,
    post.color ? `สี ${post.color}` : null,
    post.gender && post.gender !== "ไม่ทราบ" && post.gender !== "ไม่ระบุ"
      ? `เพศ${post.gender}`
      : null,
  ].filter(Boolean) as string[];

  let chipX = 76;
  const chipY = infoY + 26;
  ctx.font = `700 24px ${FONT}`;
  for (const t of traitList) {
    const cw = ctx.measureText(t).width + 36;
    if (chipX + cw > W - 76) break;
    ctx.fillStyle = accentSoft;
    ctx.beginPath();
    ctx.roundRect(chipX, chipY, cw, 44, 22);
    ctx.fill();
    ctx.fillStyle = accentText;
    ctx.fillText(t, chipX + 18, chipY + 30);
    chipX += cw + 12;
  }

  // Location Row with Vector Pin
  const locY = traitList.length > 0 ? infoY + 114 : infoY + 62;
  drawVectorMapPin(ctx, 90, locY - 8, 28, accentPrimary);
  ctx.fillStyle = "#0f172a";
  ctx.font = `800 30px ${FONT}`;
  const locLine = [
    post.province ? `จ.${post.province}` : null,
    post.area || null,
    post.location || null,
  ]
    .filter(Boolean)
    .join(" • ");
  wrapCanvasText(ctx, locLine, 118, locY, W - 196, 38, 1);

  // Date Row with Vector Calendar
  const dateY = locY + 48;
  drawVectorCalendar(ctx, 90, dateY - 9, 24, "#64748b");
  ctx.fillStyle = "#475569";
  ctx.font = `600 25px ${FONT}`;
  ctx.fillText(
    `วันที่${isLost ? "หาย" : "พบ"}: ${formatThaiDate(post.eventDate)}`,
    118,
    dateY
  );

  // Subtle horizontal divider + Details
  if (post.details) {
    const divY = dateY + 24;
    ctx.strokeStyle = "#f1f5f9";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(76, divY);
    ctx.lineTo(W - 76, divY);
    ctx.stroke();

    ctx.fillStyle = "#334155";
    ctx.font = `500 25px ${FONT}`;
    wrapCanvasText(ctx, post.details, 76, divY + 38, W - 152, 36, 2);
  }

  // 4. Giant High-Contrast Phone CTA Footer + QR Code (1144..1314px)
  const footerY = 1142;
  const footerH = 170;
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.18)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(44, footerY, W - 88, footerH, 30);
  ctx.fill();
  ctx.restore();

  // Vibrant Phone Circle Icon on left
  ctx.fillStyle = accentPrimary;
  ctx.beginPath();
  ctx.arc(112, footerY + footerH / 2, 38, 0, Math.PI * 2);
  ctx.fill();
  drawVectorPhone(ctx, 112, footerY + footerH / 2, 34, "#ffffff");

  // Contact Label & Giant Phone Number (or Source Link CTA)
  const hasDirectPhone = Boolean(post.contactPhone && /\d{6,}/.test(post.contactPhone));
  ctx.textAlign = "left";
  ctx.fillStyle = "#cbd5e1";
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText(
    hasDirectPhone
      ? `พบเห็นกรุณาโทรแจ้งทันที${post.contactName ? ` (${post.contactName})` : ""}`
      : "เคสแชร์พิกัดจากโพสต์สาธารณะ (สแกน QR ดูต้นทาง)",
    168,
    footerY + 52
  );

  ctx.fillStyle = "#ffffff";
  ctx.font = hasDirectPhone ? `800 54px ${FONT}` : `800 36px ${FONT}`;
  ctx.fillText(
    hasDirectPhone ? post.contactPhone : "ติดต่อผ่านโพสต์ต้นทาง FB",
    168,
    footerY + (hasDirectPhone ? 114 : 108)
  );

  ctx.fillStyle = "#34d399";
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText("SmilePet Find • smilepet.site/find", 168, footerY + 148);

  // Right-side Scannable QR Code Card
  const hasRealId = Boolean(post.id && !post.id.startsWith("poster-"));
  const qrTargetUrl = hasRealId
    ? `https://smilepet.site/find/${post.id}`
    : "https://smilepet.site/find";

  const qrBoxSize = 132;
  const qrBoxX = W - 44 - 22 - qrBoxSize;
  const qrBoxY = footerY + (footerH - qrBoxSize) / 2;

  // Vertical subtle divider & scan label left of QR
  ctx.textAlign = "right";
  ctx.fillStyle = "#94a3b8";
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText("สแกนดูพิกัด", qrBoxX - 16, footerY + 76);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText("แจ้งเบาะแส", qrBoxX - 16, footerY + 104);

  // White rounded QR frame
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 18);
  ctx.fill();

  try {
    const QRCode = await import("qrcode");
    const qrDataUrl = await QRCode.toDataURL(qrTargetUrl, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0f172a", light: "#ffffff" },
    });
    const qrImg = await loadImageForCanvas(qrDataUrl);
    if (qrImg) {
      ctx.drawImage(qrImg, qrBoxX + 8, qrBoxY + 8, qrBoxSize - 16, qrBoxSize - 16);
    }
  } catch (err) {
    console.warn("QR generation skipped:", err);
  }

  // Trigger PNG Download
  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.download = `smilepet-find-${post.type}-${post.id.slice(0, 8)}.png`;
  link.href = dataUrl;
  link.click();
}
