"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { Loader2, SearchX } from "lucide-react";

import Loading from "@/components/Loading";
import LoadError from "@/components/LoadError";
import socket from "@/sockets/socket";
import { ChatMessage, DaySeparator, groupMessages } from "@/components/chat/ChatMessage";
import OlderMessages from "@/components/chat/OlderMessages";
import MessageBar from "@/components/MessageBar";
import { PeopleEmpty } from "@/components/people/PersonCard";
import { buttonVariants } from "@/components/ui/button";
import GroupChatNav from "./ChatBox/NavBars/GroupChatNav";
import PrivateChatNav from "./ChatBox/NavBars/PrivateChatNav";
import { useChatScroll } from "@/hooks/useChatScroll";
import { statusOf } from "@/lib/api";
import { searchUserByIdApi } from "@/api/user.api";
import {
  getGroupChatDetailsApi,
  getPrivateMessagesApi,
  sendEchoLinkMessageApi,
  sendGroupChatMessageApi,
} from "@/api/echo_link.api";
import {
  addOlderPrivateMessages,
  addPrivateMessage,
  addToMyPrivateChatRooms,
  refreshPrivateMessages,
  setLatestMessageAsRead,
  setPaginationDetails,
  setPrivateMessages,
  setSelectedChat,
} from "@/store/slices/echo_link.slice";
import { createUniquechatRoom, markAsRead } from "@/utils/helpers/micro_funcs";
import { RootState } from "@/store/store";

import AddToGroupDialog from "./GroupChat/AddToGroupDialog";
import RemoveFromGroupDialog from "./GroupChat/RemoveFromGroupDialog";

const PAGE_SIZE = 20;

