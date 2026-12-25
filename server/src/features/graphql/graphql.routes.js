import { Router } from "express";
import mongoose from "mongoose";
import { buildSchema, execute, parse, validate } from "graphql";
import { isAuthenticated } from "../../middleware/auth.middleware.js";
import { asyncHandler } from "../../utils/async_handler.js";
import { HttpError } from "../../utils/validate.js";
import {
  countFriends,
  countLikes,
  findMostLoved,
  findPerson,
  findPinnedMumbles,
  relationshipWith,
} from "../user/profile.js";

/**
 * Read-only GraphQL for profiles: each screen asks for the parts it shows, in one request.
 * Everything else, including all changes, uses REST.
 */
const schema = buildSchema(`
  type Query {
    "Null when nobody has this ID."
    profile(id: ID!): Profile
  }

  type Profile {
    _id: ID!
    username: String!
    avatar: Avatar
    friendCount: Int!
    likeCount: Int!
    relationship: Relationship!
    pinnedMumbles: [Mumble!]!
    mostLoved: MostLoved
  }

  type Avatar { url: String }
  type Sender { senderId: ID, username: String }
  enum Relationship { NONE FRIEND REQUESTED }

  type Mumble {
    _id: ID!
    message: String!
    sender: Sender
    pinned: Boolean!
    likes: [ID!]!
    createdAt: String
  }

  type MostLoved {
    _id: ID!
    message: String!
    sender: Sender
    likeCount: Int!
    createdAt: String
  }
`);

const sender = (s) => s && { senderId: s.senderId && String(s.senderId), username: s.username };
const mumble = (m) => m && { ...m, _id: String(m._id), sender: sender(m.sender), likes: m.likes?.map(String), createdAt: m.createdAt?.toISOString() };

// Functions run only when the query asks for that field.
const rootValue = {
  profile: async ({ id }, { me }) => {
    const person = mongoose.isValidObjectId(id) && (await findPerson(id));
    if (!person) return null;
    return {
      ...person,
      _id: String(person._id),
      friendCount: () => countFriends(person._id),
      likeCount: () => countLikes(person._id),
      relationship: () => relationshipWith(person._id, me),
      pinnedMumbles: async () => (await findPinnedMumbles(person._id)).map(mumble),
      mostLoved: async () => mumble(await findMostLoved(person._id)),
    };
  },
};

// Big enough for a full profile, too small to ask for dozens of them at once.
const MAX_TOKENS = 150;

const router = Router();

router.post("/", isAuthenticated, asyncHandler(async (req, res) => {
  const { query, variables } = req.body;
  if (typeof query !== "string") throw new HttpError(400, "Send a GraphQL query.");

  let document;
  try {
    document = parse(query, { maxTokens: MAX_TOKENS });
  } catch (error) {
    throw new HttpError(400, error.message);
  }
  const [invalid] = validate(schema, document);
  if (invalid) throw new HttpError(400, invalid.message);

  const { data, errors } = await execute({ schema, document, rootValue, variableValues: variables, contextValue: { me: req.user } });
  // A failed lookup carries the original error; anything else is a mistake in the request.
  const failed = errors?.find((e) => e.originalError);
  if (failed) throw failed.originalError;
  if (errors) throw new HttpError(400, errors[0].message);
  res.json({ data });
}));

export default router;
