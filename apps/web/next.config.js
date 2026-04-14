/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true, // Pour le dev local sans CDN
  },
  async rewrites() {
    return [
      { source: '/api/auth/:path*',          destination: 'http://localhost:3001/auth/:path*' },
      { source: '/api/users/:path*',         destination: 'http://localhost:3001/users/:path*' },
      { source: '/api/schools/:path*',       destination: 'http://localhost:3002/schools/:path*' },
      { source: '/api/classes/:path*',       destination: 'http://localhost:3002/classes/:path*' },
      { source: '/api/subjects/:path*',      destination: 'http://localhost:3002/subjects/:path*' },
      { source: '/api/enrollments/:path*',   destination: 'http://localhost:3002/enrollments/:path*' },
      { source: '/api/exams/:path*',         destination: 'http://localhost:3003/exams/:path*' },
      { source: '/api/sessions/:path*',      destination: 'http://localhost:3003/sessions/:path*' },
      { source: '/api/proctoring/:path*',    destination: 'http://localhost:3003/proctoring/:path*' },
      { source: '/api/grades/:path*',        destination: 'http://localhost:3004/grades/:path*' },
      { source: '/api/bulletins/:path*',     destination: 'http://localhost:3004/bulletins/:path*' },
      { source: '/api/assignments/:path*',   destination: 'http://localhost:3005/assignments/:path*' },
      { source: '/api/submissions/:path*',   destination: 'http://localhost:3005/submissions/:path*' },
      { source: '/api/channels/:path*',      destination: 'http://localhost:3006/channels/:path*' },
      { source: '/api/messages/:path*',      destination: 'http://localhost:3006/messages/:path*' },
      { source: '/api/notifications/:path*', destination: 'http://localhost:3006/notifications/:path*' },
      { source: '/api/subscriptions/:path*', destination: 'http://localhost:3007/subscriptions/:path*' },
    ]
  }
}

module.exports = nextConfig
