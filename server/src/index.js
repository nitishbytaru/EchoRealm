import "dotenv/config";
import { app } from "./app.js";
import connectDB from "./config/db/index.js";
import { createServer } from "http";
import { Server } from "socket.io";
import cookie from "cookie";
import { allowedOrigins } from "./config/origins.js";
import { shareLiveEvents } from "./config/redis.js";
import { userIdFromToken } from "./middleware/auth.middleware.js";

// Create HTTP server
const httpServer = createServer(app);

// Initialize Socket.IO with CORS configuration
export const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

shareLiveEvents(io);

// Every socket belongs to a signed-in user and only hears that user's own room.
// Controllers decide who gets an event, so clients can't join anything themselves.
io.use(async (socket, next) => {
  try {
    const cookies = cookie.parse(socket.handshake.headers.cookie || "");
    const userId = await userIdFromToken(cookies["echo-token"]);
    if (!userId) return next(new Error("Not signed in"));
    socket.join(userId);
    next();
  } catch (error) {
    next(error);
  }
});

// Database connections
connectDB()
  .then(() => {
    // Listen on httpServer instead of app
    httpServer.listen(process.env.PORT || 8000, () => {
      console.log(`Server is running on port ${process.env.PORT || 8000}`);
    });
  })
  .catch((err) => {
    console.log("MONGO db connection failed !!! ", err);
  });
