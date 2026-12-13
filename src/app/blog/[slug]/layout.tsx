import type { Metadata } from "next";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { DEFAULT_CMS_POSTS } from "@/lib/cms";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug);

  try {
    const snap = await getDocs(collection(db, "cms_posts"));
    const remotePosts = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
    const post =
      remotePosts.find((p) => p.slug === decodedSlug || p.slug === slug || p.id === decodedSlug) ||
      DEFAULT_CMS_POSTS.find((p) => p.slug === decodedSlug || p.slug === slug || p.id === decodedSlug);

    if (!post) {
      return {
        title: "บทความดูแลสัตว์เลี้ยง",
        description: "สาระความรู้การดูแลสุนัขและแมว โดยคลินิกสมายล์เพ็ทรักษาสัตว์ มหาสารคาม",
      };
    }

    const description = post.seoDescription || post.excerpt || post.title;
    const ogImage = post.coverImage
      ? post.coverImage.startsWith("http")
        ? post.coverImage
        : `https://smilepet.site${post.coverImage}`
      : undefined;

    return {
      title: post.title,
      description,
      alternates: {
        canonical: `https://smilepet.site/blog/${encodeURIComponent(post.slug || decodedSlug)}`,
      },
      openGraph: {
        type: "article",
        locale: "th_TH",
        title: post.title,
        description,
        ...(ogImage ? { images: [{ url: ogImage }] } : {}),
      },
    };
  } catch {
    return {
      title: "บทความดูแลสัตว์เลี้ยง",
    };
  }
}

export default function BlogSlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
