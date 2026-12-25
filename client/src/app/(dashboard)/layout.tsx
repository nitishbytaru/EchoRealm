"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store/store";
import { getProfileApi } from "@/api/auth.api";
import { setIsLoggedIn, setUser } from "@/store/slices/auth.slice";
import NavBar from "@/components/NavBar";
import Loading from "@/components/Loading";
import LoadError from "@/components/LoadError";
import { toast } from "@/hooks/use-toast";
import { useEndSession } from "@/hooks/useEndSession";
import { SESSION_ENDED, statusOf } from "@/lib/api";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  // Re-mount (and fade) when moving between sections, not between pages inside one, so section layouts keep their state.
  const section = pathname.split("/")[1] ?? "";
  const dispatch = useDispatch();
  const { isLoggedIn, user } = useSelector((state: RootState) => state.auth);
  const [loading, setLoading] = useState(!isLoggedIn);
  const [offline, setOffline] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const endSession = useEndSession();

  // The login lasts a day; when it runs out mid-visit, say so instead of failing every action.
  useEffect(() => {
    const onEnded = () => {
      if (localStorage.getItem("allowFetch") !== "true") return;
      endSession();
      toast.error("Your session has ended. Please log in again.");
    };
    window.addEventListener(SESSION_ENDED, onEnded);
    return () => window.removeEventListener(SESSION_ENDED, onEnded);
  }, [endSession]);

  useEffect(() => {
    const checkAuth = async () => {
      // If already logged in, no need to check
      if (isLoggedIn && user) {
        setLoading(false);
        return;
      }

      // Check if we are allowed to fetch (e.g. have logged in before)
      const allowFetch = localStorage.getItem("allowFetch") === "true";
      if (!allowFetch) {
        router.push("/login");
        return;
      }

      try {
        const response = await getProfileApi();
        if (response?.data?.user) {
          dispatch(setUser(response.data.user));
          dispatch(setIsLoggedIn(true));
          setLoading(false);
        } else {
          router.push("/login");
        }
      } catch (error) {
        // No connection isn't the same as logged out: stay here and offer a retry.
        if (statusOf(error) === 401) router.push("/login");
        else setOffline(true);
      }
    };

    checkAuth();
  }, [isLoggedIn, user, dispatch, router, retryKey]);

  if (offline) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-4">
        <LoadError
          what="EchoRealm"
          onRetry={() => {
            setOffline(false);
            setRetryKey((k) => k + 1);
          }}
        />
      </div>
    );
  }

  if (loading || !user) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background">
        <Loading />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex flex-col bg-background text-foreground relative">
      <div aria-hidden="true" className="nb-dotgrid pointer-events-none fixed inset-0 z-0 opacity-70" />
      <div className="relative z-10 flex flex-col min-h-screen w-full">
        <NavBar />
        <main className="overflow-x-clip flex-1 flex flex-col w-full max-w-7xl mx-auto px-4 pt-4 pb-24 sm:px-6 sm:pt-6 md:pb-6 lg:px-8 lg:py-8 z-10">
          <div key={section} className="flex-1 flex flex-col w-full animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
