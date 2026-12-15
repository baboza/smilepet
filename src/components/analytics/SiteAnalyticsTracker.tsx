"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/auth/contexts/AuthContext";
import { recordPublicPageView, shouldSkipAnalytics } from "@/lib/siteAnalytics";

export function SiteAnalyticsTracker() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const lastTrackedRef = useRef<string>("");

  useEffect(() => {
    if (loading || !pathname) return;
    if (lastTrackedRef.current === pathname) return;
    if (shouldSkipAnalytics(user?.role)) return;
    lastTrackedRef.current = pathname;
    recordPublicPageView(pathname, user?.role);
  }, [pathname, loading, user?.role]);

  return null;
}
