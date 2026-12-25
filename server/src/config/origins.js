/** Websites allowed to call this server with a login cookie, for both REST and sockets. */
export const allowedOrigins = [
  process.env.FRONTEND_URL,
  "https://echorealm-nitishbytarus-projects.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5000",
  "http://127.0.0.1:5000",
].filter(Boolean);
