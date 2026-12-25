# EchoRealm: Features and How They Work

This document explains EchoRealm end to end: what it does, how each part works, why it is built that way, which bugs were found and fixed, and what is still missing. It's written so that a person, or an AI assistant with no other context, can explain the project in depth.

**Using it with an AI assistant:** give it this file and, if possible, the repository. Ask it to answer only from what is written here or in the code, to name the file behind each claim, and to say so when something isn't covered.

**About the "why":** the reasons given are the ones the code supports. The December 2026 review and fixes were done with an AI coding assistant (Claude Code), so read the changed files before explaining them as your own reasoning.

What it doesn't do yet is listed under [Known gaps](#known-gaps).

## Contents

1. [System overview](#system-overview)
2. [Accounts and sessions](#accounts-and-sessions)
3. [EchoLink: private and group chat](#echolink-private-and-group-chat)
4. [EchoShout: public chatroom](#echoshout-public-chatroom)
5. [EchoMumble: short notes](#echomumble-short-notes)
6. [Friends and blocking](#friends-and-blocking)
7. [Profiles and settings](#profiles-and-settings)
8. [Data clearing and account deletion](#data-clearing-and-account-deletion)
9. [Real-time events](#real-time-events)
10. [Data model](#data-model)
11. [API reference](#api-reference)
12. [Known gaps](#known-gaps)
13. [The project in one minute](#the-project-in-one-minute)
14. [Architecture and data flow](#architecture-and-data-flow)
15. [Design decisions and trade-offs](#design-decisions-and-trade-offs)
16. [Decision records: Docker, GraphQL and Redis](#decision-records-docker-graphql-and-redis)
17. [Security model](#security-model)
18. [Bugs found, fixes and reasoning](#bugs-found-fixes-and-reasoning)
19. [Testing](#testing)
20. [Deployment](#deployment)
21. [Scaling: what breaks first](#scaling-what-breaks-first)
22. [Interview questions and answers](#interview-questions-and-answers)
23. [Where to find things](#where-to-find-things)

---

## System overview

| Part | Role |
|---|---|
| **Client** (`client/`) | Next.js 16 App Router app. Every page is a client component. State lives in Redux slices: `auth`, `user`, `echoLink`, `echoShout`, `echoMumble`. |
| **Server** (`server/`) | Express 4 REST API under `/api/*`, with Socket.IO on the same HTTP server. Profiles are read through GraphQL at `/api/graphql`. Redis is optional. Code is organized by feature. |
| **Database** | MongoDB through Mongoose. |
| **Media** | Multer saves an upload to `server/public/temp`, then it goes to Cloudinary (folder `echorealm`) and the temp file is deleted. |

A typical action works like this:

1. The client sends a REST request with the `echo-token` cookie.
2. The server's `isAuthenticated` middleware verifies the JWT and sets `req.user` to the user's ID.
3. The controller updates MongoDB and responds.
4. If other people need to know, the controller emits a Socket.IO event, and listening clients update their Redux state.

### Routes

| Route | Screen |
|---|---|
| `/` | Landing page |
| `/login` | Sign in and register |
| `/links` | Chat list |
| `/links/[recieverId]` | An open private or group chat |
| `/shout` | EchoShout |
| `/mumbles/read` | Mumble inbox |
| `/mumbles/send`, `/mumbles/send/[mumbleTo]` | Compose a Mumble |
| `/profile/edit` | Edit profile and preferences |
| `/profile/mumbles` | Your pinned Mumbles |
| `/profile/friends/list` | Friends |
| `/profile/friends/requests` | Incoming friend requests |
| `/profile/blocked-users` | Blocked users |
| `/profile/find-users` | User search |
| `/profile/account` | Data clearing and account deletion |
| `/profile/view/[viewProfileUserId]` | Another user's profile |

---

## Accounts and sessions

### Register and log in

- **Register** takes an email, username and password. Usernames and emails are unique and stored in lowercase, with spaces in usernames saved as underscores. Usernames can be 30 characters long and "anonymous" is reserved. Passwords need at least 6 characters and are stored hashed.
- **Log in** takes a username and password. After 10 wrong passwords in 15 minutes, the account takes no more tries until the time is up. People already signed in stay signed in. Spaces in the username are replaced with underscores before the lookup.

### Sessions

- A successful login or registration issues a 24-hour JWT in the `echo-token` cookie, which is HTTP-only, `secure` and `sameSite: none`.
- The client sets `allowFetch=true` in `localStorage`. On load, if that flag is set, it calls `/api/auth/profile` to restore the session.
- The dashboard layout sends anyone without a valid session to `/login`, offers a retry when the server can't be reached, and the sign-in page sends logged-in users to `/links`.
- Logging out clears the cookie, all loaded data and the live connection. The same happens on this device when the session runs out.

---

## EchoLink: private and group chat

### Private chat

- A conversation's ID is the two user IDs, sorted and joined with a hyphen, so both people always resolve to the same document.
- The first message creates the conversation.
- A message has text, one image, or both. The composer allows up to 55 characters, a limit the server enforces too.
- Only the two people in a chat can read or change it. Opening it marks its messages as read.
- New messages reach both people through `send_latest_echoLink_message`. People elsewhere in the app get an unread dot and a higher navigation badge from the same event.
- The chat list is sorted by latest message.
- The chat loads the latest 20 messages; scrolling up or **Load earlier messages** loads more.
- A failed send keeps the text. Retrying sends the same `clientId`, so the server saves the message once.

### Chat menu

| Action | What it does |
|---|---|
| **Clear Chat** | Empties the message list for **both** participants. |
| **Delete ChatRoom** | Deletes the whole conversation for **both** participants. |
| **Block User** | Unfriends and blocks the person. Neither of you can message, Mumble or befriend the other. |

### Group chat

- Creating a group takes a name, a picture and at least one friend. The creator becomes admin.
- Admins see **Add Members** and **Remove Members**. Both send the complete new member list to the server.
- Non-admins see **Leave Group**. Admins have no leave option, and groups can't be deleted.
- The server checks membership and admin rights. New members must be the admin's friends, and the admin always stays.
- Group messages arrive through `new_groupChat_Message`, and opening a group loads its full history.
- Groups have no unread tracking or latest-message preview; the list shows member names instead.

### Finding someone to chat with

The search box in the chat list finds friends by username. If nothing matches, it offers a link to Find Users. A Mumble's **Direct Message** action also opens a chat with its sender.

---

## EchoShout: public chatroom

- One shared room for all users. New posts reach everyone through `send_latest_echoShout_message`.
- A post has text, one image, or both, and optionally @mentions.
- Mentions are added with the **@** button, which opens a user search. Typing `@` in the message box opens it too. Anyone mentioned gets a pop-up if they're on another page.
- With Anonymous Mode on, the post is stored with the sender `anonymous`.
- Posts load 20 at a time, and scrolling to the top loads older ones.
- Reading posts needs a login.

---

## EchoMumble: short notes

### Sending

1. Open the Mumble menu in the navigation and choose **Send**, or use **Send Mumble** on a profile.
2. Search for a user. Only people with Accept Mumbles on appear in the results.
3. Write up to 55 characters and send.

The recipient sees your username unless you have Anonymous Mode on, in which case the sender is stored as `anonymous` with no ID, so it can't be traced in the data. The recipient gets the Mumble live through `New_mumble_sent`.

### Inbox

Mumbles appear newest first, and unread ones have a **New** tag. Leaving or updating the inbox marks them read. Each card's menu offers:

- **Pin / Unpin**, with a server limit of 4 pinned Mumbles.
- **Delete**, confirmed through a toast action.
- **Direct Message** and **Block**, only when the sender isn't anonymous.

### Pins and likes

Pinning belongs to the recipient. Pinned Mumbles show under **My Mumbles** and on your public profile, where other users can like or unlike them.

---

## Friends and blocking

- **Find Users** searches usernames with a 400 ms delay, returns up to 5 people, and leaves out you and anyone you've blocked. 
- Each result shows **Add Friend**, **Request Sent** or **Already Friends**.
- A sent request appears for the recipient immediately through `friendRequestReceived`, and adds to the Profile badge.
- **Requests** offers Accept, Reject and View Profile.
- **My Friends** offers Unfriend and Block. Unfriending removes the connection on both sides.
- **Blocked Users** lists people you've blocked and lets you unblock them. Blocked users are hidden from your search results and Mumble inbox.

---

## Profiles and settings

### Edit profile

You can change your avatar (with a preview before saving), email, username and password. A blank password leaves it unchanged.

| Preference | Effect |
|---|---|
| **Become Anonymous** | Hides your name on Mumbles and EchoShout posts you send from then on. Doesn't apply to EchoLink. Earlier posts don't change. |
| **Accept Mumbles** | Controls whether you appear in Mumble search. When it's off, the server refuses new Mumbles. |

### Viewing another user

A profile shows the avatar, username, total likes, friend count, most-liked Mumble and pinned Mumbles. When the user has any Mumble to feature, it takes the place of the **Send Mumble** button.

### Theme

The app starts in dark mode and saves your choice in `localStorage`.

---

## Data clearing and account deletion

The Account Settings page offers these actions, each with a confirmation dialog:

| Action | Current behavior |
|---|---|
| Delete all chats | Deletes your private conversations for both participants. Group messages stay, despite what the on-screen text says. |
| Delete received Mumbles | Works. |
| Delete sent Mumbles | Removes the ones sent under your name. Anonymous ones can't be traced to you, so they stay. |
| Delete all EchoShout messages | Removes the posts made under your name; anonymous ones stay. |
| Delete account | Removes your account, friend records, private chats, group memberships, Mumbles and named EchoShout posts, and ends every session. |

---

## Real-time events

The server emits these events, and the client only listens. A socket must carry the login cookie, and the server puts it only in that user's own room.

| Event | Sent to | Purpose |
|---|---|---|
| `send_latest_echoLink_message` | Both people's personal rooms | New private message |
| `new_privte_message_received` | Recipient's personal room | Unread update; no longer used by the client |
| `new_groupChat_Message` | Each member's personal room | New group message |
| `send_latest_echoShout_message` | All connected clients | New EchoShout post |
| `New_mumble_sent` | Recipient's personal room | New Mumble |
| `friendRequestReceived` | Recipient's personal room | Updated request list |

---

## Data model

| Collection | Key fields |
|---|---|
| **User** | `username`, `email`, `password`, `avatar`, `isAcceptingMumbles`, `isAnonymous` |
| **UserFriend** | `userId`, `friends[]`, `pendingFriendRequests[]`, `blockedUsers[]` |
| **EchoLink** | `uniqueChatId`, `messages[]`, `latestMessage` |
| **GroupChatRoom** | `groupName`, `groupProfile`, `messages[]`, `groupChatRoomMembers[]`, `admin` |
| **EchoShout** | `sender` (a username string), `senderId` (absent on anonymous posts), `message`, `attachments[]`, `mentions[]` |
| **EchoMumble** | `sender { senderId, username }`, `receiver`, `message`, `pinned`, `likes[]`, `mumbleStatus` |

---

## API reference

All routes need the login cookie except register and login. Errors are JSON: `{ "message": "…" }`.

**`/api/auth`**

| Method | Path | Purpose |
|---|---|---|
| POST | `/register` | Create an account |
| POST | `/login` | Log in |
| GET | `/profile` | Current user |
| POST | `/logout` | Log out |

**`/api/user`**

| Method | Path | Purpose |
|---|---|---|
| GET | `/search/:userId` | Find a user by ID |
| GET | `/search/username/:username` | Search by username |
| GET | `/user/:userId` | Profile and pinned Mumbles |
| GET | `/mumble/:userId/likes-friends` | Profile stats (the website now uses GraphQL) |
| PATCH | `/user` | Update profile |
| DELETE | `/account` | Delete account |

**`/api/graphql`**

| Method | Path | Purpose |
|---|---|---|
| POST | `/` | Read a profile: `profile(id)` with any of its fields |

**`/api/friends`**

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Friend list |
| GET | `/requests` | Incoming requests |
| PATCH | `/requests/:senderId` | Send a request to this user |
| PUT | `/requests` | Accept or reject |
| PUT | `/remove-or-block` | Unfriend or block |
| GET | `/blockedUsers` | Blocked list |
| PATCH | `/blockedUsers/unblock/:userId` | Unblock |

**`/api/echoLink`**

| Method | Path | Purpose |
|---|---|---|
| POST | `/messages` | Send a private message |
| GET / PATCH | `/messages/:roomId` | Read messages / mark as read |
| GET | `/friends/private` | Chat list |
| GET | `/friends/search/:roomId` | Search friends (the parameter is the search term) |
| DELETE | `/chats/:roomId` | Clear a chat |
| DELETE | `/chatRoom/:roomId` | Delete a chat |
| DELETE | `/chatRooms` | Delete all your chats |
| POST | `/groupChat/create` | Create a group |
| POST | `/groupChat/messages/send` | Send a group message |
| GET | `/groupChat/:groupId` | Group details and messages |
| PATCH | `/groupChat/:groupId/leave` | Leave a group |
| PATCH | `/groupChat/:groupId/members` | Replace the member list |

**`/api/echoShout`**

| Method | Path | Purpose |
|---|---|---|
| GET | `/messages` | Read posts, paginated |
| POST | `/messages` | Create a post |
| DELETE | `/messages` | Delete your posts |

**`/api/echoMumble`**

| Method | Path | Purpose |
|---|---|---|
| GET | `/mumbles` | Your inbox |
| POST | `/mumbles` | Send |
| PATCH | `/mumbles` | Mark all read |
| PATCH | `/pin/:mumbleId` | Toggle pin |
| PATCH | `/like/:mumbleId` | Toggle like |
| DELETE | `/:mumbleId` | Delete one |
| DELETE | `/recieved` | Delete received |
| DELETE | `/sent` | Delete sent |

---

## Known gaps

- There's no password reset.
- The login limit is per account, so it doesn't stop someone trying one password on many accounts. Without `REDIS_URL` it's kept in memory and restarts with the server.
- Groups have no unread tracking or message preview, and their full history loads at once.
- Admins can't leave, hand over or delete a group.
- A conversation keeps all its messages in one MongoDB document, which can't grow past 16 MB.
- Images sent in chats and posts stay on Cloudinary after the message or account is deleted.
- Live events reach one server process only; running several needs a Socket.IO adapter.
- The website and server are on different sites (`vercel.app` and `onrender.com`), so the login cookie is a third-party cookie. Browsers that block those, such as Safari by default, may not keep people signed in. Serving both from one domain would fix it. Not tested in Safari.

---

## The project in one minute

EchoRealm is a real-time social web app with three ways to talk:

- **EchoLink**: private one-to-one and group chat.
- **EchoShout**: one public room for everybody, with mentions and optional anonymity.
- **EchoMumble**: 55-character notes sent to one person, by name or anonymously, which they can pin to their profile.

**Stack:** Next.js 16, React 19, TypeScript, Redux Toolkit and Tailwind CSS 4 on the client. Node.js, Express 4, GraphQL (profiles), Socket.IO, MongoDB (Mongoose), Redis and Cloudinary on the server. Docker Compose runs it all locally. The website runs on Vercel and the server on Render.

**The hard parts:** keeping live messages private, showing each message exactly once on unreliable connections, and keeping every open screen consistent without a page reload.

---

## Architecture and data flow

```mermaid
flowchart LR
  B[Browser: Next.js + Redux] -- REST + cookie --> E[Express API]
  B <-- Socket.IO + cookie --> S[Socket.IO]
  E -- emits to user rooms --> S
  B -- GraphQL: profiles --> E
  E --> M[(MongoDB)]
  E -. login limits .-> R[(Redis, optional)]
  S -. events between servers .-> R
  E -- images --> C[Cloudinary]
```

### Sending a private message, step by step

1. `MessageBar` creates a random `clientId`, clears the box and sends the text and picture as form data.
2. `isAuthenticated` checks the cookie and that the account still exists, then sets `req.user`. The sender always comes from the cookie, never from the request body.
3. The controller validates the text, receiver and block status, and checks whether this `clientId` was already saved.
4. A picture goes to a randomly named temp file, then to Cloudinary. The temp file is deleted when the response ends.
5. One MongoDB update adds the message and sets `latestMessage`, so the chat and its preview can't disagree.
6. The server emits to the two people's own socket rooms. Each gets the *other* person's details, because that is what their chat list shows.
7. The sender also gets the message in the HTTP response. Redux ignores the second copy because both have the same `_id`.
8. If the send fails, the text and picture return to the box, and retrying reuses the `clientId`.

### Where GraphQL is used, and where it isn't

Opening someone's profile used to take three REST requests, one of which downloaded your whole friends list just to see whether this person was in it. Now one GraphQL query returns the person, their numbers, their pinned Mumbles and how you're connected. The profile header asks the same endpoint for two numbers only, and the server looks up only the fields a query asks for.

GraphQL is read-only and covers profiles only. Sending, uploading and everything live stay on REST and Socket.IO, where a second way to do the same thing would only add code and more places to check permissions.

### What Redis does

- **Login limits** are counted in Redis, so they survive a restart of the server and are shared by all server processes.
- **Live events** pass through Redis (the Socket.IO adapter), so two people connected to different servers still reach each other.

Redis is optional. Without `REDIS_URL`, or while Redis is down, each server counts in memory and serves its own people. It isn't used as a cache: nothing has been measured to be slow enough to justify handling stale data.

### Why writes use REST and reads of new events use sockets

REST gives each write a clear result, status code, file upload support and one place for login checks. Sockets only push news to other screens. If the socket is down, sending still works.

---

## Design decisions and trade-offs

| Decision | Why | What it costs | Alternative |
|---|---|---|---|
| JWT in an HTTP-only cookie | Page scripts can't read it, and the browser sends it with both REST and socket requests | Needs careful CORS settings; a token stays valid until it expires, unless the account is deleted | Server-side sessions, or short tokens with refresh |
| One socket room per user | The server decides who receives an event, and clients can't choose to listen to others | One emit lists every group member | Rooms per chat with a membership check on joining |
| Chat ID = both user IDs, sorted and joined | Both people always reach the same document without a lookup | Listing "my chats" searches the ID text, which can't use an index well | A `members` array with an index |
| Messages stored inside the chat document | Simple, and a message and its preview save together | MongoDB documents stop at 16 MB, and loading a page reads the whole chat | A separate messages collection indexed by chat and time |
| `clientId` on every send | Makes retries safe | One extra query per send; two identical requests at the same instant could still both save | A unique index on sender and `clientId` |
| Redux Toolkit | Badges, chat list and open chat all need the same data | More code than local state | React Query with a small store |
| Every page is a client component | The app is live and private, so server rendering gains little after login | More JavaScript to download | Server components for the public pages |
| Page numbers for older messages | Simple | Pages shift as new messages arrive, so the client removes duplicates | Cursors ("before this message") |
| GraphQL only for reading profiles | One screen needed three requests, and half of one reply was thrown away | A second API style to know and protect | REST with one combined profile route |
| Redis is optional | The app still starts and works without it, on a laptop or a free host | Two ways of counting to test | Require it always |
| Login limit counted per account | Behind a proxy, visitors can appear to share one address, so limiting by address could lock everyone out | Someone can pause another person's logins for 15 minutes | A limit per address as well, once the proxy setup is trusted |
| Anonymous posts store no sender ID | Real anonymity: even the database can't tell | "Delete my posts" can't find them, and abuse can't be traced | Store an encrypted ID for moderators |
| Images on Cloudinary | The host's disk is temporary, and Cloudinary serves images from a CDN | An outside dependency; old images aren't cleaned up | S3 with a CDN |

---

## Decision records: Docker, GraphQL and Redis

Each record says what the problem was, what else was possible, what was chosen and why, what it costs, how it was checked, and what would change the decision. These three were added in December 2026 with an AI coding assistant.

**What is live and what isn't:** GraphQL and Redis both run on the live site. Redis is on Render's free plan, reachable only from inside Render. There is still one server, so today its real use is the login limit; passing live events between servers is ready for a second one. Docker is for local use only.

### GraphQL for reading profiles

- **Problem:** opening a profile took three REST requests: the person and their pinned Mumbles, their numbers, and *your entire friends list*, only to check whether this person was in it. The page also forgot a friend request you had sent once you reloaded.
- **Options:** keep three requests; add one combined REST route; move the whole API to GraphQL; use GraphQL for profiles only.
- **Choice:** GraphQL for profiles only, and read-only.
- **Why:** two screens show the same person with different parts. The profile page needs everything, and the profile header needs two numbers. That is the case GraphQL is good at. Chat, uploads and login already work well as REST and sockets, so moving them would add risk and no benefit.
- **Why the plain `graphql` package and not Apollo:** there is one query type and one endpoint. The website sends the query with the same `axios` client as everything else, so cookies, timeouts and session handling stay in one place. Apollo's caching would compete with Redux.
- **Why resolvers are functions:** a field such as `likeCount` queries the database only when the query asks for it.
- **Why the old REST routes remain:** the server goes live before the website, and people may have an old page open. Both routes share `server/src/features/user/profile.js`, so the rules exist once.
- **Cost:** a second API style to learn and protect. For one screen, a combined REST route would have been simpler, and saying so in an interview is fair.
- **Checked by:** `server/test/graphql.test.js` and a browser run that counted the requests.
- **Reconsider when:** more screens need nested data. Then add DataLoader, which groups many small lookups into one. Today's queries fetch one person, so there is nothing to group.

### Redis for login limits and live events

- **Problem:** two things lived in one server's memory. Login tries reset on every restart. Live events reached only people connected to the same server, so a second server would have split the chat.
- **Options:** stay on one server; store tries in MongoDB; make visitors always reach the same server; use Redis.
- **Choice:** Redis for both, and optional.
- **Why:** this data is shared, small, short-lived and changes often. Redis can add one and set an end time in a single step, deletes old counters by itself, and passes messages between servers. MongoDB could hold the counters but doesn't pass live events as simply.
- **Why the counter is one transaction:** `INCR`, `PEXPIRE NX` and `PTTL` are sent together. If the server stopped between adding one and setting the end time, the counter would never expire and the person could be locked out for good. `NX` sets the end time only once, so new tries don't extend the wait.
- **Why it's optional:** Redis improves the app but shouldn't be able to take it down. If it's missing or stops, each server counts in memory and serves its own people. A login limit that is briefly weaker is better than nobody being able to log in.
- **Why commands fail at once while disconnected:** by default the Redis client queues commands until it reconnects, which would leave a login hanging.
- **Why it isn't a cache:** caching is Redis's best-known use, but not its only one. A cache keeps a copy of data that is slow to fetch. Here nothing has been measured as slow, most screens show live data, and a copy that isn't cleared at the right moment would show old messages or let a blocked person through.
- **Why losing its data is fine:** the free plan keeps everything in memory, so a restart of Redis itself clears the counts. That only gives someone fresh login tries. Messages and accounts are in MongoDB.
- **Why `noeviction`:** if memory ever filled up, Redis refuses new writes instead of quietly dropping counters, and the server then counts in memory.
- **Cost:** another service to run, and two paths to test. While Redis is down, live events don't cross servers; people see those messages when they next load the chat.
- **Checked by:** `server/test/redis.test.js`, which starts two real servers and cuts the Redis connection midway.
- **Reconsider when:** a second server is added, or measurements show a slow, often repeated query.

### Docker for running it locally

- **Problem:** running the project meant installing MongoDB or using a real database. The first version of the Docker files used the live one by default, so an ordinary test could have changed real people's data.
- **Options:** no Docker; one compose file for everything; one setup each for `client/` and `server/`.
- **Choice:** one setup each, with MongoDB and Redis included on the server side.
- **Why the local database is the default:** the easiest command should be the safest one. The live database needs a separate, clearly named file, `docker-compose.live.yml`.
- **Why two setups:** the client and server are independent projects that are deployed separately. The browser, not the website's container, calls the API, so the two don't need a shared Docker network.
- **Why several build stages:** the first installs packages, the next builds, and the last keeps only what is needed to run. The final image has no development tools or source it doesn't need.
- **Why `node:22-slim`:** the live server also runs Node 22, and `bcrypt` has a ready-made binary for it, so no compiler is needed.
- **Why a normal user, not root:** a break-in inside the container gets fewer rights, and the development setup leaves no locked files in your folder.
- **Why ports are tied to `127.0.0.1`:** the local database has no password, so other devices on the network mustn't reach it.
- **Why `init: true`:** Node doesn't handle the stop signal by default when it is the container's first process, so stopping could take about ten seconds. It now takes under one.
- **Why the API address is set at build time:** `NEXT_PUBLIC_` values are written into the browser's code by `next build`. Changing one means building again.
- **Cost:** two commands instead of one, and Docker files to keep up to date.
- **Checked by:** building both images, then signing in, chatting and opening profiles in Chrome; restarting to confirm data is kept; and saving a file to confirm hot reload. Picture uploads were not tested in Docker.
- **Reconsider when:** the host needs containers. Render can run the server's Dockerfile, though today it runs the code directly.

### Follow-up questions to expect

| Question | Short answer |
|---|---|
| Is GraphQL faster than REST? | Not by itself. Here it replaces three requests with one and stops sending an unneeded list. |
| What is the N+1 problem, and do you have it? | One query per item in a list. No: each request reads one profile with a fixed number of lookups. |
| Why does GraphQL use POST for reading? | The query goes in the body. It also means the server's check on which website sent a request covers it. |
| Why does an unknown profile return `null` and not an error? | "Nobody has this ID" is a normal answer. The page shows "Nobody here", and keeps "try again" for real failures. |
| Isn't Redis for caching? | That's one use. It's a fast shared store in memory, also used for counters, rate limits, sessions, queues and messages between servers. Here it does rate limiting and messaging. |
| Where would you add a cache first? | Public profiles: read often, changed rarely. Keep them for a minute and clear them when the person edits their profile or pins a Mumble. Only after measuring that they're slow. |
| Is Redis pub/sub reliable? | No, it forgets messages nobody receives. That's fine here, because every message is saved in MongoDB first and Redis only announces it. |
| Fail open or fail closed? | Open, but not fully: without Redis the limit still works in each server's memory. |
| Would two servers work right now? | The code is ready and tested with two. The host must also support it: Socket.IO's fallback needs a visitor to stay on one server. |
| Image or container? | An image is the packed app; a container is one running copy of it. |
| What happens to data when a container is removed? | It stays, because MongoDB writes to a named volume. `docker compose down -v` deletes it. |

---

## Security model

- **Who you are** comes only from the signed cookie. IDs in a request say who you want to act *on*.
- **What you may do** is checked in every controller: chat participants, group members, group admin, Mumble owner.
- **Live events** go only to rooms the server joined for that signed-in user.
- **Input** is checked in `server/src/utils/validate.js`: types, lengths, IDs, and search text is escaped before it becomes a pattern. Login accepts only strings, so a query object can't be used to bypass it.
- **GraphQL** needs a login, can't change anything, refuses oversized queries, and offers no email or password field.
- **Uploads** must declare an image type, are at most 10 MB, and get random names.
- **Errors** are short JSON messages. Stack traces stay in the server log.
- **Passwords** are hashed with bcrypt. Accounts from before hashing are upgraded at their next login.
- **Other websites** can't read replies or make changes with someone's cookie: only the addresses in `server/src/config/origins.js` are allowed.

---

## Bugs found, fixes and reasoning

A full review in December 2026 tested the app by hand-written browser scripts and automatic tests, on a throwaway local database.

### Privacy and security

| Bug | Cause | Fix | Reasoning |
|---|---|---|---|
| Any signed-in user could read, clear or delete someone else's chat | Routes trusted the room ID in the URL | `requireMyRoom` checks that your ID is part of it | Being signed in is not the same as being allowed |
| Live messages could be overheard | Sockets had no login, any client could join any room, and unread events went to everybody | Cookie check on connecting; the server joins you only to your own room | Filtering in the browser is not privacy, because the data has already arrived |
| Non-members could read and post in groups, and non-admins could change members | No membership or admin check | `requireMyGroup` plus an admin check | Hiding a button is not a permission |
| Anyone could pin or delete any Mumble | Looked up by ID only | The query also requires `receiver` to be you | Putting ownership in the query leaves no gap between check and change |
| You could make someone your friend without a request | Accepting never checked that a request existed | One atomic update removes the request and proves it was there | Check and change in one step |
| Blocking didn't stop everything | Send routes didn't check blocks | `isBlockedBetween` is checked in both directions | A block must work whoever did it |
| Error pages showed stack traces | No error handler | One JSON `errorHandler` | Internals help attackers, not users |
| Two uploads with the same file name could collide | Files kept their original names | Random names, and cleanup after each response | Never trust a name from outside |
| Another website could post as a signed-in visitor (CSRF) | The cookie is sent from any site, and form posts don't need CORS permission | Changes are refused when the request's `Origin` isn't one of ours | CORS hides replies; it doesn't stop requests |
| Vulnerable packages, including Next.js | Outdated versions | Updated; one database driver advisory needs a major upgrade | Update first what strangers can reach |
| Unlimited password guesses | No limit | 10 wrong tries per account in 15 minutes | Tries are counted before the password check, so parallel guesses are counted too |

### Data and logic

| Bug | Cause | Fix |
|---|---|---|
| "John Doe" could register but not log in | Registration kept the space; login looked for `john_doe` | One `toUsername` function used by both; old accounts still work |
| Reopening a chat marked your own message as read for the other person | Every message was marked | Only messages addressed to you are marked |
| A retry could send twice | A lost reply looks like a failure | `clientId`, kept across retries |
| A second new group merged into the first in the list | Rooms were matched by `uniqueChatId`, which groups don't have, and `undefined === undefined` | Match by `_id` |
| Logging out left the last person's chats in memory | Only some state was cleared | One `resetSession` action resets every slice |
| Sending a friend request showed an error although it worked | The code read a friend record that new users don't have | Match on the person instead |
| Losing the connection reset the chat to the newest page | The refresh replaced the list | `mergeLatest` adds what was missed, or starts fresh if nothing overlaps |
| A profile offered "Add friend" again after you had asked | The page only remembered the request until it was reloaded | The server now says `REQUESTED` |
| Pictures needed text | The server required it | Text is optional when there's a picture |

### Interface

| Bug | Cause | Fix |
|---|---|---|
| A message sent in a chat opened from a link didn't appear | The screen depended on joining a room elsewhere first | `ChatBox` loads and listens for itself, and shows the server's reply |
| Cards ran off phone screens | CSS grid columns grow to fit unbroken text | Explicit one-column grids, and long words wrap |
| Pages stayed too wide after an animation | Phone browsers widen the page if anything passes the edge, even briefly | Clip sideways overflow on the page area |
| Pop-ups covered Save and Send | All three sat in the bottom-right corner | Pop-ups sit just above them |
| Enter sent half-typed Japanese, Chinese or Korean words | Enter also confirms a word there | Ignore Enter while composing |
| Login failed at the site's second, automatic Vercel address | Only the main address was on the server's allowed list | Added in `config/origins.js`, with a test |

### Docker setup

| Problem | Fix |
|---|---|
| The plain start command used the live database | It now starts its own MongoDB and Redis; the live database needs a separate file with a warning |
| The local database had no password and was open to the network | Ports are open to this computer only |
| Containers left root-owned files in the project | They run as a normal user |
| `standalone` output also applied to Vercel, which doesn't need it | It's switched off there |

**How problems were tracked down:** reproduce it, find the first place where the data is wrong, fix it there, then add a test that fails on the old code. For example, the pop-up bug appeared as "a test can't click the switch". The tempting answer was to adjust the test; measuring what was on top of the button showed that real users were blocked too. The first fix, moving pop-ups to the top, was dropped after a rerun showed they then covered the chat menu.

---

## Testing

- **Server:** 50 tests in `server/test/`, with Node's built-in runner. They start the real server against a local MongoDB and a fake Cloudinary, and refuse any database that isn't on this machine. Three of them need Redis: two servers sharing live events and login limits, and carrying on when Redis disappears. Run `TEST_REDIS_URL=redis://127.0.0.1:6379 npm test` in `server/`; without that setting the three are skipped.
- **Client:** 12 tests in `client/test/` for the shared logic: chat list, duplicates, reconnecting, logout. Run `npm test` in `client/`.
- **Browser checks:** done with scripts outside the repository, in Chrome and partly Firefox, at phone, tablet and desktop widths. They covered offline sending, dropped connections, two sessions on one account, time zones, large text and both themes.
- **Not tested:** Safari, real devices, screen readers, and many users at once.

Real servers are used instead of mocks because most of the bugs were in how the parts work together: permissions, cookies, sockets and queries.

---

## Deployment

- The live site is https://echorealm24.vercel.app.
- A push to `main` deploys `server/` to Render and `client/` to Vercel.
- When both change, push the server first. The current website relies on the server joining sockets to their rooms.
- Server settings: `MONGO_URL`, `JWT_SECRET`, `FRONTEND_URL`, the three `CLOUDINARY_` keys, and optionally `REDIS_URL`. Client setting: `NEXT_PUBLIC_BACKEND_URL`, which is fixed when the site is built.
- Docker is for running the project locally, not for the live site.
- Render's free plan sleeps when unused, so the first request can take about a minute. The client waits up to 90 seconds and then offers a retry.

### Running it with Docker

```bash
cd server && docker compose up --build    # API, MongoDB and Redis
cd client && docker compose up --build    # website on http://localhost:3000
```

- Add `-f docker-compose.yml -f docker-compose.dev.yml` after `docker compose`, and `-V` at the end, for hot reload.
- `docker compose down` stops a part. In `server/`, adding `-v` also wipes the local database.
- Picture uploads need the `CLOUDINARY_` keys in `server/.env`, and go to that account.
- Each Dockerfile builds in stages, so the final image holds only what's needed to run, as a non-root user. `.env` files are never copied in.
- The website's API address is fixed when the image is built, because it ends up in browser code.

---

## Scaling: what breaks first

1. **Long chats.** Move messages to their own collection, indexed by chat and time, with cursor paging.
2. **More than one server.** The code is ready: set `REDIS_URL` on each. The host must also keep each visitor on the same server, or use WebSockets only, because Socket.IO's fallback needs several requests to reach the same one. Tested with two servers, not under load.
3. **The chat list.** Store chat members as an indexed array instead of searching the ID text.
4. **EchoShout.** Every post goes to every connected person. Split it into rooms, or send in batches.
5. **Uploads.** Let the browser upload to Cloudinary directly with a signed request.

None of these limits has been load tested, so there are no measured user numbers to quote.

---

## Interview questions and answers

**Tell me about the project.** It's a real-time social app with private and group chat, a public room and short anonymous notes. Next.js and Redux on the client, Express, Socket.IO and MongoDB on the server. The interesting part is keeping live data private and consistent on bad connections.

**Why Socket.IO and not plain WebSockets?** It brings reconnection, rooms and a fallback for networks that block WebSockets. The cost is a larger client and its own protocol.

**Why not poll the server?** Polling is either slow to show messages or wasteful. With sockets, the server speaks only when there is news.

**How do you stop one user reading another's messages?** Three layers: the ID comes from a signed cookie, each controller checks membership, and sockets are joined only to the user's own room by the server.

**What's the difference between authentication and authorization here?** `isAuthenticated` proves who you are. `requireMyRoom` and `requireMyGroup` decide whether you may touch that chat. The worst bugs were the second kind.

**How do you avoid duplicate messages?** The client puts a random ID on each send and reuses it for retries, and the server returns the saved message if it has seen that ID. On screen, Redux ignores a message whose `_id` is already there. Two identical requests at the same instant could still slip through; a unique index would close that.

**What happens when the connection drops?** Unsent text stays in the box. On reconnecting, the client fetches the newest page and merges it by `_id`. If nothing overlaps, too much was missed or the chat was cleared, so it starts from that page.

**Why MongoDB? Would you choose it again?** It suits flexible documents and was quick to build with. Friendships, memberships and messages are relational, though, so PostgreSQL would also be a good choice, with constraints doing some of the checks written by hand.

**What's wrong with your data model?** Messages live inside the chat document, which is limited to 16 MB and is read in full for every page. I'd move them to their own collection.

**Why a cookie and not localStorage for the token?** A script injected into the page can read localStorage but not an HTTP-only cookie. The cookie needs `SameSite=None; Secure`, because the website and server are on different domains, and strict CORS.

**What about CSRF, then?** With `SameSite=None`, other sites can cause the browser to send the cookie. CORS stops them reading replies, but form posts don't need its permission. So the server refuses any change whose `Origin` header isn't one of our own addresses; browsers set that header and pages can't fake it. Serving both parts from one domain with `SameSite=Lax` would add a second layer.

**How does anonymity work?** Anonymous posts are stored without the sender's ID, so nobody can look it up later. The cost is that you can't delete them as "mine".

**Why GraphQL, and why only there?** The profile page needed three requests and threw most of one away. GraphQL lets each screen ask for exactly what it shows. Chat stays on REST and sockets because those already fit, and rewriting them would add risk for no gain. One combined REST route would also have worked; GraphQL pays off more as more screens need different parts.

**How do you protect a GraphQL endpoint?** It needs the same login cookie, has no mutations, doesn't expose private fields, and limits query size so nobody can ask for fifty profiles at once. The schema has no loops, so queries can't nest endlessly.

**What do you use Redis for?** Not for caching. Counting login tries and passing live events between servers. Both are shared, short-lived data that MongoDB would be a poor fit for.

**What if Redis goes down?** Logins fall back to counting in memory and live events still reach people on the same server. A test cuts the connection midway to prove it. While building this, it turned out that the adapter doesn't catch failed sends, which can crash a Node server, so those are caught.

**Why Docker if the site runs on Vercel and Render?** So anyone can start the whole project, database included, without installing or touching anything live.

**How did you stop password guessing?** Ten wrong tries per account in 15 minutes. It's per account because addresses can't be trusted behind an unknown proxy. The downside is that someone can pause your logins, but open sessions keep working.

**What was the hardest bug?** Live privacy. The unread event went to every connected client and was filtered in the browser, so it looked right on screen while leaking data. The fix was a design change: the server chooses the audience, and clients can't ask for a room.

**Tell me about a fix that went wrong.** Pop-ups covered the Save button. Moving them to the top fixed that but covered the chat menu, which the rerun caught. They now sit just above the bottom controls.

**How do you know it works?** 62 automatic tests, plus browser runs at several widths. Safari, real devices and heavy load are untested.

**What would you do next?** Password reset, one domain for both parts, a messages collection, unread counts for groups, and moderation tools.

---

## Where to find things

| Topic | File |
|---|---|
| Server start and socket login | `server/src/index.js` |
| Routes, CORS, error handling | `server/src/app.js`, `server/src/config/origins.js` |
| Login check | `server/src/middleware/auth.middleware.js` |
| Validation and errors | `server/src/utils/validate.js` |
| Login limit | `server/src/utils/login_limit.js` |
| Redis | `server/src/config/redis.js` |
| GraphQL schema and endpoint | `server/src/features/graphql/graphql.routes.js`, `client/src/api/profile.api.ts` |
| Docker | `docker-compose*.yml` and `Dockerfile` in `client/` and `server/` |
| Chats and groups | `server/src/features/echoLink/controller/echo_link.controller.js` |
| Friends and blocking | `server/src/features/user/controller/friend_requests.controller.js` |
| Chat screen | `client/src/app/(dashboard)/links/components/ChatBox.tsx` |
| Message box and retries | `client/src/components/MessageBar.tsx` |
| Live updates and badges | `client/src/hooks/useLiveUpdates.ts` |
| Merging after a reconnect | `client/src/lib/messages.ts` |
| Clearing data on logout | `client/src/store/store.ts`, `client/src/hooks/useEndSession.ts` |
