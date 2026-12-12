import { db } from "@/lib/firebase/config";
import { collection, doc, getDoc, getDocs, orderBy, query } from "firebase/firestore";

export interface CmsService {
  id: string;
  title: string;
  description: string;
  priceText?: string;
  badge?: string;
  icon?: string;
  imageUrl?: string;
  order?: number;
  active: boolean;
  createdAt?: string;
}

export interface CmsPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  coverImage?: string;
  seoDescription?: string;
  status: "published" | "draft";
  createdAt: string;
  updatedAt?: string;
}

export interface PublicSiteConfig {
  clinicName: string;
  phone: string;
  address: string;
  logoUrl: string;
  openingHours: string;
  facebookUrl: string;
  googleMapsUrl: string;
  lineOaUrl: string;
  heroTitle: string;
  heroSubtitle: string;
}

export const DEFAULT_SITE_CONFIG: PublicSiteConfig = {
  clinicName: "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
  phone: "092-620-9566",
  address: "ตำบลเกิ้ง อำเภอเมืองมหาสารคาม จังหวัดมหาสารคาม 44000",
  logoUrl: "",
  openingHours: "จ.–พฤ. 17:00–21:00 น. • ส.–อา. 09:00–21:00 น. (หยุดวันศุกร์)",
  facebookUrl: "https://www.facebook.com/SmilePetClinicMahaSarakham",
  googleMapsUrl: "https://maps.app.goo.gl/6ZCukcdUVQAkdZip9",
  lineOaUrl: "",
  heroTitle: "ดูแลน้องหมา น้องแมว ด้วยหัวใจและมาตรฐานสัตวแพทย์",
  heroSubtitle:
    "คลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม ให้บริการตรวจรักษาโรคทั่วไป วัคซีน ตรวจเลือด ผ่าตัดทำหมัน อาบน้ำตัดขน และฝากเลี้ยงแมวครบวงจร",
};

export const DEFAULT_SERVICES: Omit<CmsService, "id">[] = [
  {
    title: "ตรวจรักษาโรคทั่วไป (OPD) & ผ่าตัด",
    description:
      "ตรวจวินิจฉัยโรคทั่วไป ดูแลอาการป่วยเฉียบพลัน-เรื้อรัง ทำแผล ผ่าตัดทำหมัน และให้คำปรึกษาโดยสัตวแพทย์",
    priceText: "เริ่มต้น 150 บาท",
    badge: "บริการหลัก",
    icon: "stethoscope",
    order: 1,
    active: true,
  },
  {
    title: "ตรวจเลือด & ตรวจคัดกรองโรค",
    description:
      "ตรวจค่าเลือด CBC / เคมีเลือด ตรวจคัดกรองโรคติดเชื้อด้วยชุดตรวจมาตรฐาน และบันทึกผลแล็บแบบดิจิทัล",
    priceText: "รู้ผลไว",
    badge: "ผลแล็บแม่นยำ",
    icon: "microscope",
    order: 2,
    active: true,
  },
  {
    title: "ฉีดวัคซีน & ป้องกันเห็บหมัด-พยาธิ",
    description:
      "โปรแกรมวัคซีนสุนัข-แมวครบช่วงวัย ป้องกันพิษสุนัขบ้า พยาธิหนอนหัวใจ และเห็บหมัด พร้อมระบบแจ้งเตือนนัดซ้ำ",
    priceText: "เริ่มต้น 250 บาท",
    badge: "แนะนำ",
    icon: "syringe",
    order: 3,
    active: true,
  },
  {
    title: "อาบน้ำตัดขน (Grooming & Spa)",
    description:
      "อาบน้ำ ตัดขน ตัดเล็บ เช็ดหู บีบต่อมเหม็น และสปาดูแลผิวหนังด้วยผลิตภัณฑ์อ่อนโยนสำหรับสัตว์เลี้ยง",
    priceText: "เริ่มต้น 250 บาท",
    badge: "ยอดนิยม",
    icon: "scissors",
    order: 4,
    active: true,
  },
  {
    title: "ฝากเลี้ยงแมว",
    description:
      "ห้องพักปรับอากาศสะอาด ปลอดภัย แยกโซนเฉพาะน้องแมว มีทีมงานดูแลใกล้ชิดและรายงานอาการทุกวัน",
    priceText: "เริ่มต้น 300 บาท/คืน",
    badge: "ห้องแอร์ส่วนตัว",
    icon: "home",
    order: 5,
    active: true,
  },
  {
    title: "รับฝากสัตว์ป่วย (Admit)",
    description:
      "ดูแลผู้ป่วยในให้น้ำเกลือ ให้ยาตามเวลา และเฝ้าติดตามอาการอย่างใกล้ชิดโดยทีมสัตวแพทย์",
    priceText: "ดูแลใกล้ชิด",
    badge: "ผู้ป่วยใน",
    icon: "heart",
    order: 6,
    active: true,
  },
];

