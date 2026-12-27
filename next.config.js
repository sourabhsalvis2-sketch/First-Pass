/** @type {import('next').NextConfig} */
module.exports = {
  // Always fetch a page again when someone goes back to it, so a score is never half a minute old.
  experimental: { staleTimes: { dynamic: 0 } },
};
