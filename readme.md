<div align="center">

# 🌐 EchoRealm

**Chat close. Shout loud. Mumble quietly.**

A real-time social web app with three ways to talk: private chats with friends, one loud public room for everybody, and short notes you can send with or without your name.

### [▶ Open the live site](https://echorealm24.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express_4-339933?logo=nodedotjs&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socketdotio)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8-47a248?logo=mongodb&logoColor=white)
![GraphQL](https://img.shields.io/badge/GraphQL-profiles-e10098?logo=graphql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-optional-ff4438?logo=redis&logoColor=white)

<img src="client/docs/screenshots/landing.png" alt="EchoRealm landing page with the words Chat close, Shout loud, Mumble quietly" width="900">

</div>

> The live server sleeps when nobody is using it, so the first request can take about a minute.
>
> The people and messages in these screenshots are made-up demo data.

## Contents

**[Part 1: Features](#part-1-features)**
[EchoLink](#-echolink-private-and-group-chats) · [EchoShout](#-echoshout-the-public-room) · [EchoMumble](#-echomumble-short-quiet-notes) · [Friends](#-friends-and-blocking) · [Profiles](#-profiles) · [Privacy and your data](#-privacy-and-your-data) · [Notifications](#-live-notifications) · [Themes and phones](#-themes-and-phones)

**[Part 2: Under the hood](#part-2-under-the-hood)**
[Technologies](#technologies) · [Architecture](#architecture) · [Life of a message](#life-of-a-message) · [Algorithms](#algorithms-and-techniques) · [Data model](#data-model) · [Security](#security) · [Testing](#testing) · [Limits](#known-limits)

**[Part 3: Run it yourself](#part-3-run-it-yourself)**

---

# Part 1: Features

| | Space | Who hears you | Can you be anonymous? |
|---|---|---|---|
| 💬 | **EchoLink** | One friend, or a group you picked | No |
| 📢 | **EchoShout** | Everyone who is signed in | Yes |
| 🤫 | **EchoMumble** | One person | Yes, chosen for each note |

## 💬 EchoLink: private and group chats

<img src="client/docs/screenshots/echolink-chat.png" alt="A private chat with a shared picture, next to the list of conversations" width="900">

### One-to-one chats

- **Instant delivery.** Messages appear for both people without refreshing.
- **Text, a picture, or both.** Messages can be up to 55 characters and pictures up to 10 MB. You see a preview before sending, and a character counter as you near the limit.
- **A chat list that keeps itself in order.** The latest conversation is on top, with a preview, the time and a **NEW** tag on anything unread.
- **Filters and search.** Switch between All, Unread and Groups, or search your friends by username.
- **Easy to look back.** The latest 20 messages load first, and scrolling up loads earlier ones without losing your place.
- **Nothing you type is lost.** If a send fails, the text and picture go back into the box. Retrying doesn't create a duplicate.

### Group chats

<img src="client/docs/screenshots/echolink-group.png" alt="A group chat called Project Squad with messages from four people" width="900">

- **Create a group** with a name, a picture and at least one friend.
- **Admin controls.** Whoever creates the group is its admin and can add or remove members.
- **Leave at any time**, if you're not the admin. Once you leave or are removed, you stop receiving its messages.
- **Clear conversations.** Names and colored initials show who is speaking, and back-to-back messages from one person are grouped together.

<table>
<tr>
<td width="50%"><img src="client/docs/screenshots/echolink-create-group.png" alt="Dialog for creating a group, with two members selected"></td>
<td width="50%"><img src="client/docs/screenshots/echolink-menu.png" alt="Chat menu with Clear Chat, Delete Chat and Block User"></td>
</tr>
<tr>
<td align="center"><b>Creating a group</b></td>
<td align="center"><b>Chat menu:</b> clear, delete or block</td>
</tr>
</table>

Clearing or deleting a private chat does it for **both** people.

## 📢 EchoShout: the public room

<img src="client/docs/screenshots/echoshout.png" alt="The EchoShout public room with posts from several people" width="900">

- **One room for everybody.** Each post reaches every connected person live.
- **@mentions.** Type `@` to search for someone and tag them. If they're on another page, they get a pop-up.
- **Anonymous posting.** Turn on **Become Anonymous** in your profile, and new posts appear as `@anonymous`.
- **Pictures**, just like in chats.
- **Loud lately.** A side panel lists the last few people who posted.

<img src="client/docs/screenshots/echoshout-mention.png" alt="Searching for a person to mention in EchoShout" width="900">

## 🤫 EchoMumble: short, quiet notes

<img src="client/docs/screenshots/echomumble-inbox.png" alt="Mumble inbox with new, pinned and anonymous notes" width="900">

A Mumble is a note of up to 55 characters for one person.

- **Sign it or don't.** Choose between your name and **Anonymous** each time you send one. Anonymous notes have a dashed outline.
- **See it before you send it.** A live preview shows how the note will look in the other person's inbox.
- **An inbox at a glance.** Counters show what's new, how many notes you have and how many are pinned.
- **Pin up to 4 favorites** to your public profile, where other people can like them.
- **Reply or block.** If the sender signed the note, you can message or block them from the card.
- **Your choice to receive them.** Turn off **Accept Mumbles** and nobody can send you any.

<table>
<tr>
<td width="50%"><img src="client/docs/screenshots/echomumble-send.png" alt="Writing a Mumble, with a live preview"></td>
<td width="50%"><img src="client/docs/screenshots/my-mumbles.png" alt="Three pinned Mumbles with likes"></td>
</tr>
<tr>
<td align="center"><b>Writing a Mumble</b></td>
<td align="center"><b>Pinned Mumbles</b></td>
</tr>
</table>

## 👥 Friends and blocking

<img src="client/docs/screenshots/friends.png" alt="Friends page with cards showing each friend's latest message" width="900">

- **Find people** by username. Results appear as you type and show whether you're already friends or have already asked.
- **Friend requests** arrive live, and you accept or decline them.
- **Friend cards** show the latest message, with shortcuts to chat or send a Mumble.
- **Blocking works both ways.** Neither person can message, Mumble, befriend or find the other. You can review and unblock people later.

<table>
<tr>
<td width="50%"><img src="client/docs/screenshots/find-users.png" alt="Searching for people by username"></td>
<td width="50%"><img src="client/docs/screenshots/friend-requests.png" alt="Two incoming friend requests"></td>
</tr>
<tr>
<td align="center"><b>Finding people</b></td>
<td align="center"><b>Friend requests</b></td>
</tr>
</table>

## 🪪 Profiles

<table>
<tr>
<td width="50%"><img src="client/docs/screenshots/profile-view.png" alt="Another person's profile with their stats and pinned Mumbles"></td>
<td width="50%"><img src="client/docs/screenshots/profile-edit.png" alt="Editing your own profile"></td>
</tr>
<tr>
<td align="center"><b>Someone else's profile</b></td>
<td align="center"><b>Editing your own</b></td>
</tr>
</table>

- **Public profile:** picture, friend count, total likes, the **Most loved** Mumble and all pinned Mumbles.
- **Edit anything:** picture, username, email and password. A new username is also applied to your earlier signed posts and Mumbles.

## 🔒 Privacy and your data

<img src="client/docs/screenshots/account-settings.png" alt="Settings page for deleting chats, Mumbles, posts or the account" width="900">

- **Real anonymity.** Anonymous posts and Mumbles are saved with no sender ID, so other people can't look up who wrote them, and neither can the database.
- **Delete by type:** private chats, received Mumbles, sent Mumbles or EchoShout posts. Each action says who it affects and asks you to confirm.
- **Delete your account** along with your chats, signed posts, Mumbles, friendships and group messages.

The other side of real anonymity: the app can't find your anonymous posts and Mumbles to delete them for you.

## 🔔 Live notifications

Badges in the navigation show unread chats, new Mumbles and waiting friend requests. They stay current on every page and catch up by themselves after a lost connection.

## 🎨 Themes and phones

EchoRealm has a playful neo-brutalist look: thick outlines, flat bright colors and hard shadows. Each space has its own color: yellow, blue or purple. The theme you pick, light or dark, is remembered on your device.

<img src="client/docs/screenshots/echoshout-dark.png" alt="EchoShout in the dark theme" width="900">

On phones, the main tabs move to a bar at the bottom.

<table>
<tr>
<td width="33%"><img src="client/docs/screenshots/mobile-chats.png" alt="Chat list on a phone"></td>
<td width="33%"><img src="client/docs/screenshots/mobile-shout.png" alt="EchoShout on a phone in the dark theme"></td>
<td width="33%"><img src="client/docs/screenshots/mobile-mumbles.png" alt="Mumble inbox on a phone"></td>
</tr>
<tr>
<td align="center"><b>Chats</b></td>
<td align="center"><b>EchoShout, dark</b></td>
<td align="center"><b>Mumbles</b></td>
</tr>
</table>

---

# Part 2: Under the hood

## Technologies

| Area | Technology | What it does here |
|---|---|---|
| **Website** | Next.js 16 (App Router), React 19, TypeScript | Pages, layouts and components |
| **State** | Redux Toolkit | One shared copy of chats, posts, Mumbles and requests, so lists, badges and open chats always agree |
| **Styling** | Tailwind CSS 4, shadcn/ui, Base UI, Radix toast | The design system, accessible menus and dialogs |
| **API** | Node.js, Express 4 | REST routes for signing in, sending, editing and deleting |
| **Profiles** | GraphQL (`graphql` package) | Reads a whole profile in one request |
| **Real time** | Socket.IO | Pushes messages, Mumbles and requests to open browsers |
| **Database** | MongoDB with Mongoose | Stores everything except pictures |
| **Shared memory** | Redis (optional) | Counts login attempts and passes live events between servers |
| **Pictures** | Multer, Cloudinary | Receives uploads, then stores and serves them |
| **Sign-in** | JSON Web Tokens, bcrypt | Signed session cookie and hashed passwords |
| **Hosting** | Vercel (website), Render (server) | The live site |
| **Local setup** | Docker Compose | Runs the server, MongoDB, Redis and website locally |
| **Tests** | Node's built-in test runner | 62 automatic tests |

## Architecture

```mermaid
flowchart LR
  B["Browser<br/>Next.js + Redux"] -- "REST: every change" --> E["Express API"]
  B -- "GraphQL: read profiles" --> E
  S["Socket.IO"] -- "live events" --> B
  E -- "who should hear this" --> S
  E --> M[("MongoDB")]
  E -- "pictures" --> C["Cloudinary"]
  E -. "login attempts" .-> R[("Redis<br/>optional")]
  S -. "events between servers" .-> R
```

Each connection has one job:

- **REST makes changes.** Every change gets a clear success or error, and login checks happen in one place.
- **Sockets only announce changes.** The browser never sends messages through them, so sending still works if the live connection is down.
- **GraphQL only reads profiles.** A profile once took three requests, one of which downloaded your whole friends list. Now each screen asks for exactly the parts it shows.

## Life of a message

What happens when Arjun sends Maya a message:

```mermaid
sequenceDiagram
  participant A as Arjun's browser
  participant S as Server
  participant D as MongoDB
  participant M as Maya's browser
  A->>S: POST message + clientId + cookie
  S->>S: Check session, text, receiver and blocks
  S->>D: Was this clientId already saved?
  D-->>S: No
  S->>D: Add message and update preview in one write
  S-->>M: Live event to Maya's own room
  S-->>A: Live event to Arjun's own room
  S-->>A: HTTP reply with the saved message
  A->>A: Same message ID twice, so show it once
  M->>S: Chat is open, so mark it as read
```

If there's a picture, the server gives it a random temporary name, uploads it to Cloudinary and removes the temporary file when the response ends.

<img src="client/docs/screenshots/echolink-chat.png" alt="The result: the message in the open chat and its preview in the chat list" width="900">

One write updates both the open chat on the right and the preview on the left, so the two can't disagree.

## Algorithms and techniques

### 1. One chat ID for two people

A private chat's ID is both user IDs, sorted and joined:

```js
const uniqueChatId = [sender, receiver].sort().join("-");
```

Sorting gives the same result whoever writes first, so both people always reach the same chat. It also makes permission checks simple: you may open a chat only if your ID is one of the two in its name.

### 2. No duplicates on a bad connection

A reply can get lost after the server has saved a message. The app can't tell that apart from a real failure, so a simple retry would create a duplicate.

1. The browser gives each send a random 128-bit `clientId`.
2. Retrying the same content reuses that ID.
3. The server looks for a message with that ID first. If it finds one, it returns it and doesn't save again.
4. The browser also ignores a message whose `_id` it already has, because the same message arrives through both the HTTP reply and the live event.

One gap remains: two identical requests arriving at the same instant could both be saved, because no unique database index enforces the ID.

### 3. Private rooms for live events

```mermaid
flowchart LR
  C["Browser connects<br/>with its cookie"] --> V{"Valid session?"}
  V -- "No" --> X["Refused"]
  V -- "Yes" --> J["Server adds it to<br/>that user's own room"]
  J --> E["Controllers choose<br/>which rooms get each event"]
```

Browsers can't ask to join a room, so nobody can listen to someone else's messages. A group message goes to the rooms of its members at that moment, so people who have left get nothing.

### 4. Catching up after a lost connection

Events sent while you were offline are gone, so the app fetches the newest 20 messages on reconnecting and merges them:

1. Put the IDs of loaded messages in a `Set`.
2. Keep only fetched messages that aren't in it.
3. **Some overlap:** add the missing ones and sort by time. Older messages you had scrolled to stay in place.
4. **No overlap:** too much was missed, or the chat was cleared, so start again from the fetched page.

Using a `Set` makes each check constant time, so finding the missing messages takes time proportional to the number of messages.

### 5. Scrolling that doesn't jump

- A chat opens at its newest message.
- New messages scroll into view only if you were within 120 pixels of the bottom, or you sent the message. If you're reading older ones, the view stays put.
- When older messages are added above, the list grows taller, so the app moves the scroll position by exactly that growth: `scrollTop += newHeight - oldHeight`.
- A `ResizeObserver` keeps you at the bottom when the phone keyboard opens, and image load events do the same when a picture finishes loading.

### 6. Limiting password guesses

After 10 wrong passwords in 15 minutes, an account accepts no more attempts until the time is up. This is a fixed-window counter in Redis:

```js
redis.multi().incr(key).pExpire(key, WINDOW_MS, "NX").pTTL(key).exec();
```

- **The attempt is counted before the password is checked**, so many guesses sent at once all count.
- **The three commands run as one step**, so a counter can't be left without an end time and lock someone out forever.
- **`NX` sets the end time only once**, so further attempts don't extend the wait.
- **If Redis is missing or down**, each server counts in its own memory, and people can still log in.

### 7. Search as you type

<img src="client/docs/screenshots/find-users.png" alt="Search results showing how each person relates to you" width="900">

- **Debouncing:** the app waits until you've stopped typing for 400 ms, so a word costs one request and not one per letter.
- **No outdated results:** each answer is stored with the text it belongs to, and shown only if that's still what's in the box.
- **Escaped input:** special characters are treated as plain text, so a search can't become a slow or unexpected pattern.
- **Private by design:** results say how each person relates to *you*, never who else they know.

### 8. Accepting a friend request in one step

Accepting removes the request and checks that it existed in a single database operation. If there was no request, nothing is removed and the action is refused. That leaves no gap in which someone could make you their friend without asking.

### 9. One request for a whole profile

<img src="client/docs/screenshots/profile-view.png" alt="A profile page, loaded with one GraphQL request" width="900">

Everything on this page comes from one query like this:

```graphql
query ($id: ID!) {
  profile(id: $id) {
    username
    friendCount
    likeCount
    relationship
    pinnedMumbles { message likes }
    mostLoved { message likeCount }
  }
}
```

Each counted or listed field is a function on the server that runs only when asked for. Likes and the most loved Mumble are calculated inside MongoDB with aggregation pipelines, which count, sort and pick the top one without loading every Mumble into the server. Queries are capped at 150 tokens, enough for a full profile but not for requesting dozens at once.

### 10. Grouping messages

One pass through the list compares each message with its neighbors. Messages from the same sender, on the same day and less than 5 minutes apart, form one run. The name appears only on the first, and day labels go between different days.

### 11. Live events across several servers

```mermaid
flowchart LR
  A["Arjun"] --> S1["Server 1"]
  S1 -- "publish" --> R[("Redis")]
  R -- "deliver" --> S2["Server 2"]
  S2 --> M["Maya"]
```

If two people are connected to different servers, Redis carries the event across. The live site currently runs one server. The two-server setup is covered by automatic tests.

## Data model

```mermaid
erDiagram
  USER ||--o| USER_FRIEND : "has friends, requests, blocks"
  USER ||--o{ ECHO_LINK : "chats in"
  USER }o--o{ GROUP_CHAT_ROOM : "is a member of"
  USER ||--o{ ECHO_SHOUT : "posts"
  USER ||--o{ ECHO_MUMBLE : "receives"
  USER {
    string username
    string email
    string password
    boolean isAcceptingMumbles
    boolean isAnonymous
  }
  USER_FRIEND {
    ObjectId userId
    array friends
    array pendingFriendRequests
    array blockedUsers
  }
  ECHO_LINK {
    string uniqueChatId
    array messages
    object latestMessage
  }
  GROUP_CHAT_ROOM {
    string groupName
    ObjectId admin
    array groupChatRoomMembers
    array messages
  }
  ECHO_SHOUT {
    string sender
    ObjectId senderId
    string message
    array mentions
  }
  ECHO_MUMBLE {
    object sender
    ObjectId receiver
    string message
    boolean pinned
    array likes
  }
```

Chat messages are stored inside their chat's document. That keeps a message and its preview in one write, at the cost of a size limit for very long chats.

## Security

<img src="client/docs/screenshots/login.png" alt="Registration page" width="900">

| Risk | Protection |
|---|---|
| **Stolen passwords** | Hashed with bcrypt. Accounts from before hashing was added are upgraded at their next login |
| **Stolen sessions** | 24-hour signed token in an HTTP-only cookie, which page scripts can't read |
| **Pretending to be someone else** | The sender always comes from the signed cookie, never from the request |
| **Reading other people's chats** | Every route checks that you're a participant, member, admin or owner |
| **Listening to live events** | Sockets need a valid session and hear only their own user's room |
| **Other websites acting as you (CSRF)** | Changes from any origin that isn't allowed are refused |
| **Password guessing** | 10 wrong attempts per account in 15 minutes |
| **Injected queries** | Types, lengths and IDs are checked, and search text is escaped |
| **Unwanted uploads** | One file per message, declared as an image, up to 10 MB, with a random name |
| **Leaking internals** | Errors are short JSON messages, and stack traces stay in the server log |

## Testing

- **50 server tests** start the real server with a local MongoDB and a fake Cloudinary. They cover permissions, sockets, blocking, retries, account deletion, GraphQL and Redis failures. Three of them need Redis and are skipped without it.
- **12 client tests** cover the shared logic: chat order, duplicates, reconnecting and logging out.

The server tests use the real server because most bugs were in how the parts work together, such as cookies, sockets, permissions and queries.

## Known limits

- There's no password reset.
- A private chat is one MongoDB document, which can't grow past 16 MB, and the server reads all of it to return a page.
- Groups load their full history at once and don't show unread messages. Their admin can't leave or hand over the group.
- Pictures sent in messages stay on Cloudinary after the message is deleted.
- The website and server are on different domains, so browsers that block third-party cookies, such as Safari by default, may not keep you signed in.

**Want more detail?** [features.md](features.md) has the full API reference, design decisions with their trade-offs, bugs found and fixed, and scaling notes.

---

# Part 3: Run it yourself

## With Docker (easiest)

You need Git and [Docker](https://www.docker.com/). MongoDB and Redis are included, and the live database is never touched.

```bash
git clone https://github.com/nitishbytaru/EchoRealm.git
cd EchoRealm

# Terminal 1: API, MongoDB and Redis on http://localhost:8000
cd server && docker compose up --build

# Terminal 2, from the EchoRealm folder: website on http://localhost:3000
cd client && docker compose up --build
```

To upload pictures, add the three `CLOUDINARY_` values below to `server/.env`.

## Without Docker

You need [Node.js](https://nodejs.org/) 22, a MongoDB database, and a [Cloudinary](https://cloudinary.com/) account for pictures.

**1. Install**

```bash
git clone https://github.com/nitishbytaru/EchoRealm.git
cd EchoRealm
(cd server && npm install)
(cd client && npm install)
```

**2. Add settings**

`server/.env`

```env
PORT=8000
MONGO_URL=your_mongodb_connection_string
JWT_SECRET=a_long_random_secret
FRONTEND_URL=http://localhost:3000
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
# Optional
REDIS_URL=redis://localhost:6379
```

`client/.env.local`

```env
NEXT_PUBLIC_BACKEND_URL=http://localhost:8000
```

Don't skip the client setting. Without it, the website looks for the API on port 3000, which is its own port.

**3. Start both parts**

```bash
# Terminal 1
cd server && npm run dev

# Terminal 2, from the EchoRealm folder
cd client && npm run dev
```

Open http://localhost:3000.

## Run the tests

```bash
cd client && npm test

# From the EchoRealm folder. Needs MongoDB on this computer; leave out TEST_REDIS_URL to skip the Redis tests.
cd server && TEST_REDIS_URL=redis://127.0.0.1:6379 npm test
```

## Project structure

```plaintext
EchoRealm
├─ client                  # Next.js website
│  ├─ docs/screenshots     # Pictures used in this README
│  ├─ src
│  │  ├─ api               # API requests
│  │  ├─ app               # Pages: landing, login, links, shout, mumbles, profile
│  │  ├─ components        # Shared components
│  │  ├─ hooks             # Live updates, scrolling, search and more
│  │  ├─ lib               # API client, message merging, helpers
│  │  ├─ sockets           # Socket.IO client
│  │  └─ store             # Redux store
│  └─ test
└─ server                  # Express API
   ├─ src
   │  ├─ index.js          # HTTP server, sockets, startup
   │  ├─ app.js            # Middleware and routes
   │  ├─ config            # Database, Redis, Cloudinary, allowed websites
   │  ├─ features          # auth, user, echoLink, echoShout, echoMumble, graphql
   │  ├─ middleware        # Session check and uploads
   │  └─ utils             # Validation, login limit, tokens
   └─ test
```

---

## Contributing

Contributions are welcome. Open an issue or submit a pull request.

## License

This project is licensed under the MIT License.

## Contact

- **Email:** [bndnitish24@gmail.com](mailto:bndnitish24@gmail.com)
- **LinkedIn:** [Nitish Bytaru](https://www.linkedin.com/in/nitishbytaru/)
