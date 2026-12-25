import { RefObject, useEffect, useLayoutEffect, useRef } from "react";

const NEAR_BOTTOM = 120;

/**
 * Scrolling for a message list: opens at the newest message, follows new ones unless you've
 * scrolled up to read, and holds your place when older messages are added above.
 */
export function useChatScroll(ref: RefObject<HTMLDivElement | null>, messages: any[], myLastSender?: string) {
  const seen = useRef<{ first?: string; last?: string; height: number }>({ height: 0 });
  const atBottom = useRef(true);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const first = messages[0]?._id;
    const newest = messages[messages.length - 1];
    const last = newest?._id;
    const before = seen.current;

    if (last !== before.last) {
      const isMine = Boolean(myLastSender) && newest?.sender === myLastSender;
      if (!before.last || atBottom.current || isMine) el.scrollTop = el.scrollHeight;
    } else if (first !== before.first) {
      el.scrollTop += el.scrollHeight - before.height;
    }
    seen.current = { first, last, height: el.scrollHeight };
  }, [ref, messages, myLastSender]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM;
    };
    // Images finishing and the keyboard opening both change what fits.
    const stick = () => {
      if (atBottom.current) el.scrollTop = el.scrollHeight;
    };
    const observer = new ResizeObserver(stick);
    observer.observe(el);
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("load", stick, true);
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("load", stick, true);
    };
  }, [ref]);
}