export const CMS_QUERY_KEYS = {
  services: ["cms-services"] as const,
  posts: ["cms-posts"] as const,
  publicSite: ["cms-public-site"] as const,
  affiliateProducts: ["cms-affiliate-products"] as const,
};

export async function fetchPublicSiteConfig(): Promise<PublicSiteConfig> {
  try {
    const snap = await getDoc(doc(db, "clinic_settings", "demo-clinic"));
    if (!snap.exists()) return DEFAULT_SITE_CONFIG;
    const d = snap.data() as any;
    return {
      clinicName: d.clinicName || DEFAULT_SITE_CONFIG.clinicName,
      phone: d.phone || DEFAULT_SITE_CONFIG.phone,
      address: d.address || DEFAULT_SITE_CONFIG.address,
      logoUrl: d.logoUrl || "",
      openingHours: d.openingHours || DEFAULT_SITE_CONFIG.openingHours,
      facebookUrl: d.facebookUrl || DEFAULT_SITE_CONFIG.facebookUrl,
      googleMapsUrl: d.googleMapsUrl || DEFAULT_SITE_CONFIG.googleMapsUrl,
      lineOaUrl: d.lineOaUrl || "",
      heroTitle: d.heroTitle || DEFAULT_SITE_CONFIG.heroTitle,
      heroSubtitle: d.heroSubtitle || DEFAULT_SITE_CONFIG.heroSubtitle,
    };
  } catch {
    return DEFAULT_SITE_CONFIG;
  }
}

export async function fetchCmsServices(): Promise<CmsService[]> {
  const snap = await getDocs(collection(db, "cms_services"));
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as any) }) as CmsService)
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}

