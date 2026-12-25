import axios from "axios";

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3000";

/** Fired on window when the server says the session is over. */
export const SESSION_ENDED = "echorealm:session-ended";

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  // Long enough for the hosted backend to wake up, but never loads forever.
  timeout: 90_000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.response.use(undefined, (error) => {
  if (error?.response?.status === 401) window.dispatchEvent(new Event(SESSION_ENDED));
  return Promise.reject(error);
});

/** The server's own explanation of a failure, or the fallback if there isn't one. */
export const errorMessage = (error: unknown, fallback: string): string => {
  const response = axios.isAxiosError(error) ? error.response : undefined;
  const message = response && response.status < 500 ? response.data?.message : undefined;
  return typeof message === "string" ? message : fallback;
};

export const statusOf = (error: unknown) => (axios.isAxiosError(error) ? error.response?.status : undefined);
