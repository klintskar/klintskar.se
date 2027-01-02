import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The store has moved to a site of its own.
  async redirects() {
    return [{ source: "/cosycrafts", destination: "https://cozycrafts.se", permanent: false }];
  },

  // Even if somebody managed to put code on a page, the browser would not fetch or send anything elsewhere.
  // Next.js needs inline scripts. "unsafe-eval" is only for the development server.
  async headers() {
    const policy = (script = "") => [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}${script}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; ");
    return [
      { source: "/:path*", headers: [{ key: "Content-Security-Policy", value: policy() }] },
      // The games are WebAssembly, which needs a permission of its own. It does not allow eval.
      { source: "/games/:game", headers: [{ key: "Content-Security-Policy", value: policy(" 'wasm-unsafe-eval'") }] },
    ];
  },
};

export default nextConfig;