export async function fetchCmsPosts(): Promise<CmsPost[]> {
  const snap = await getDocs(query(collection(db, "cms_posts"), orderBy("createdAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as CmsPost);
}

export interface AffiliateProduct {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  badge: string;
  priceText: string;
  commissionHint: string;
  emoji: string;
  url: string;
  active: boolean;
}

export const DEFAULT_AFFILIATE_PRODUCTS: AffiliateProduct[] = [
  {
    id: "gps-airtag-collar",
    title: "ปลอกคอติด GPS / AirTag กันน้องหาย",
    subtitle: "สายซิลิโคนนุ่ม ใส่ตัวติดตามได้ ติดตามพิกัดแบบเรียลไทม์",
    category: "ป้องกันสัตว์หาย",
    badge: "ขายดี • คอมมิชชั่นสูง",
    priceText: "฿159 - ฿490",
    commissionHint: "Extra Comm ~10-20%",
    emoji: "📍",
    url: "https://shopee.co.th/search?keyword=%E0%B8%9B%E0%B8%A5%E0%B8%AD%E0%B8%81%E0%B8%84%E0%B8%AD%20GPS%20AirTag%20%E0%B9%81%E0%B8%A1%E0%B8%A7%20%E0%B8%AA%E0%B8%B8%E0%B8%99%E0%B8%B1%E0%B8%82",
    active: true,
  },
  {
    id: "pet-camera-feeder",
    title: "กล้องดูสัตว์เลี้ยง / เครื่องให้อาหารอัตโนมัติ",
    subtitle: "ดูน้องผ่านมือถือ 24 ชม. พูดคุยผ่านกล้องได้ ลดความเครียดเวลาไม่อยู่บ้าน",
    category: "ไอทีสัตว์เลี้ยง",
    badge: "ยอดฮิต • High Ticket",
    priceText: "฿790 - ฿1,890",
    commissionHint: "Extra Comm ~8-15%",
    emoji: "📹",
    url: "https://shopee.co.th/search?keyword=%E0%B8%81%E0%B8%A5%E0%B9%89%E0%B8%AD%E0%B8%87%E0%B8%94%E0%B8%B9%E0%B8%AA%E0%B8%B1%E0%B8%95%E0%B8%A7%E0%B9%8C%E0%B9%80%E0%B8%A5%E0%B8%B5%E0%B9%89%E0%B8%A2%E0%B8%87%20%E0%B9%80%E0%B8%84%E0%B8%A3%E0%B8%B7%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B9%83%E0%B8%AB%E0%B9%89%E0%B8%AD%E0%B8%B2%E0%B8%AB%E0%B8%B2%E0%B8%A3%E0%B8%AD%E0%B8%B1%E0%B8%95%E0%B9%82%E0%B8%99%E0%B8%A1%E0%B8%B1%E0%B8%95%E0%B8%B4",
    active: true,
  },
  {
    id: "secure-cat-carrier",
    title: "กระเป๋า-ตะกร้าพกพานิรภัย (ล็อค 2 ชั้น)",
    subtitle: "ป้องกันน้องตกใจกระโดดหนีระหว่างพาไปคลินิกหรือเดินทาง",
    category: "เดินทางปลอดภัย",
    badge: "สัตวแพทย์แนะนำ",
    priceText: "฿299 - ฿890",
    commissionHint: "Extra Comm ~10-18%",
    emoji: "🎒",
    url: "https://shopee.co.th/search?keyword=%E0%B8%81%E0%B8%A3%E0%B8%B0%E0%B9%80%E0%B8%9B%E0%B9%8B%E0%B8%B2%E0%B9%81%E0%B8%A1%E0%B8%A7%20%E0%B8%95%E0%B8%B0%E0%B8%81%E0%B8%A3%E0%B9%89%E0%B8%B2%E0%B9%81%E0%B8%A1%E0%B8%A7%E0%B8%99%E0%B8%B4%E0%B8%A3%E0%B8%A0%E0%B8%B1%E0%B8%A2",
    active: true,
  },
  {
    id: "pet-supplement-care",
    title: "วิตามินบำรุงภูมิคุ้มกัน & ปลอกคอเรืองแสง",
    subtitle: "ช่วยให้น้องแข็งแรง มองเห็นชัดในที่มืดเวลาเดินเล่นกลางคืน",
    category: "ดูแลสุขภาพ",
    badge: "ซื้อซ้ำบ่อย",
    priceText: "฿129 - ฿450",
    commissionHint: "Extra Comm ~15-25%",
    emoji: "💊",
    url: "https://shopee.co.th/search?keyword=%E0%B8%A7%E0%B8%B4%E0%B8%95%E0%B8%B2%E0%B8%A1%E0%B8%B4%E0%B8%99%E0%B8%AA%E0%B8%B1%E0%B8%95%E0%B8%A7%E0%B9%8C%E0%B9%80%E0%B8%A5%E0%B8%B5%E0%B9%89%E0%B8%A2%E0%B8%87%20%E0%B8%9B%E0%B8%A5%E0%B8%AD%E0%B8%81%E0%B8%84%E0%B8%AD%E0%B9%80%E0%B8%A3%E0%B8%B7%E0%B8%AD%E0%B8%87%E0%B9%81%E0%B8%AA%E0%B8%87",
    active: true,
  },
];

export async function fetchAffiliateProducts(): Promise<AffiliateProduct[]> {
  try {
    const snap = await getDoc(doc(db, "cms_settings", "affiliate_products"));
    if (snap.exists()) {
      const data = snap.data() as { items?: AffiliateProduct[] };
      if (Array.isArray(data.items) && data.items.length > 0) {
        return data.items;
      }
    }
  } catch (err) {
    console.warn("fetchAffiliateProducts fallback to default:", err);
  }
  return DEFAULT_AFFILIATE_PRODUCTS;
}
