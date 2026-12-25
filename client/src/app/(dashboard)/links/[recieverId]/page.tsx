"use client";

import { use } from "react";
import ChatRooms from "../components/ChatRooms";
import ChatBox from "../components/ChatBox";

export default function LinkDetailPage({ params }: { params: Promise<{ recieverId: string }> }) {
  const { recieverId } = use(params);

  return (
    <div className="h-app w-full flex">
      {/* Grid Layout */}
      <div className="nb-stagger grid h-full w-full grid-cols-1 gap-5 md:grid-cols-[19rem_minmax(0,1fr)] lg:grid-cols-[22rem_minmax(0,1fr)]">
        {/* Left Side: Chat Rooms List */}
        <div className="hidden md:block bg-card border-2 border-[var(--nb-border-color)] shadow-[var(--nb-shadow)] rounded-2xl p-4 overflow-hidden">
          <ChatRooms />
        </div>

        {/* Right Side: Chat Box. Keyed so one chat's messages and draft never carry over to another. */}
        <div className="min-h-0 bg-card border-2 border-[var(--nb-border-color)] shadow-[var(--nb-shadow)] rounded-2xl overflow-hidden flex flex-col">
          <ChatBox key={recieverId} recieverId={recieverId} />
        </div>
      </div>
    </div>
  );
}
