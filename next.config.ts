import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
  },
  outputFileTracingIncludes: {
    "/api/ocr/receipt": ["./public/images/sample-receipt.jpg"],
  },
};

export default nextConfig;
