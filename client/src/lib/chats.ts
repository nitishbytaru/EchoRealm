import { getMyPrivateFriendsApi } from "@/api/echo_link.api";

/** When a chat was last active, for sorting. Groups have no latest message, so use their own date. */
const lastActive = (room: any) => new Date(room?.latestMessage?.updatedAt || room?.updatedAt || 0).getTime();

export const sortRooms = (rooms: any[]) => [...rooms].sort((a, b) => lastActive(b) - lastActive(a));

/** The latest message came from the other person and hasn't been opened. */
export const isUnreadRoom = (room: any, userId?: string) =>
  room?.latestMessage?.receiver?.messageStatus === "sent" && room.latestMessage.sender !== userId;

export const fetchRooms = async (): Promise<any[]> => {
  const response = await getMyPrivateFriendsApi();
  return sortRooms(response?.data?.myPrivateFriendsWithMessages || []);
};
