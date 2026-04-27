/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Avoid webpack vendor-chunk issues with the Supabase client on the server
    serverComponentsExternalPackages: ['@supabase/supabase-js'],
  },
};

    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          { key: 'Content-Security-Policy', value: csp },
        ],
      },
    ]
  },
}

export default nextConfig
