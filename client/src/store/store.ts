import { combineReducers, configureStore } from "@reduxjs/toolkit";
import authReducer, { resetSession } from "./slices/auth.slice";
import userReducer from "./slices/user.slice";
import echoShoutReducer from "./slices/echo_shout.slice";
import echoMumbleReducer from "./slices/echo_mumble.slice";
import echoLinkReducer from "./slices/echo_link.slice";

const appReducer = combineReducers({
  auth: authReducer,
  user: userReducer,
  echoShout: echoShoutReducer,
  echoMumble: echoMumbleReducer,
  echoLink: echoLinkReducer,
});

export const store = configureStore({
  reducer: (state: ReturnType<typeof appReducer> | undefined, action) =>
    // On logout, nothing of one person's chats may be left for the next one.
    appReducer(resetSession.match(action) && state ? { auth: state.auth } as typeof state : state, action),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
