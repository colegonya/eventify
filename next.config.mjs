/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // How long a tab loaded ahead of time stays usable, in seconds. The default
    // is 5 minutes. Longer is safe because FreshOnArrival replaces it on
    // arrival, and any save throws it away.
    staleTimes: { static: 30 * 60 },
  },
  async redirects() {
    return [
      // The Drinks tab used to live at /autofill; keep old bookmarks working.
      // Not permanent so browsers don't cache a 308 against the route.
      { source: "/autofill", destination: "/drinks", permanent: false },
    ];
  },
};

export default nextConfig;
