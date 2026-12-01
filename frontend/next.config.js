const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  typescript: {
    tsconfigPath: './tsconfig.json',
  },
  images: {
    domains: [
      'cdn.sofifa.net',
      'cdn.sofifa.com',
      'cdn.osm-fut.com',
      'cdn2.osm-fut.com',
      'images.unsplash.com',
      'lh3.googleusercontent.com',
      'platform-lookaside.fbsbx.com'
    ],
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.sofifa.net', pathname: '/**' },
      { protocol: 'https', hostname: 'cdn.sofifa.com', pathname: '/**' },
      { protocol: 'https', hostname: 'cdn.osm-fut.com', pathname: '/**' },
      { protocol: 'https', hostname: 'cdn2.osm-fut.com', pathname: '/**' },
      { protocol: 'https', hostname: 'images.unsplash.com', pathname: '/**' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com', pathname: '/**' },
      { protocol: 'https', hostname: 'platform-lookaside.fbsbx.com', pathname: '/**' },
    ],
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60
  },
  env: {
    NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL || 'https://osm-fut-backend.onrender.com',
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'https://osm-fut-backend.onrender.com',
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': path.resolve(__dirname, 'src'),
    };
    return config;
  },
}

module.exports = nextConfig
