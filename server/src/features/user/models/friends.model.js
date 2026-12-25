import mongoose, { Schema, model } from "mongoose";

const userFriend = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    blockedUsers: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    friends: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    pendingFriendRequests: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
  }
);

userFriend.index({ userId: 1 });

export const UserFriend =
  mongoose.models.UserFriend || model("UserFriend", userFriend);

/** True if either person has blocked the other. */
export const isBlockedBetween = async (a, b) =>
  Boolean(await UserFriend.exists({ $or: [{ userId: a, blockedUsers: b }, { userId: b, blockedUsers: a }] }));
