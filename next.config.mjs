/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Avoid webpack vendor-chunk issues with the Supabase client on the server
    serverComponentsExternalPackages: ['@supabase/supabase-js'],
  },
};

export default nextConfig;
