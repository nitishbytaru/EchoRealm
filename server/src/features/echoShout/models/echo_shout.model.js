import mongoose, { Schema, model } from "mongoose";

const echoShout = new Schema(
  {
    sender: {
      type: String,
      default: "anonymous",
      index: true,
    },
    // Who posted it. Left empty for anonymous posts, so they can't be traced.
    senderId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    // Set by the client so a retried send isn't saved twice.
    clientId: String,
    attachments: [
      {
        publicId: {
          type: String,
          default: null,
        },
        url: {
          type: String,
          default: null,
        },
      },
    ],
    message: {
      type: String,
      default: "", // empty when only a picture was sent
    },
    mentions: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
        index: true,
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Compound index for sorting by createdAt
echoShout.index({ createdAt: 1 });

export const EchoShout =
  mongoose.models.EchoShout || model("EchoShout", echoShout);
