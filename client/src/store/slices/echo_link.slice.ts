import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { sortRooms } from "@/lib/chats";
import { mergeLatest } from "@/lib/messages";

export interface EchoLinkState {
  pagination: Record<string, { hasMoreMessages: boolean; currentPage: number }>;
  selectedChat: any;
  privateMessages: any[];
  myPrivateChatRooms: any[];
}

const initialState: EchoLinkState = {
  pagination: {},
  selectedChat: {},
  privateMessages: [],
  myPrivateChatRooms: [],
};

const echoLinkSlice = createSlice({
  name: "echoLink",
  initialState,
  reducers: {
    setSelectedChat(state, action: PayloadAction<any>) {
      state.selectedChat = action.payload;
    },
    addPrivateMessage(state, action: PayloadAction<any>) {
      // The same message can come from the server's reply and the live event.
      if (!state.privateMessages.some((m) => m._id === action.payload._id)) state.privateMessages.push(action.payload);
    },
    setPrivateMessages(state, action: PayloadAction<any[]>) {
      state.privateMessages = action.payload;
    },
    /** The newest page, fetched again after a lost connection. */
    refreshPrivateMessages(state, action: PayloadAction<{ roomId: string; messages: any[]; hasMoreMessages: boolean }>) {
      const { roomId, messages, hasMoreMessages } = action.payload;
      const merged = mergeLatest(state.privateMessages, messages);
      state.privateMessages = merged ?? messages;
      if (!merged) state.pagination[roomId] = { hasMoreMessages, currentPage: 1 };
    },
    setMyPrivateChatRooms(state, action: PayloadAction<any[]>) {
      state.myPrivateChatRooms = action.payload;
    },
    addToMyPrivateChatRooms(state, action: PayloadAction<any>) {
      const existing = state.myPrivateChatRooms.find((room) => room._id === action.payload._id);
      if (existing) Object.assign(existing, action.payload);
      else state.myPrivateChatRooms.push(action.payload);
      state.myPrivateChatRooms = sortRooms(state.myPrivateChatRooms);
    },
    /** The chat stays listed, without its last message. By the ID of the other person. */
    clearRoomPreview(state, action: PayloadAction<string>) {
      const room = state.myPrivateChatRooms.find((r) => r._id === action.payload);
      if (room) room.latestMessage = null;
    },
    /** By the ID of the other person or the group. */
    removeFromMyPrivateChatRooms(state, action: PayloadAction<string>) {
      state.myPrivateChatRooms = state.myPrivateChatRooms.filter((room) => room._id !== action.payload);
    },
    setLatestMessageAsRead(state, action: PayloadAction<any>) {
      const chatId = action.payload?._id;

      state.myPrivateChatRooms = state.myPrivateChatRooms.map((chatRoom) => {
        if (chatRoom._id === chatId) {
          const updatedChatRoom = { ...chatRoom };
          if (updatedChatRoom.latestMessage?.receiver) {
            updatedChatRoom.latestMessage.receiver.messageStatus = "read";
          }
          return updatedChatRoom;
        }
        return chatRoom;
      });
    },
    addOlderPrivateMessages(state, action: PayloadAction<any[]>) {
      const loaded = new Set(state.privateMessages.map((m) => m._id));
      state.privateMessages.unshift(...action.payload.filter((m) => !loaded.has(m._id)));
    },
    setPaginationDetails(state, action: PayloadAction<{ roomId: string; hasMoreMessages: boolean; currentPage: number }>) {
      const { roomId, hasMoreMessages, currentPage } = action.payload;
      state.pagination[roomId] = { hasMoreMessages, currentPage };
    },
  },
});

export const {
  setSelectedChat,
  addPrivateMessage,
  setPrivateMessages,
  refreshPrivateMessages,
  setMyPrivateChatRooms,
  addToMyPrivateChatRooms,
  setLatestMessageAsRead,
  clearRoomPreview,
  removeFromMyPrivateChatRooms,
  addOlderPrivateMessages,
  setPaginationDetails,
} = echoLinkSlice.actions;

export default echoLinkSlice.reducer;
