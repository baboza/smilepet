"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
} from "firebase/firestore";
import {
  Globe,
  Plus,
  Edit3,
  Trash2,
  ExternalLink,
  BookOpen,
  Layers,
  Settings,
  X,
  Save,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
  ShoppingBag,
} from "lucide-react";

import { db } from "@/lib/firebase/config";
import { uploadImage } from "@/lib/firebase/storage";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import {
  CMS_QUERY_KEYS,
  CmsPost,
  CmsService,
  AffiliateProduct,
  DEFAULT_AFFILIATE_PRODUCTS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
  fetchAffiliateProducts,
  fetchCmsPosts,
  fetchCmsServices,
  fetchPublicSiteConfig,
} from "@/lib/cms";

const generateSlug = (title: string) => {
  const cleaned = title
    .trim()
    .toLowerCase()
    .replace(/[^\u0E00-\u0E7Fa-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 70);
  return cleaned || `post-${Date.now()}`;
};

export default function CmsAdminPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"services" | "posts" | "site" | "affiliate">("services");

  // Queries
  const { data: services = [], isLoading: loadingServices } = useQuery({
    queryKey: CMS_QUERY_KEYS.services,
    queryFn: fetchCmsServices,
  });

  const { data: posts = [], isLoading: loadingPosts } = useQuery({
    queryKey: CMS_QUERY_KEYS.posts,
    queryFn: fetchCmsPosts,
  });

  const { data: siteConfig = DEFAULT_SITE_CONFIG } = useQuery({
    queryKey: CMS_QUERY_KEYS.publicSite,
    queryFn: fetchPublicSiteConfig,
  });

  const { data: affiliateProducts = DEFAULT_AFFILIATE_PRODUCTS } = useQuery({
    queryKey: CMS_QUERY_KEYS.affiliateProducts,
    queryFn: fetchAffiliateProducts,
  });

  const [affiliateForm, setAffiliateForm] = useState<AffiliateProduct[]>(DEFAULT_AFFILIATE_PRODUCTS);
  const [savingAffiliate, setSavingAffiliate] = useState(false);
  const [affiliateSavedToast, setAffiliateSavedToast] = useState(false);

  useEffect(() => {
    if (affiliateProducts && affiliateProducts.length > 0) {
      setAffiliateForm(affiliateProducts);
    }
  }, [affiliateProducts]);

  // Service Modal State
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<CmsService | null>(null);
  const [srvTitle, setSrvTitle] = useState("");
  const [srvDesc, setSrvDesc] = useState("");
  const [srvPrice, setSrvPrice] = useState("");
  const [srvBadge, setSrvBadge] = useState("");
  const [srvIcon, setSrvIcon] = useState("stethoscope");
  const [srvOrder, setSrvOrder] = useState("1");
  const [srvActive, setSrvActive] = useState(true);
  const [srvImageFile, setSrvImageFile] = useState<File | null>(null);
  const [srvImagePreview, setSrvImagePreview] = useState<string>("");
  const [savingService, setSavingService] = useState(false);
  const srvFileRef = useRef<HTMLInputElement>(null);

  // Post Modal State
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<CmsPost | null>(null);
  const [postTitle, setPostTitle] = useState("");
  const [postSlug, setPostSlug] = useState("");
  const [postCategory, setPostCategory] = useState("การดูแลสัตว์เลี้ยง");
  const [postExcerpt, setPostExcerpt] = useState("");
  const [postContent, setPostContent] = useState("");
  const [postStatus, setPostStatus] = useState<"published" | "draft">("published");
  const [postCoverFile, setPostCoverFile] = useState<File | null>(null);
  const [postCoverPreview, setPostCoverPreview] = useState<string>("");
  const [savingPost, setSavingPost] = useState(false);
  const postFileRef = useRef<HTMLInputElement>(null);

  // Site Config Form State
  const [siteForm, setSiteForm] = useState(DEFAULT_SITE_CONFIG);
  const [savingSite, setSavingSite] = useState(false);
  const [siteSavedToast, setSiteSavedToast] = useState(false);

  useEffect(() => {
    if (siteConfig) {
      setSiteForm(siteConfig);
    }
  }, [siteConfig]);

  // --- Service Actions ---
  const openAddService = () => {
    setEditingService(null);
    setSrvTitle("");
    setSrvDesc("");
    setSrvPrice("");
    setSrvBadge("");
    setSrvIcon("stethoscope");
    setSrvOrder(String(services.length + 1));
    setSrvActive(true);
    setSrvImageFile(null);
    setSrvImagePreview("");
    setServiceModalOpen(true);
  };

  const openEditService = (srv: CmsService) => {
    setEditingService(srv);
    setSrvTitle(srv.title);
    setSrvDesc(srv.description);
    setSrvPrice(srv.priceText || "");
    setSrvBadge(srv.badge || "");
    setSrvIcon(srv.icon || "stethoscope");
    setSrvOrder(String(srv.order ?? 1));
    setSrvActive(srv.active);
    setSrvImageFile(null);
    setSrvImagePreview(srv.imageUrl || "");
    setServiceModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingService(true);
    try {
      let imageUrl = srvImagePreview;
      if (srvImageFile) {
        const path = `cms/services/${Date.now()}_${srvImageFile.name}`;
        imageUrl = await uploadImage(srvImageFile, path);
      }

      const payload = {
        title: srvTitle.trim(),
        description: srvDesc.trim(),
        priceText: srvPrice.trim(),
        badge: srvBadge.trim(),
        icon: srvIcon,
        order: Number(srvOrder) || 1,
        active: srvActive,
        imageUrl: imageUrl || "",
        updatedAt: new Date().toISOString(),
      };

      if (editingService) {
        await updateDoc(doc(db, "cms_services", editingService.id), payload);
      } else {
        await addDoc(collection(db, "cms_services"), {
          ...payload,
          createdAt: new Date().toISOString(),
        });
      }

      queryClient.invalidateQueries({ queryKey: CMS_QUERY_KEYS.services });
      setServiceModalOpen(false);
    } catch (err) {
      console.error(err);
      alert("เกิดข้อผิดพลาดในการบันทึกบริการ");
    } finally {
      setSavingService(false);
    }
  };

  const handleSeedDefaultServices = async () => {
    try {
      const nowIso = new Date().toISOString();
      await Promise.all(
        DEFAULT_SERVICES.map((srv) =>
          addDoc(collection(db, "cms_services"), { ...srv, createdAt: nowIso })
        )
      );
      queryClient.invalidateQueries({ queryKey: CMS_QUERY_KEYS.services });
    } catch (err) {
      console.error(err);
      alert("ไม่สามารถเพิ่มบริการเริ่มต้นได้");
    }
  };

  const handleToggleServiceActive = async (srv: CmsService) => {
    await updateDoc(doc(db, "cms_services", srv.id), { active: !srv.active });
    queryClient.invalidateQueries({ queryKey: CMS_QUERY_KEYS.services });
  };

  const handleDeleteService = async (srv: CmsService) => {
    if (window.confirm(`ต้องการลบบริการ "${srv.title}" ใช่หรือไม่?`)) {
      await deleteDoc(doc(db, "cms_services", srv.id));
      queryClient.invalidateQueries({ queryKey: CMS_QUERY_KEYS.services });
    }
  };

  // --- Post Actions ---
  const openAddPost = () => {
    setEditingPost(null);
    setPostTitle("");
    setPostSlug("");
    setPostCategory("การดูแลสัตว์เลี้ยง");
    setPostExcerpt("");
    setPostContent("");
    setPostStatus("published");
    setPostCoverFile(null);
    setPostCoverPreview("");
    setPostModalOpen(true);
  };

  const openEditPost = (post: CmsPost) => {
    setEditingPost(post);
    setPostTitle(post.title);
    setPostSlug(post.slug);
    setPostCategory(post.category || "การดูแลสัตว์เลี้ยง");
    setPostExcerpt(post.excerpt || "");
    setPostContent(post.content || "");
    setPostStatus(post.status || "published");
    setPostCoverFile(null);
    setPostCoverPreview(post.coverImage || "");
    setPostModalOpen(true);
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPost(true);
    try {
      let coverImage = postCoverPreview;
      if (postCoverFile) {
        const path = `cms/posts/${Date.now()}_${postCoverFile.name}`;
        coverImage = await uploadImage(postCoverFile, path);
      }

      const finalSlug = postSlug.trim() || generateSlug(postTitle);
      const payload = {
        title: postTitle.trim(),
        slug: finalSlug,
        category: postCategory,
        excerpt: postExcerpt.trim(),
        seoDescription: postExcerpt.trim(),
        content: postContent.trim(),
        status: postStatus,
        coverImage: coverImage || "",
        updatedAt: new Date().toISOString(),
      };

      if (editingPost) {
        await updateDoc(doc(db, "cms_posts", editingPost.id), payload);
      } else {
        await addDoc(collection(db, "cms_posts"), {
          ...payload,
          createdAt: new Date().toISOString(),
        });
      }

      queryClient.invalidateQueries({ queryKey: CMS_QUERY_KEYS.posts });
      setPostModalOpen(false);
    } catch (err) {
      console.error(err);
      alert("เกิดข้อผิดพลาดในการบันทึกบทความ");
    } finally {
      setSavingPost(false);
    }
  };

  const handleDeletePost = async (post: CmsPost) => {
    if (window.confirm(`ต้องการลบบทความ "${post.title}" ใช่หรือไม่?`)) {
      await deleteDoc(doc(db, "cms_posts", post.id));
      queryClient.invalidateQueries({ queryKey: CMS_QUERY_KEYS.posts });
    }
  };

  // --- Site Settings Save ---
  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSite(true);
    setSiteSavedToast(false);
    try {
      await setDoc(
        doc(db, "clinic_settings", "demo-clinic"),
        {
          clinicName: siteForm.clinicName.trim(),
          phone: siteForm.phone.trim(),
          address: siteForm.address.trim(),
          openingHours: siteForm.openingHours.trim(),
          facebookUrl: siteForm.facebookUrl.trim(),
          googleMapsUrl: siteForm.googleMapsUrl.trim(),
          lineOaUrl: siteForm.lineOaUrl.trim(),
          heroTitle: siteForm.heroTitle.trim(),
          heroSubtitle: siteForm.heroSubtitle.trim(),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      queryClient.invalidateQueries({ queryKey: CMS_QUERY_KEYS.publicSite });
      setSiteSavedToast(true);
      setTimeout(() => setSiteSavedToast(false), 3000);
    } catch (err) {
      console.error(err);
      alert("เกิดข้อผิดพลาดในการบันทึกข้อมูลหน้าเว็บ");
    } finally {
      setSavingSite(false);
    }
  };

  const handleSaveAffiliate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAffiliate(true);
    setAffiliateSavedToast(false);
    try {
      await setDoc(
        doc(db, "cms_settings", "affiliate_products"),
        {
          items: affiliateForm,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      queryClient.invalidateQueries({ queryKey: CMS_QUERY_KEYS.affiliateProducts });
      setAffiliateSavedToast(true);
      setTimeout(() => setAffiliateSavedToast(false), 3000);
    } catch (err) {
      console.error(err);
      alert("เกิดข้อผิดพลาดในการบันทึกลิงก์ Shopee Affiliate");
    } finally {
      setSavingAffiliate(false);
    }
  };

  const publishedCount = posts.filter((p) => p.status === "published").length;
  const activeServicesCount = services.filter((s) => s.active).length;

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        title="จัดการเว็บไซต์ & SEO (CMS)"
        subtitle="จัดการบริการหน้าเว็บ บทความ SEO และข้อมูลติดต่อที่แสดงบน smilepet.site"
        actions={
          <>
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
            >
              <Globe size={14} />
              <span>เปิดดูหน้าเว็บจริง</span>
              <ExternalLink size={12} />
            </Link>
            {activeTab === "services" && (
              <button
                onClick={openAddService}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl shadow-xs transition-colors"
              >
                <Plus size={15} /> เพิ่มบริการใหม่
              </button>
            )}
            {activeTab === "posts" && (
              <button
                onClick={openAddPost}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors"
              >
                <Plus size={15} /> เขียนบทความ SEO ใหม่
              </button>
            )}
          </>
        }
      >
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit overflow-x-auto hide-scrollbar">
          <button
            onClick={() => setActiveTab("services")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === "services"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Layers size={14} /> บริการหน้าเว็บ ({services.length})
          </button>
          <button
            onClick={() => setActiveTab("posts")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === "posts"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <BookOpen size={14} /> บทความ / โพสต์ SEO ({posts.length})
          </button>
          <button
            onClick={() => setActiveTab("site")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === "site"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Settings size={14} /> ข้อมูลเว็บ & โซเชียล
          </button>
          <button
            onClick={() => setActiveTab("affiliate")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === "affiliate"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <ShoppingBag size={14} /> Shopee Affiliate
          </button>
        </div>
      </PageHeader>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            title="บริการที่แสดงบนเว็บ"
            value={`${activeServicesCount} / ${services.length || 6}`}
            subtitle={services.length === 0 ? "ใช้ชุดเริ่มต้นอัตโนมัติ" : "รายการในฐานข้อมูล CMS"}
            icon={Layers}
            colorScheme="mint"
            onClick={() => setActiveTab("services")}
          />
          <StatCard
            title="บทความ SEO ที่เผยแพร่"
            value={`${publishedCount} บทความ`}
            subtitle={`แบบร่าง ${posts.length - publishedCount} บทความ`}
            icon={BookOpen}
            colorScheme="blue"
            onClick={() => setActiveTab("posts")}
          />
          <StatCard
            title="โดเมนสาธารณะ"
            value="smilepet.site"
            subtitle="พร้อม Schema.org & Sitemap SEO"
            icon={Globe}
            colorScheme="purple"
            onClick={() => setActiveTab("site")}
          />
        </div>

        {/* TAB 1: Services Management */}
        {activeTab === "services" && (
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            {loadingServices ? (
              <div className="p-4 space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-14 bg-slate-50 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : services.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase">
                      <th className="py-3 px-5">ลำดับ</th>
                      <th className="py-3 px-4">ชื่อบริการ & รายละเอียด</th>
                      <th className="py-3 px-4">ราคา / ป้ายกำกับ</th>
                      <th className="py-3 px-4">การแสดงผล</th>
                      <th className="py-3 px-5 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {services.map((srv) => (
                      <tr key={srv.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 font-bold text-slate-500 tabular-nums">
                          #{srv.order ?? "-"}
                        </td>
                        <td className="py-3.5 px-4 max-w-md">
                          <p className="font-semibold text-slate-900">{srv.title}</p>
                          <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                            {srv.description}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                          <p className="font-bold text-mint-700">{srv.priceText || "-"}</p>
                          {srv.badge && (
                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold text-[10px]">
                              {srv.badge}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            onClick={() => handleToggleServiceActive(srv)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                              srv.active
                                ? "bg-mint-50 text-mint-700 border-mint-200"
                                : "bg-slate-100 text-slate-500 border-slate-200"
                            }`}
                          >
                            {srv.active ? <Eye size={12} /> : <EyeOff size={12} />}
                            {srv.active ? "แสดงบนเว็บ" : "ซ่อนอยู่"}
                          </button>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => openEditService(srv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-blue-600 hover:text-white transition-colors"
                            >
                              <Edit3 size={13} /> แก้ไข
                            </button>
                            <button
                              onClick={() => handleDeleteService(srv)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-14 px-6 text-center space-y-3">
                <Sparkles size={32} className="mx-auto text-mint-500" />
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    ยังไม่ได้ปรับแต่งบริการใน CMS (หน้าเว็บกำลังแสดงชุดบริการเริ่มต้น 6 รายการ)
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    กดปุ่มด้านล่างเพื่อโหลดบริการเริ่มต้น 6 รายการเข้าฐานข้อมูลแล้วเริ่มแก้ไขราคา/รายละเอียดได้ทันที
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    onClick={handleSeedDefaultServices}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-mint-600 hover:bg-mint-700 text-white text-xs font-bold shadow-xs"
                  >
                    <Sparkles size={14} /> โหลดชุดบริการเริ่มต้น 6 รายการ
                  </button>
                  <button
                    onClick={openAddService}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold"
                  >
                    <Plus size={14} /> เพิ่มบริการเอง
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SEO Blog Posts */}
        {activeTab === "posts" && (
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            {loadingPosts ? (
              <div className="p-4 space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-14 bg-slate-50 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : posts.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase">
                      <th className="py-3 px-5">หัวข้อบทความ & URL Slug</th>
                      <th className="py-3 px-4">หมวดหมู่</th>
                      <th className="py-3 px-4">สถานะ</th>
                      <th className="py-3 px-5 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {posts.map((post) => (
                      <tr key={post.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 max-w-lg">
                          <p className="font-semibold text-slate-900">{post.title}</p>
                          <p className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                            /blog/{post.slug}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">
                            {post.category}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                              post.status === "published"
                                ? "bg-mint-50 text-mint-700 border-mint-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {post.status === "published" ? "เผยแพร่แล้ว" : "แบบร่าง"}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {post.status === "published" && (
                              <Link
                                href={`/blog/${post.slug}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-mint-700 bg-mint-50 hover:bg-mint-600 hover:text-white transition-colors"
                              >
                                ดูหน้าเว็บ <ExternalLink size={12} />
                              </Link>
                            )}
                            <button
                              onClick={() => openEditPost(post)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-blue-600 hover:text-white transition-colors"
                            >
                              <Edit3 size={13} /> แก้ไข
                            </button>
                            <button
                              onClick={() => handleDeletePost(post)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-14 px-6 text-center space-y-3">
                <BookOpen size={32} className="mx-auto text-slate-300" />
                <div>
                  <p className="text-sm font-bold text-slate-700">ยังไม่มีบทความ SEO</p>
                  <p className="text-xs text-slate-400 mt-1">
                    เริ่มเขียนบทความดูแลสัตว์เลี้ยง โปรโมชั่น หรือเคสรักษา เพื่อช่วยดึงลูกค้าจาก Google Search มหาสารคาม
                  </p>
                </div>
                <button
                  onClick={openAddPost}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  <Plus size={14} /> เขียนบทความแรก
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Website & Social Settings */}
        {activeTab === "site" && (
          <form onSubmit={handleSaveSiteConfig}>
            <section className="bg-white p-6 rounded-2xl border border-slate-200/80 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    ตั้งค่าหน้าแรก & ช่องทางติดต่อ (smilepet.site)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ข้อมูลนี้จะแสดงบนหน้าแรก, ปุ่ม Facebook, แผนที่ Google Maps และ LINE OA
                  </p>
                </div>
                {siteSavedToast && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-mint-50 text-mint-700 border border-mint-200">
                    <CheckCircle2 size={14} /> บันทึกเรียบร้อยแล้ว
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ชื่อคลินิก (แสดงบนเว็บและ SEO Title)
                  </label>
                  <input
                    type="text"
                    value={siteForm.clinicName}
                    onChange={(e) => setSiteForm({ ...siteForm, clinicName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    เบอร์โทรคลินิก
                  </label>
                  <input
                    type="text"
                    value={siteForm.phone}
                    onChange={(e) => setSiteForm({ ...siteForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    เวลาเปิด-ปิดทำการ
                  </label>
                  <input
                    type="text"
                    value={siteForm.openingHours}
                    onChange={(e) => setSiteForm({ ...siteForm, openingHours: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ที่อยู่คลินิก
                  </label>
                  <input
                    type="text"
                    value={siteForm.address}
                    onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    พาดหัวใหญ่หน้าแรก (Hero Headline)
                  </label>
                  <input
                    type="text"
                    value={siteForm.heroTitle}
                    onChange={(e) => setSiteForm({ ...siteForm, heroTitle: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    คำอธิบายหน้าแรก (Hero Subtitle / SEO Description)
                  </label>
                  <textarea
                    rows={2}
                    value={siteForm.heroSubtitle}
                    onChange={(e) => setSiteForm({ ...siteForm, heroSubtitle: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-mint-500/30 resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ลิงก์เพจ Facebook
                  </label>
                  <input
                    type="url"
                    value={siteForm.facebookUrl}
                    onChange={(e) => setSiteForm({ ...siteForm, facebookUrl: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ลิงก์ Google Maps
                  </label>
                  <input
                    type="url"
                    value={siteForm.googleMapsUrl}
                    onChange={(e) => setSiteForm({ ...siteForm, googleMapsUrl: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ลิงก์ LINE OA (ถ้าใส่จะแสดงปุ่มสีเขียว &ldquo;แอดไลน์คลินิก&rdquo; บนหน้าเว็บอัตโนมัติ)
                  </label>
                  <input
                    type="url"
                    value={siteForm.lineOaUrl}
                    onChange={(e) => setSiteForm({ ...siteForm, lineOaUrl: e.target.value })}
                    placeholder="https://lin.ee/xxxxxxx"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="submit"
                  disabled={savingSite}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-60"
                >
                  <Save size={16} />
                  {savingSite ? "กำลังบันทึก..." : "บันทึกข้อมูลหน้าเว็บ"}
                </button>
              </div>
            </section>
          </form>
        )}

        {/* TAB 4: Shopee Affiliate Products */}
        {activeTab === "affiliate" && (
          <form onSubmit={handleSaveAffiliate}>
            <section className="bg-white p-6 rounded-2xl border border-slate-200/80 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    จัดการสินค้าแนะนำ Shopee Affiliate (แสดง 4 ชิ้นบนหน้าสัตว์หาย &amp; บทความ)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    นำลิงก์ Affiliate ส่วนตัวจากแอป Shopee (Extra Commission / Seller Commission) มาวางแทนช่อง URL ได้เลยครับ
                  </p>
                </div>
                {affiliateSavedToast && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-mint-50 text-mint-700 border border-mint-200">
                    <CheckCircle2 size={14} /> บันทึกเรียบร้อยแล้ว
                  </span>
                )}
              </div>

              <div className="space-y-4">
                {affiliateForm.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{item.emoji || "🐾"}</span>
                        <span className="text-xs font-bold text-slate-500">
                          รายการที่ {idx + 1} • {item.commissionHint}
                        </span>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.active}
                          onChange={(e) => {
                            const next = [...affiliateForm];
                            next[idx] = { ...item, active: e.target.checked };
                            setAffiliateForm(next);
                          }}
                          className="rounded border-slate-300 text-mint-600 focus:ring-mint-500"
                        />
                        แสดงบนหน้าเว็บ
                      </label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          ชื่อสินค้า
                        </label>
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => {
                            const next = [...affiliateForm];
                            next[idx] = { ...item, title: e.target.value };
                            setAffiliateForm(next);
                          }}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          ช่วงราคา
                        </label>
                        <input
                          type="text"
                          value={item.priceText}
                          onChange={(e) => {
                            const next = [...affiliateForm];
                            next[idx] = { ...item, priceText: e.target.value };
                            setAffiliateForm(next);
                          }}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          ป้าย Badge
                        </label>
                        <input
                          type="text"
                          value={item.badge}
                          onChange={(e) => {
                            const next = [...affiliateForm];
                            next[idx] = { ...item, badge: e.target.value };
                            setAffiliateForm(next);
                          }}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          คำอธิบายสั้นๆ
                        </label>
                        <input
                          type="text"
                          value={item.subtitle}
                          onChange={(e) => {
                            const next = [...affiliateForm];
                            next[idx] = { ...item, subtitle: e.target.value };
                            setAffiliateForm(next);
                          }}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-mint-500/30"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-orange-700 mb-1">
                          ลิงก์ Shopee Affiliate (เช่น https://s.shopee.co.th/...)
                        </label>
                        <input
                          type="url"
                          value={item.url}
                          onChange={(e) => {
                            const next = [...affiliateForm];
                            next[idx] = { ...item, url: e.target.value };
                            setAffiliateForm(next);
                          }}
                          placeholder="https://s.shopee.co.th/..."
                          className="w-full px-3 py-2 text-xs border border-orange-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-orange-500/30 font-mono"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setAffiliateForm(DEFAULT_AFFILIATE_PRODUCTS)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  รีเซ็ตเป็นค่าเริ่มต้น
                </button>
                <button
                  type="submit"
                  disabled={savingAffiliate}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-60"
                >
                  <Save size={16} />
                  {savingAffiliate ? "กำลังบันทึก..." : "บันทึกลิงก์ Shopee Affiliate"}
                </button>
              </div>
            </section>
          </form>
        )}
      </div>

      {/* Add/Edit Service Modal */}
      {serviceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">
                {editingService ? "แก้ไขบริการหน้าเว็บ" : "เพิ่มบริการใหม่"}
              </h3>
              <button
                onClick={() => setServiceModalOpen(false)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveService} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="flex items-center gap-4">
                <div
                  onClick={() => srvFileRef.current?.click()}
                  className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 flex flex-col items-center justify-center cursor-pointer overflow-hidden shrink-0"
                >
                  {srvImagePreview ? (
                    <img src={srvImagePreview} alt="preview" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <Camera size={18} className="text-slate-400" />
                      <span className="text-[10px] text-slate-400 mt-0.5">รูปประกอบ</span>
                    </>
                  )}
                </div>
                <input
                  type="file"
                  ref={srvFileRef}
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setSrvImageFile(f);
                      setSrvImagePreview(URL.createObjectURL(f));
                    }
                  }}
                  className="hidden"
                />
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ชื่อบริการ <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={srvTitle}
                    onChange={(e) => setSrvTitle(e.target.value)}
                    placeholder="เช่น ตรวจรักษาโรคทั่วไป (OPD)"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  รายละเอียดบริการ <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={srvDesc}
                  onChange={(e) => setSrvDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ราคา / ช่วงราคา
                  </label>
                  <input
                    type="text"
                    value={srvPrice}
                    onChange={(e) => setSrvPrice(e.target.value)}
                    placeholder="เช่น เริ่มต้น 250 บาท"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ป้ายกำกับ (Badge)
                  </label>
                  <input
                    type="text"
                    value={srvBadge}
                    onChange={(e) => setSrvBadge(e.target.value)}
                    placeholder="เช่น ยอดนิยม, แนะนำ"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ไอคอน</label>
                  <select
                    value={srvIcon}
                    onChange={(e) => setSrvIcon(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 outline-none"
                  >
                    <option value="stethoscope">ตรวจรักษา (Stethoscope)</option>
                    <option value="microscope">แล็บ / X-Ray</option>
                    <option value="syringe">วัคซีน / ปรสิต</option>
                    <option value="scissors">อาบน้ำตัดขน</option>
                    <option value="home">ฝากเลี้ยงแมว</option>
                    <option value="heart">ผู้ป่วยใน (Admit)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ลำดับแสดงผล
                  </label>
                  <input
                    type="number"
                    value={srvOrder}
                    onChange={(e) => setSrvOrder(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={srvActive}
                  onChange={(e) => setSrvActive(e.target.checked)}
                  className="w-4 h-4 rounded text-mint-600"
                />
                แสดงบริการนี้บนหน้าเว็บสาธารณะ
              </label>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setServiceModalOpen(false)}
                  className="flex-1 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 rounded-xl"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingService}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-mint-600 hover:bg-mint-700 rounded-xl disabled:opacity-60"
                >
                  {savingService ? "กำลังบันทึก..." : "บันทึกบริการ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Edit SEO Post Modal */}
      {postModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">
                {editingPost ? "แก้ไขบทความ SEO" : "เขียนบทความ / โพสต์ SEO ใหม่"}
              </h3>
              <button
                onClick={() => setPostModalOpen(false)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSavePost} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    หัวข้อบทความ (SEO Title) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={postTitle}
                    onChange={(e) => {
                      setPostTitle(e.target.value);
                      if (!editingPost) setPostSlug(generateSlug(e.target.value));
                    }}
                    placeholder="เช่น 5 สัญญาณเตือนเมื่อน้องแมวป่วยที่เจ้าของควรรู้"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    URL Slug (/blog/...)
                  </label>
                  <input
                    type="text"
                    value={postSlug}
                    onChange={(e) => setPostSlug(e.target.value)}
                    placeholder="cat-health-signs"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">หมวดหมู่</label>
                    <select
                      value={postCategory}
                      onChange={(e) => setPostCategory(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50 outline-none"
                    >
                      <option value="การดูแลสัตว์เลี้ยง">การดูแลสัตว์เลี้ยง</option>
                      <option value="วัคซีน & ป้องกันโรค">วัคซีน & ป้องกันโรค</option>
                      <option value="โปรโมชั่น">โปรโมชั่น</option>
                      <option value="ข่าวสารคลินิก">ข่าวสารคลินิก</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">สถานะ</label>
                    <select
                      value={postStatus}
                      onChange={(e) => setPostStatus(e.target.value as "published" | "draft")}
                      className="w-full px-2.5 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50 outline-none"
                    >
                      <option value="published">เผยแพร่ทันที</option>
                      <option value="draft">บันทึกแบบร่าง</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  รูปปกบทความ (Cover Image)
                </label>
                <div
                  onClick={() => postFileRef.current?.click()}
                  className="border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-xl p-3 flex items-center gap-3 cursor-pointer bg-slate-50"
                >
                  {postCoverPreview ? (
                    <img
                      src={postCoverPreview}
                      alt="cover"
                      className="w-24 h-16 object-cover rounded-lg border border-slate-200"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                      <Camera size={20} />
                    </div>
                  )}
                  <div className="text-xs text-slate-500">
                    <p className="font-semibold text-slate-700">คลิกเพื่อเลือกรูปปกบทความ</p>
                    <p className="text-[11px] text-slate-400">แนะนำขนาดแนวนอน 1200x630 px (JPG/PNG)</p>
                  </div>
                </div>
                <input
                  type="file"
                  ref={postFileRef}
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setPostCoverFile(f);
                      setPostCoverPreview(URL.createObjectURL(f));
                    }
                  }}
                  className="hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  คำโปรย / SEO Meta Description
                </label>
                <textarea
                  rows={2}
                  value={postExcerpt}
                  onChange={(e) => setPostExcerpt(e.target.value)}
                  placeholder="สรุปสั้นๆ 1-2 ประโยคสำหรับแสดงบน Google และหน้าแรก..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เนื้อหาบทความ <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={7}
                  required
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  placeholder="เขียนเนื้อหาบทความที่นี่..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPostModalOpen(false)}
                  className="flex-1 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 rounded-xl"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingPost}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl disabled:opacity-60"
                >
                  {savingPost ? "กำลังบันทึก..." : "บันทึกบทความ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
