"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/hooks/use-toast";
import { useEndSession } from "@/hooks/useEndSession";
import { logoutApi } from "@/api/auth.api";

/** Log out, clear this device's session and return to the sign-in page. */
export function useLogout() {
  const router = useRouter();
  const endSession = useEndSession();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const logout = async () => {
    try {
      setIsLoggingOut(true);
      const response = await logoutApi();
      toast.success(response?.data?.message || "Logged out successfully");
      endSession();
      router.push("/login");
    } catch (error) {
      console.error("Error during logout:", error);
      toast.error("Failed to log out. Please try again.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  return { logout, isLoggingOut };
}
