// Web app manifest: lets Android and iPhone users add the site to their home screen like an app.
export default function manifest() {
  return {
    name: 'First Pass Football Pooling Group',
    short_name: 'First Pass',
    description: 'Fixtures, standings, scores, top scorers and rules.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0b3a22',
    theme_color: '#0b3a22',
    icons: [
      { src: '/icon.jpg', sizes: '512x512', type: 'image/jpeg', purpose: 'any' },
    ],
  };
}