/** One open chat: `recieverId` is the other person's ID, or a group's. */
export const ChatBox: React.FC<{ recieverId: string }> = ({ recieverId }) => {
  const dispatch = useDispatch();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const userId = useSelector((state: RootState) => state.auth.user?._id);
  const { selectedChat, privateMessages, pagination } = useSelector((state: RootState) => state.echoLink);
  const roomId = createUniquechatRoom(recieverId, userId ?? "");

  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [isPendingOperation, setIsPendingOperation] = useState(false);

  // Group action dialog states
  const [openAddToGroup, setOpenAddToGroup] = useState(false);
  const [openRemoveFromGroup, setOpenRemoveFromGroup] = useState(false);

  const isGroup = Boolean(selectedChat?.groupName);
  const messages = status === "ready" ? privateMessages : [];

  // Open the chat, and refresh it after a lost connection: messages sent meanwhile were missed.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    const load = async (isRefresh = false) => {
      try {
        const { data } = await searchUserByIdApi(recieverId);
        const person = data?.searchedUser;
        if (person && person._id === userId) {
          if (!cancelled) setStatus("missing");
          return;
        }
        if (person) {
          const { data: page } = await getPrivateMessagesApi(roomId, 1, PAGE_SIZE);
          if (cancelled) return;
          dispatch(setSelectedChat(person));
          const latest = { roomId, messages: page?.messages || [], hasMoreMessages: Boolean(page?.hasMoreMessages) };
          if (isRefresh) dispatch(refreshPrivateMessages(latest)); // keeps your place in older messages
          else {
            dispatch(setPrivateMessages(latest.messages));
            dispatch(setPaginationDetails({ roomId, hasMoreMessages: latest.hasMoreMessages, currentPage: 1 }));
          }
          markAsRead(dispatch, setLatestMessageAsRead, { ...person, uniqueChatId: roomId });
        } else {
          const response = await getGroupChatDetailsApi(recieverId);
          if (cancelled) return;
          const { messages: groupMessagesList, ...group } = response.data.groupDetails;
          dispatch(setSelectedChat(group));
          dispatch(setPrivateMessages(groupMessagesList || []));
        }
        setStatus("ready");
      } catch (error) {
        if (cancelled || isRefresh) return;
        setStatus([400, 403, 404].includes(statusOf(error) ?? 0) ? "missing" : "error");
      }
    };
    const refresh = () => load(true);

    load();
    socket.io.on("reconnect", refresh);
    return () => {
      cancelled = true;
      socket.io.off("reconnect", refresh);
    };
  }, [dispatch, recieverId, roomId, userId, reloadKey]);

  useEffect(() => {
    const onPrivateMessage = (chat: any) => {
      if (chat?.uniqueChatId !== roomId) return; // another chat's; the list shows it
      dispatch(addPrivateMessage(chat.latestMessage));
      if (chat.latestMessage?.sender === recieverId) markAsRead(dispatch, setLatestMessageAsRead, chat);
    };
    const onGroupMessage = (message: any) => {
      if (message?.receiver?.receiverId === recieverId) dispatch(addPrivateMessage(message));
    };

    socket.on("send_latest_echoLink_message", onPrivateMessage);
    socket.on("new_groupChat_Message", onGroupMessage);
    return () => {
      socket.off("send_latest_echoLink_message", onPrivateMessage);
      socket.off("new_groupChat_Message", onGroupMessage);
    };
  }, [dispatch, recieverId, roomId]);

  const sendMessage = async (data: FormData) => {
    data.append("receiver", recieverId);
    // Shown from the reply too, so it appears even if the live connection is down.
    if (isGroup) {
      const response = await sendGroupChatMessageApi(data);
      dispatch(addPrivateMessage(response.data.latestMessage));
    } else {
      const response = await sendEchoLinkMessageApi(data);
      dispatch(addPrivateMessage(response.data.receiverData.latestMessage));
      dispatch(addToMyPrivateChatRooms(response.data.receiverData));
    }
  };

  const loadOlder = useCallback(async () => {
    const nextPage = (pagination[roomId]?.currentPage || 1) + 1;
    const { data } = await getPrivateMessagesApi(roomId, nextPage, PAGE_SIZE);
    dispatch(addOlderPrivateMessages(data?.messages || []));
    dispatch(setPaginationDetails({ roomId, hasMoreMessages: Boolean(data?.hasMoreMessages), currentPage: nextPage }));
  }, [dispatch, pagination, roomId]);

  const groupMemberNames: Record<string, string> = Object.fromEntries(
    (selectedChat?.groupChatRoomMembers || []).map((member: any) => [member._id, member.username])
  );

  if (status === "loading") return <Loading label="Opening chat" />;
  if (status === "error") {
    return (
      <LoadError
        what="this chat"
        className="h-full border-0"
        onRetry={() => {
          setStatus("loading");
          setReloadKey((k) => k + 1);
        }}
      />
    );
  }
  if (status === "missing") {
    return (
      <PeopleEmpty
        icon={<SearchX className="size-7" />}
        fill="bg-muted"
        title="This chat isn't available"
        text="The person or group may be gone, or you're not part of it."
        action={<Link href="/links" className={buttonVariants({})}>Back to chats</Link>}
      />
    );
  }
  if (isPendingOperation) {
    return (
      <div className="h-full flex flex-col justify-center items-center gap-3 p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground font-bold">Performing operation...</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col relative">
      {/* Navbar */}
      {isGroup ? (
        <>
          <GroupChatNav
            setIsPendingOperation={setIsPendingOperation}
            setOpenAddToGroup={setOpenAddToGroup}
            setOpenRemoveFromGroup={setOpenRemoveFromGroup}
          />
          {openAddToGroup && <AddToGroupDialog open onOpenChange={setOpenAddToGroup} />}
          {openRemoveFromGroup && <RemoveFromGroupDialog open onOpenChange={setOpenRemoveFromGroup} />}
        </>
      ) : (
        <PrivateChatNav setIsPendingOperation={setIsPendingOperation} />
      )}

      {/* Chat area */}
      <div className="relative min-h-0 flex-1">
        <div aria-hidden="true" className="nb-dotgrid pointer-events-none absolute inset-0 opacity-50" />
        <MessageList
          scrollRef={scrollRef}
          messages={messages}
          userId={userId}
          older={
            <OlderMessages
              scrollRef={scrollRef}
              hasMore={!isGroup && Boolean(pagination[roomId]?.hasMoreMessages)}
              load={loadOlder}
              label="Load earlier messages"
              loadingLabel="Loading earlier messages…"
            />
          }
          senderName={(id) => (isGroup ? groupMemberNames[id] ?? "Former member" : undefined)}
        />
      </div>

      {/* Message input bar */}
      <div className="shrink-0 border-t-2 border-[var(--nb-line)] bg-muted/60 px-4 pt-3 pb-4">
        <MessageBar onSend={sendMessage} />
      </div>
    </div>
  );
};

/** Mounted only once messages are ready, so it opens at the newest one. */
function MessageList({
  scrollRef,
  messages,
  userId,
  older,
  senderName,
}: {
  scrollRef: React.RefObject<HTMLDivElement | null>;
  messages: any[];
  userId?: string;
  older: React.ReactNode;
  senderName: (senderId: string) => string | undefined;
}) {
  useChatScroll(scrollRef, messages, userId);
  return (
    <div role="log" aria-label="Messages" aria-live="polite" tabIndex={0} className="relative h-full overflow-y-auto px-4 pt-4 pb-1 hide-scrollBar" ref={scrollRef}>
      {older}
      {messages.length === 0 && (
        <p className="py-10 text-center text-sm font-bold text-muted-foreground">No messages yet. Say hi!</p>
      )}
      {groupMessages(messages, (m: any) => m?.sender, (m: any) => m?.createdAt).map(({ message, dayLabel, isFirst, isLast }, index) => (
        <React.Fragment key={message?._id || index}>
          {dayLabel && <DaySeparator label={dayLabel} />}
          <ChatMessage
            text={message?.message}
            imageUrl={message?.attachments?.[0]?.url}
            time={message?.createdAt}
            isMe={message?.sender === userId}
            senderName={senderName(message?.sender)}
            isFirst={isFirst}
            isLast={isLast}
          />
        </React.Fragment>
      ))}
    </div>
  );
}

export default ChatBox;
