import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MalliHub | FantasyXII',
    short_name: 'MalliHub',
    description: 'FantasyXII league hub for standings, matchups, and stats.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#EDE8E0',
    theme_color: '#2E7D32',
    lang: 'en',
  }
}
