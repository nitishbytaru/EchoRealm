"use client";

import { RefObject, useEffect, useRef, useState } from "react";
import OlderMessagesLoader from "./OlderMessagesLoader";
import { Button } from "@/components/ui/button";

interface OlderMessagesProps {
  scrollRef: RefObject<HTMLDivElement | null>;
  hasMore: boolean;
  load: () => Promise<void>;
  label: string;
  loadingLabel: string;
}

/** Top of a message list: loads older messages when you scroll up to it, or press the button. */
export default function OlderMessages({ scrollRef, hasMore, load, label, loadingLabel }: OlderMessagesProps) {
  const [isLoading, setIsLoading] = useState(false);
  const busy = useRef(false);

  const loadMore = async () => {
    if (busy.current || !hasMore) return;
    busy.current = true;
    setIsLoading(true);
    try {
      await load();
    } catch (error) {
      console.error("Error loading older messages:", error);
    } finally {
      busy.current = false;
      setIsLoading(false);
    }
  };

  const latest = useRef(loadMore);
  useEffect(() => {
    latest.current = loadMore;
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let previous = el.scrollTop;
    const onScroll = () => {
      if (el.scrollTop < previous && el.scrollTop < 40) latest.current();
      previous = el.scrollTop;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [scrollRef]);

  if (!hasMore) return null;
  if (isLoading) return <OlderMessagesLoader label={loadingLabel} />;
  return (
    <div className="flex justify-center pb-3">
      <Button variant="outline" size="sm" className="h-10" onClick={loadMore}>
        {label}
      </Button>
    </div>
  );
}
