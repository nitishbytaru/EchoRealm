"use client";

import { useCallback } from "react";
import { useDispatch } from "react-redux";
import socket from "@/sockets/socket";
import { resetSession } from "@/store/slices/auth.slice";

/** Forget the signed-in person on this device: their data, live connection and session flag. */
export function useEndSession() {
  const dispatch = useDispatch();
  return useCallback(() => {
    localStorage.setItem("allowFetch", "false");
    socket.disconnect();
    dispatch(resetSession());
  }, [dispatch]);
}
