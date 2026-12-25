import { api } from "@/lib/api";

// Profiles are read with GraphQL, so each screen gets just the parts it shows in one request.
const ask = async (query: string, id: string) => {
  const { data } = await api.post("/api/graphql", { query, variables: { id } });
  return data.data.profile; // null when nobody has this ID
};

export const fetchProfileApi = (id: string) =>
  ask(
    `query ($id: ID!) {
      profile(id: $id) {
        _id username avatar { url } friendCount likeCount relationship
        selectedUserProfileMumbles: pinnedMumbles { _id message pinned likes createdAt sender { senderId username } }
        mostLoved { message likeCount createdAt sender { senderId username } }
      }
    }`,
    id
  );

export const fetchProfileStatsApi = (id: string) =>
  ask(`query ($id: ID!) { profile(id: $id) { friendCount likeCount } }`, id);
