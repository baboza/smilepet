"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { recordPublicPageView } from "@/lib/siteAnalytics";

export function SiteAnalyticsTracker() {
  const pathname = usePathname();
  const lastTrackedRef = useRef<string>("");

  useEffect(() => {
    if (!pathname) return;
    if (lastTrackedRef.current === pathname) return;
    lastTrackedRef.current = pathname;
    recordPublicPageView(pathname);
  }, [pathname]);

  return null;
}
