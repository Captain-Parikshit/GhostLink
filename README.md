# GhostLink 👻

> **Talk Freely. Reveal Nothing.**

A production-grade, privacy-first anonymous communication platform powered by the Midnight blockchain privacy infrastructure — built for the **Midnight Hackathon**.

---

## What is GhostLink?

GhostLink lets users communicate anonymously with **zero identity exposure**. There are no phone numbers, no emails, no usernames. Every action — identity creation, connections, messages — generates a cryptographic proof that is anchored on the Midnight blockchain. The message content itself is **never stored** anywhere; only its proof hash is recorded.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite 8 |
| Styling | Tailwind CSS v4 |
| Animation | Framer Motion |
| 3D Background | Three.js + React Three Fiber |
| State | Zustand |
| Real-time | Socket.io |
| Backend | Node.js + Express |
| Blockchain Layer | Midnight Privacy Infrastructure (simulated testnet) |

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm 9+

### 1. Install dependencies

```bash
# Frontend
npm install

# Backend
cd server && npm install && cd ..
```

### 2. Start the backend

```bash
cd server
node index.js
```

The server starts at **http://localhost:3001**

### 3. Start the frontend (new terminal)

```bash
npm run dev
```

The app opens at **http://localhost:5173**

> **Demo tip:** Open two browser tabs at `http://localhost:5173` to simulate a real two-user conversation.

---

## How to Demo

1. **Tab 1** → Enter GhostLink → Generate Identity (note your `GHOST-XXXX-XXXX` ID)
2. **Tab 2** → Enter GhostLink → Generate Identity
3. **Tab 2** → Connect → paste Tab 1's Ghost ID → click Connect
4. **Tab 1** → Connection screen → accept the incoming request
5. Both tabs can now chat in real-time with proof badges on every message
6. Open **View Proof Dashboard** to see the blockchain proof ledger

---

## Architecture

```
Browser (Tab A)                    Node.js Server                  Browser (Tab B)
─────────────────                  ──────────────────              ─────────────────
generateGhostId()
    │ register_identity ──────────► identityRegistry (ephemeral)
    │◄── identity_registered ──────  proofLedger.push(hash only)

    │ send_connection_request ────► find target socketId
    │                               emit incoming_connection_request ──► Tab B UI
    │◄── connection_request_sent   Tab B accepts
    │◄── connection_accepted ◄──── emit connection_accepted ──────────► Tab B

    │ send_message ───────────────► hash proof only stored
    │                               relay content ───────────────────► receive_message
    │◄── message_proof_confirmed    content discarded immediately
```

### Privacy Guarantees

- ✅ **Zero identity exposure** — Ghost IDs are random, unlinked to real identity
- ✅ **Content never stored** — messages are relayed and immediately discarded
- ✅ **Ephemeral registry** — restarting the server wipes all identity data
- ✅ **Proof-only ledger** — only SHA-256 hashes are recorded, never content
- ✅ **ZK-proof simulation** — Midnight-style commitment/nullifier pairs per proof

---

## API Endpoints

| Endpoint | Description |
|---|---|
| `GET /api/health` | Server status, block height, uptime |
| `GET /api/network` | Network info (consensus, protocol, block time) |
| `GET /api/proofs` | Last 100 proof receipts |
| `GET /api/proof/:hash` | Look up a specific proof by hash prefix |

---

## Socket Events

| Event (Client → Server) | Description |
|---|---|
| `register_identity` | Register a Ghost ID on the network |
| `send_connection_request` | Request to connect with another Ghost ID |
| `accept_connection` | Accept an incoming request |
| `send_message` | Send an encrypted message relay |
| `ping_latency` | Measure round-trip latency (ACK-based) |

| Event (Server → Client) | Description |
|---|---|
| `identity_registered` | Proof receipt after registration |
| `incoming_connection_request` | Another user wants to connect |
| `connection_accepted` | Peer accepted your request |
| `connection_request_failed` | Ghost ID not found on the network |
| `receive_message` | Incoming message relay |
| `message_proof_confirmed` | Proof anchored to latest block |

---

## Project Structure

```
midnight/
├── src/
│   ├── components/
│   │   ├── layout/       AppShell (screen router)
│   │   ├── screens/      LandingScreen, IdentityScreen, ConnectionScreen,
│   │   │                 ChatScreen, VerificationScreen
│   │   ├── three/        ParticleField (Three.js background)
│   │   └── ui/           GlassCard, GhostButton, NetworkBar, ProofModal
│   ├── hooks/
│   │   └── useSocket.js  Singleton Socket.io hook
│   ├── store/
│   │   └── useGhostStore.js  Zustand global state
│   └── utils/
│       └── crypto.js     SHA-256 proof generation utilities
└── server/
    └── index.js          Express + Socket.io ephemeral relay server
```

---

## Hackathon Context

Built for the **Midnight Hackathon** — demonstrating how the Midnight blockchain's privacy infrastructure enables:

- Anonymous identity without credentials
- Verifiable trust without revealing identity  
- Self-destructing private messages
- On-chain proof receipts with zero data exposure

> *This is a hackathon prototype. The blockchain proof system simulates Midnight's ZK-proof architecture — production integration would use Midnight Compact smart contracts for actual on-chain proof anchoring.*
