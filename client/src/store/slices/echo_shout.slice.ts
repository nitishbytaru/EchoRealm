import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { mergeLatest } from "@/lib/messages";

export interface EchoShoutState {
  pagination: {
    hasMoreMessages?: boolean;
    currentPage?: number;
  };
  messages: any[];
}

const initialState: EchoShoutState = {
  pagination: {},
  messages: [],
};

const echoShoutSlice = createSlice({
  name: "echoShout",
  initialState,
  reducers: {
    addEchoShoutMessage(state, action: PayloadAction<any>) {
      if (!state.messages.some((m) => m._id === action.payload._id)) state.messages.push(action.payload);
    },
    setEchoShoutMessages(state, action: PayloadAction<any[]>) {
      state.messages = action.payload;
    },
    /** The newest page, fetched again after a lost connection. */
    refreshEchoShoutMessages(state, action: PayloadAction<{ messages: any[]; hasMoreMessages: boolean }>) {
      const { messages, hasMoreMessages } = action.payload;
      const merged = mergeLatest(state.messages, messages);
      state.messages = merged ?? messages;
      if (!merged) state.pagination = { hasMoreMessages, currentPage: 1 };
    },
    addOlderShouts(state, action: PayloadAction<any[]>) {
      const loaded = new Set(state.messages.map((m) => m._id));
      state.messages.unshift(...action.payload.filter((m) => !loaded.has(m._id)));
    },
    setPaginationDetails(state, action: PayloadAction<{ hasMoreMessages: boolean; currentPage: number }>) {
      const { hasMoreMessages, currentPage } = action.payload;
      state.pagination = { hasMoreMessages, currentPage };
    },
  },
});

export const {
  addEchoShoutMessage,
  setEchoShoutMessages,
  refreshEchoShoutMessages,
  addOlderShouts,
  setPaginationDetails,
} = echoShoutSlice.actions;

export default echoShoutSlice.reducer;
