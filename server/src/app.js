import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { allowedOrigins } from "./config/origins.js";
import { errorHandler } from "./utils/validate.js";

const app = express();

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);


// The login cookie is sent from any website, so refuse changes that start on one that isn't ours (CSRF).
// CORS alone only hides the reply. Tools that aren't browsers send no Origin.
app.use((req, res, next) => {
  const { origin } = req.headers;
  if (origin && !["GET", "HEAD", "OPTIONS"].includes(req.method) && !allowedOrigins.includes(origin)) {
    return res.status(403).json({ message: "Requests from this website aren't allowed." });
  }
  next();
});

//middlewares
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(cookieParser());

//importing routes
import authRoute from "./features/auth/routes/auth.routes.js";
import userRoute from "./features/user/routes/user.routes.js";
import echoShoutRoute from "./features/echoShout/routes/echo_shout.routes.js";
import echoMumbleRoute from "./features/echoMumble/routes/echo_mumble.routes.js";
import echoLinkRoute from "./features/echoLink/routes/echo_link.routes.js";
import friendsRoute from "./features/user/routes/friends.routes.js";
import graphqlRoute from "./features/graphql/graphql.routes.js";

//routes
app.use("/api/auth", authRoute);
app.use("/api/user", userRoute);
app.use("/api/echoShout", echoShoutRoute);
app.use("/api/echoMumble", echoMumbleRoute);
app.use("/api/echoLink", echoLinkRoute);
app.use("/api/friends", friendsRoute);
app.use("/api/graphql", graphqlRoute);

app.use((req, res) => res.status(404).json({ message: "Not found" }));
app.use(errorHandler);

export { app };
