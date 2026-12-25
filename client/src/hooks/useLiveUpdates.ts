import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useDispatch } from "react-redux";
import socket from "@/sockets/socket";
import { toast } from "@/hooks/use-toast";
import { fetchRooms } from "@/lib/chats";
import { getMumblesApi } from "@/api/echo_mumble.api";
import { fetchMyFriendRequestsApi } from "@/api/friends.api";
import { addToMumbles, setMumbles } from "@/store/slices/echo_mumble.slice";
import { addToMyPrivateChatRooms, setMyPrivateChatRooms } from "@/store/slices/echo_link.slice";
import { setMyFriendRequests } from "@/store/slices/user.slice";
import type { User } from "@/store/slices/auth.slice";

/**
 * Keeps chats, Mumbles and friend requests current on every page, so the badges are always right.
 * Loads them once per session and again after a lost connection, since events sent meanwhile are missed.
 */
export function useLiveUpdates(user: User | null) {
  const dispatch = useDispatch();
  const userId = user?._id;
  const username = user?.username;
  const onShout = usePathname().startsWith("/shout");

  useEffect(() => {
    if (!userId) return;

    const loadAll = () => {
      fetchRooms().then((rooms) => dispatch(setMyPrivateChatRooms(rooms))).catch(() => {});
      getMumblesApi().then((res) => dispatch(setMumbles(res?.data?.mumbles || []))).catch(() => {});
      fetchMyFriendRequestsApi().then((res) => dispatch(setMyFriendRequests(res?.data?.myFriendRequests || []))).catch(() => {});
    };
    const onRequests = (requests: any[]) => dispatch(setMyFriendRequests(requests));
    const onMumble = (mumble: any) => dispatch(addToMumbles(mumble));
    const onMessage = (chat: any) => dispatch(addToMyPrivateChatRooms(chat));

    loadAll();
    socket.connect();
    socket.on("friendRequestReceived", onRequests);
    socket.on("New_mumble_sent", onMumble);
    socket.on("send_latest_echoLink_message", onMessage);
    socket.io.on("reconnect", loadAll);

    return () => {
      socket.off("friendRequestReceived", onRequests);
      socket.off("New_mumble_sent", onMumble);
      socket.off("send_latest_echoLink_message", onMessage);
      socket.io.off("reconnect", loadAll);
    };
  }, [dispatch, userId]);

  // A heads-up when someone mentions you, unless you're already looking at EchoShout.
  useEffect(() => {
    if (!userId || onShout) return;
    const onShoutPosted = (shout: any) => {
      if (shout?.sender === username || !shout?.mentions?.some((m: any) => m?._id === userId)) return;
      const who = shout.sender === "anonymous" ? "Someone" : `@${shout.sender}`;
      toast({ title: `${who} mentioned you in EchoShout`, description: shout.message || "Sent an image" });
    };
    socket.on("send_latest_echoShout_message", onShoutPosted);
    return () => {
      socket.off("send_latest_echoShout_message", onShoutPosted);
    };
  }, [userId, username, onShout]);
}
