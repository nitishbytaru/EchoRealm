import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface MumbleState {
  Mumbles: any[];
  selectedUserToMumbles: any;
  pinnedMumblesInMyProfile: any[];
}

const initialState: MumbleState = {
  Mumbles: [],
  selectedUserToMumbles: [],
  pinnedMumblesInMyProfile: [],
};

const MumbleSlice = createSlice({
  name: "echoMumble",
  initialState,
  reducers: {
    setMumbles(state, action: PayloadAction<any[]>) {
      state.Mumbles = action.payload;
    },
    updateMumbles(state, action: PayloadAction<any>) {
      state.Mumbles = state.Mumbles.map((Mumble) =>
        Mumble?._id === action.payload?._id ? action.payload : Mumble
      );
    },
    removeMumble(state, action: PayloadAction<string>) {
      state.Mumbles = state.Mumbles.filter(
        (Mumble) => Mumble._id !== action.payload
      );
    },
    addToMumbles(state, action: PayloadAction<any>) {
      // Newest first, like the inbox.
      if (!state.Mumbles.some((m) => m._id === action.payload._id)) state.Mumbles.unshift(action.payload);
    },
    markMumblesRead(state) {
      state.Mumbles.forEach((mumble) => {
        mumble.mumbleStatus = "read";
      });
    },
    setPinnedMumbles(state, action: PayloadAction<any[]>) {
      state.pinnedMumblesInMyProfile = action.payload;
    },
    removePinnedMumble(state, action: PayloadAction<string>) {
      state.pinnedMumblesInMyProfile = state.pinnedMumblesInMyProfile.filter(
        (Mumble) => Mumble._id !== action.payload
      );
    },
    setSelectedUserToMumble(state, action: PayloadAction<any>) {
      state.selectedUserToMumbles = action.payload;
    },
    updateSelectedUserToMumbles(state, action: PayloadAction<any>) {
      if (state.selectedUserToMumbles) {
        state.selectedUserToMumbles.selectedUserProfileMumbles =
          state.selectedUserToMumbles.selectedUserProfileMumbles?.map((Mumble: any) =>
            Mumble?._id === action.payload?._id ? action.payload : Mumble
          );
      }
    },
  },
});

export const {
  setMumbles,
  removeMumble,
  updateMumbles,
  addToMumbles,
  markMumblesRead,
  removePinnedMumble,
  setPinnedMumbles,
  setSelectedUserToMumble,
  updateSelectedUserToMumbles,
} = MumbleSlice.actions;

export default MumbleSlice.reducer;
