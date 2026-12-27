// Web app manifest: lets Android and iPhone users add the site to their home screen like an app.
export default function manifest() {
  return {
    name: 'First Pass Football Pooling Group',
    short_name: 'First Pass',
    description: 'Live scores, matches, the table and top scorers.',
    start_url: '/',
    display: 'standalone',
    background_color: '#D0281C',
    theme_color: '#D0281C',
    icons: [
      { src: '/icon.jpg', sizes: '640x640', type: 'image/jpeg', purpose: 'any' },
    ],
  };
}
