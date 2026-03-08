# GhostChat 👻

GhostChat is an ephemeral, peer-to-peer, end-to-end encrypted messaging and video calling application.
What starts with a simple Room ID becomes a secure, private communication channel. When the session expires, the room vanishes.

## Features

- **P2P Video & Voice Calling:** Initiate and receive secure WebRTC-powered high-quality video or audio calls.
- **P2P File Sharing:** Send images, documents, and files directly over an encrypted WebRTC data channel with no middleman server. Images preview inline in the chat.
- **Ephemeral Sessions:** Users have a 24-hour expiration token. When a user expires, all traces of their data and chat histories are permanently cascading-deleted from the database.
- **End-to-End Encryption:** Messages and media streams are securely transmitted directly between peers. The backend acts solely as a signaling server.
- **Modern Aesthetic:** Built with a beautiful dark mode UI, glassmorphic overlays, and engaging micro-animations.

## Technology Stack

- **Frontend:** React, Vite, TailwindCSS v4, React Router dom, Lucide Icons
- **Backend:** Node.js, Express, WebSocket (ws)
- **Database:** PostgreSQL with Drizzle ORM
- **Scaling & Pub/Sub:** Redis (ioredis) for multi-server WebSocket broadcasting
- **Security:** Arcjet (Rate limiting, Bot protection, WAF)
- **Real-Time:** WebRTC (RTCPeerConnection, RTCDataChannel)

## Getting Started

### Prerequisites
- Node.js (v18+)
- PostgreSQL database
- Redis instance (optional but recommended for multi-instance scaling)
- Arcjet API key

### Installation

1. Clone the repository and install dependencies:
```bash
# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

2. Set up environment variables in `./server/.env`:
```env
DATABASE_URL=postgresql://user:password@localhost:5432/ghostchat
REDIS_URL=redis://localhost:6379
ARCJET_KEY=aj_key_your_key_here
```

3. Generate and push the database schema:
```bash
cd server
npm run db:generate
npx drizzle-kit push
```

### Running the App Locally

Start the backend server:
```bash
cd server
npm run dev
```

Start the frontend Vite dev server:
```bash
cd client
npm run dev
```

Visit the app at `http://localhost:5173`. Create a room, share the ID with a friend or in a new browser window, and start chatting securely!
