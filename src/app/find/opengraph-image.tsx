import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "linear-gradient(135deg, #047857 0%, #059669 50%, #10b981 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "20px",
              background: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#059669",
              fontSize: "34px",
              fontWeight: 800,
            }}
          >
            S
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "-0.02em" }}>
              SmilePet Find
            </span>
            <span style={{ fontSize: "18px", color: "#d1fae5" }}>smilepet.site/find</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "960px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "10px 22px",
              borderRadius: "9999px",
              background: "rgba(255,255,255,0.16)",
              fontSize: "22px",
              fontWeight: 700,
              width: "fit-content",
            }}
          >
            FREE • 77 PROVINCES THAILAND
          </div>
          <div style={{ fontSize: "64px", fontWeight: 900, lineHeight: 1.1, letterSpacing: "-0.03em" }}>
            Lost &amp; Found Pets Map
          </div>
          <div style={{ fontSize: "28px", color: "#ecfdf5", lineHeight: 1.4 }}>
            Pin GPS Location • Instant Shareable Poster • Smart Match Alerts
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(255,255,255,0.25)",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#d1fae5",
          }}
        >
          <span>Powered by SmilePet Veterinary Clinic</span>
          <span>100% Free Community Platform</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
