/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // When this image was built. The update check compares it with the newest
  // commit on this fork's branch (there are no fork releases to compare).
  env: { JOBSYNC_BUILT_AT: new Date().toISOString() },
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
