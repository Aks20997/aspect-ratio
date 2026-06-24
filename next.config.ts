import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The orchestrator reads "jpg prompt.txt" / "psd prompt.txt" from the project
  // root at runtime. A dynamic fs.readFile isn't statically traceable, so Vercel
  // would otherwise omit these files from the /api/generate serverless bundle.
  // Include them explicitly so the deployed function can read them.
  outputFileTracingIncludes: {
    "/api/generate": ["./jpg prompt.txt", "./psd prompt.txt"],
  },
};

export default nextConfig;
