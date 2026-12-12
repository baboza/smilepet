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
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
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
  const words = text.split(/\s+/);
  let line = "";
  let lineCount = 0;
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
      lineCount++;
      if (lineCount >= maxLines) return currentY;
    } else {
      line = testLine;
    }
  }
  if (line && lineCount < maxLines) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
};

/**
 * Generate a 1080x1350 social-shareable Lost/Found pet poster using HTML5 Canvas.
 */
export async function generateLostFoundPoster(post: LostFoundPost): Promise<void> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const isReunited = post.status === "reunited";
  const isLost = post.type === "lost";

  const gradStart = isReunited ? "#16a34a" : isLost ? "#f43f5e" : "#10b981";
  const gradEnd = isReunited ? "#0d9488" : isLost ? "#be123c" : "#047857";
  const bgTint = isReunited ? "#f0fdf4" : isLost ? "#fff5f7" : "#ecfdf5";
  const pillBg = isReunited ? "#dcfce7" : isLost ? "#ffe4e6" : "#d1fae5";
  const pillText = isReunited ? "#15803d" : isLost ? "#be123c" : "#047857";

  // Soft pastel gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, bgTint);
  bgGrad.addColorStop(0.45, "#ffffff");
  bgGrad.addColorStop(1, bgTint);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative background circles
  ctx.fillStyle = pillBg;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(980, 260, 140, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(90, 1120, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Top Gradient Banner with curved bottom feel
  const headerGrad = ctx.createLinearGradient(0, 0, W, 195);
  headerGrad.addColorStop(0, gradStart);
  headerGrad.addColorStop(1, gradEnd);
  ctx.fillStyle = headerGrad;
  ctx.beginPath();
  ctx.roundRect(0, 0, W, 185, [0, 0, 36, 36]);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "800 54px sans-serif";
  ctx.fillText(
    isReunited
      ? "🎉 เจอตัวแล้ว / กลับบ้านแล้ว!"
      : isLost
        ? "🚨 ประกาศตามหาสัตว์เลี้ยงหาย"
        : "🐾 ประกาศพบสัตว์เลี้ยงพลัดหลง",
    W / 2,
    88
  );

  // White pill subtitle
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.beginPath();
  ctx.roundRect(W / 2 - 280, 112, 560, 44, 22);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("SmilePet Find • ช่วยตามหาสัตว์หาย 77 จังหวัด", W / 2, 142);

  // Polaroid-style Photo Card with soft drop shadow
  const cardX = 64;
  const cardY = 215;
  const cardW = W - 128;
  const cardH = 540;

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 32);
  ctx.fill();
  ctx.restore();

  const photoX = cardX + 14;
  const photoY = cardY + 14;
  const photoW = cardW - 28;
  const photoH = cardH - 28;

  ctx.fillStyle = "#f1f5f9";
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 24);
  ctx.fill();

  if (post.imageUrl) {
    const img = await loadImageForCanvas(post.imageUrl);
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(photoX, photoY, photoW, photoH, 24);
      ctx.clip();

      // Soft blurred cover backdrop so portrait photos never have harsh bars
      const coverScale = Math.max(photoW / img.width, photoH / img.height);
      const coverW = img.width * coverScale;
      const coverH = img.height * coverScale;
      ctx.save();
      ctx.filter = "blur(22px)";
      ctx.globalAlpha = 0.42;
      ctx.drawImage(
        img,
        photoX + (photoW - coverW) / 2,
        photoY + (photoH - coverH) / 2,
        coverW,
        coverH
      );
      ctx.restore();

      // Sharp contain foreground so the pet's head/face is NEVER cropped
      const containScale = Math.min(photoW / img.width, photoH / img.height);
      const drawW = img.width * containScale;
      const drawH = img.height * containScale;
      const dx = photoX + (photoW - drawW) / 2;
      const dy = photoY + (photoH - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 40px sans-serif";
    ctx.textAlign = "center";
    const fallbackEmoji =
      post.species === "แมว"
        ? "🐱"
        : post.species === "นก"
          ? "🦜"
          : post.species === "สุนัข"
            ? "🐶"
            : "🐾";
    ctx.fillText(`${fallbackEmoji} ไม่มีรูปภาพ`, W / 2, photoY + photoH / 2);
  }

  // Floating Province Badge on Photo bottom-left
  const provinceLabel = `📍 จ.${post.province || "มหาสารคาม"}`;
  ctx.font = "bold 24px sans-serif";
  const provWidth = Math.min(360, ctx.measureText(provinceLabel).width + 44);
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.beginPath();
  ctx.roundRect(photoX + 20, photoY + photoH - 64, provWidth, 46, 23);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText(provinceLabel, photoX + 40, photoY + photoH - 33);

  // Floating Reward Ribbon on Photo top-right
  if (post.reward && !isReunited) {
    const rewardText = `🎁 สินน้ำใจ ${post.reward}`;
    ctx.font = "bold 24px sans-serif";
    const rw = Math.min(420, ctx.measureText(rewardText).width + 44);
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.roundRect(photoX + photoW - rw - 20, photoY + 20, rw, 48, 24);
    ctx.fill();
    ctx.fillStyle = "#451a03";
    ctx.textAlign = "center";
    ctx.fillText(rewardText, photoX + photoW - rw / 2 - 20, photoY + 52);
  }

  // Details Card Container
  const infoY = 782;
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.06)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(64, infoY, W - 128, 355, 28);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = pillBg;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(64, infoY, W - 128, 355, 28);
  ctx.stroke();

  // Pet Name & Species Badge
  ctx.textAlign = "left";
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 48px sans-serif";
  const titleText = post.petName
    ? `${post.petName}`
    : `พบ${post.species}พลัดหลง`;
  ctx.fillText(titleText, 98, infoY + 66);

  // Species pill next to name or right-aligned
  const spBadge = post.species;
  ctx.font = "bold 24px sans-serif";
  const spW = ctx.measureText(spBadge).width + 38;
  ctx.fillStyle = pillBg;
  ctx.beginPath();
  ctx.roundRect(W - 98 - spW, infoY + 26, spW, 46, 23);
  ctx.fill();
  ctx.fillStyle = pillText;
  ctx.textAlign = "center";
  ctx.fillText(spBadge, W - 98 - spW / 2, infoY + 57);

  // Trait Pills Row
  ctx.textAlign = "left";
  const traitList = [
    post.breed ? `พันธุ์: ${post.breed}` : null,
    post.color ? `สี: ${post.color}` : null,
    post.gender && post.gender !== "ไม่ทราบ" ? `เพศ: ${post.gender}` : null,
  ].filter(Boolean) as string[];

  let chipX = 98;
  const chipY = infoY + 94;
  ctx.font = "bold 24px sans-serif";
  for (const t of traitList) {
    const cw = ctx.measureText(t).width + 32;
    if (chipX + cw > W - 98) break;
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.roundRect(chipX, chipY, cw, 44, 14);
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#334155";
    ctx.fillText(t, chipX + 16, chipY + 30);
    chipX += cw + 12;
  }

  // Location & Date
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 28px sans-serif";
  const locLine = [
    post.province ? `จ.${post.province}` : null,
    post.area || null,
    post.location || null,
  ]
    .filter(Boolean)
    .join(" • ");
  ctx.fillText(`📍 ${locLine}`, 98, infoY + 188);

  ctx.fillStyle = "#64748b";
  ctx.font = "600 24px sans-serif";
  ctx.fillText(
    `📅 วันที่${isLost ? "หาย" : "พบ"}: ${formatThaiDate(post.eventDate)}`,
    98,
    infoY + 230
  );

  // Extra details
  if (post.details) {
    ctx.fillStyle = "#475569";
    ctx.font = "500 24px sans-serif";
    wrapCanvasText(ctx, post.details, 98, infoY + 276, W - 196, 34, 2);
  }

  // Contact CTA Footer Gradient Card
  const footerGrad = ctx.createLinearGradient(64, 1162, W - 64, 1300);
  footerGrad.addColorStop(0, "#14532d");
  footerGrad.addColorStop(1, "#065f46");
  ctx.fillStyle = footerGrad;
  ctx.beginPath();
  ctx.roundRect(64, 1162, W - 128, 136, 28);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.fillStyle = "#bbf7d0";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText(
    `หากพบเห็นกรุณาติดต่อ${post.contactName ? ` (${post.contactName})` : ""}:`,
    100,
    1212
  );

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 48px sans-serif";
  ctx.fillText(`📞 ${post.contactPhone}`, 100, 1270);

  // Right-side white pill badge
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.roundRect(W - 385, 1192, 290, 76, 18);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = "#86efac";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("SmilePet Find", W - 240, 1224);
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 20px sans-serif";
  ctx.fillText("smilepet.site/find", W - 240, 1254);

  // Trigger PNG Download
  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.download = `smilepet-find-${post.type}-${post.id.slice(0, 8)}.png`;
  link.href = dataUrl;
  link.click();
}
