"use client";

import React, { RefObject } from "react";
import { useSelector } from "react-redux";
import { ChatMessage, DaySeparator, groupMessages } from "@/components/chat/ChatMessage";
import { useChatScroll } from "@/hooks/useChatScroll";
import { RootState } from "@/store/store";

interface ChatHistoryBoxProps {
  shoutScrollRef: RefObject<HTMLDivElement | null>;
  messages: any[];
  /** Loader for older posts, shown at the top. */
  older: React.ReactNode;
}

export const ChatHistoryBox: React.FC<ChatHistoryBoxProps> = ({ shoutScrollRef, messages, older }) => {
  const { user } = useSelector((state: RootState) => state.auth);
  useChatScroll(shoutScrollRef, messages, user?.username);

  return (
    <div className="relative flex min-h-0 flex-grow flex-col overflow-hidden">
      <div aria-hidden="true" className="nb-dotgrid pointer-events-none absolute inset-0 opacity-50" />
      <div
        role="log"
        aria-label="EchoShout posts"
        aria-live="polite"
        tabIndex={0}
        className="relative min-h-0 flex-grow overflow-y-auto px-4 pt-4 pb-1 hide-scrollBar"
        ref={shoutScrollRef}
      >
        {older}
        {messages.length === 0 && (
          <p className="py-10 text-center text-sm font-bold text-muted-foreground">It&apos;s quiet. Be the first to shout!</p>
        )}
        {groupMessages(messages, (m: any) => m.sender, (m: any) => m.createdAt).map(({ message: msg, dayLabel, isFirst, isLast }, index) => (
          <React.Fragment key={msg._id || index}>
            {dayLabel && <DaySeparator label={dayLabel} />}
            <ChatMessage
              text={msg.message}
              prefix={msg.mentions?.length ? msg.mentions.map((mention: any) => `@${mention?.username}`).join(" ") : undefined}
              imageUrl={msg.attachments?.[0]?.url}
              time={msg.createdAt}
              isMe={msg.sender === user?.username}
              senderName={msg.sender}
              isFirst={isFirst}
              isLast={isLast}
            />
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

export default ChatHistoryBox;
