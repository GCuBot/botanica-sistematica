import path from "node:path";

/** @type {import("next").NextConfig} */
const nextConfig = {
  devIndicators: { position: "top-left" },
  turbopack: {
    root: path.resolve(process.cwd()),
  },
};

export default nextConfig;
