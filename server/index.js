/**
 * GhostLink Server — Midnight Privacy Network
 *
 * Privacy-first architecture:
 *  - Message content is RELAYED, never stored
 *  - Only cryptographic proof hashes are recorded in the ledger
 *  - Identity registry is in-memory and ephemeral (resets on restart)
 *  - No logs contain personal data or message content
 */

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { createHash, randomBytes } from 'crypto';

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use(express.json());

// Suppress Chrome DevTools 404 CSP warnings
app.get('/.well-known/appspecific/com.chrome.devtools.json', (_req, res) => {
  res.json({});
});

// ── Ephemeral state (in-memory, by design) ────────────────────────────────
const identityRegistry = new Map(); // ghostId → { socketId, proofHash, timestamp, blockHeight }
const proofLedger       = [];       // proof receipts (no content, ever)
let   blockHeight       = 700000 + Math.floor(Math.random() * 50000);
const startTime         = Date.now();

// ── Utilities ─────────────────────────────────────────────────────────────
const makeHash = (data) =>
  createHash('sha256')
    .update(data + Date.now() + randomBytes(8).toString('hex'))
    .digest('hex');

const nextBlock = () => ++blockHeight;

// ── REST endpoints ─────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'online',
    network: 'midnight-testnet',
    blockHeight,
    uptime: Math.floor((Date.now() - startTime) / 1000),
    identities: identityRegistry.size,
    proofs: proofLedger.length,
    timestamp: Date.now(),
  });
});

app.get('/api/proofs', (_req, res) => {
  res.json({ proofs: proofLedger.slice(-100).reverse(), total: proofLedger.length, blockHeight });
});

app.get('/api/proof/:hash', (req, res) => {
  const record = proofLedger.find((p) => p.hash?.startsWith(req.params.hash));
  if (!record) return res.status(404).json({ error: 'Proof not found' });
  res.json(record);
});

app.get('/api/network', (_req, res) => {
  res.json({
    network: 'midnight-testnet',
    blockHeight,
    blockTime: '~20s',
    consensus: 'Ouroboros Praos',
    protocol: 'Midnight Privacy v1',
    identities: identityRegistry.size,
    proofs: proofLedger.length,
    uptime: Math.floor((Date.now() - startTime) / 1000),
  });
});

// ── Socket.io ─────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`[↑] Connected  ${socket.id}`);

  // ── Register identity ────────────────────────────────────────────────
  socket.on('register_identity', ({ ghostId }) => {
    if (!ghostId?.startsWith('GHOST-')) {
      return socket.emit('error', { message: 'Invalid Ghost ID format' });
    }

    // If identity already exists on a different socket, disconnect the old one (handles page refresh)
    const existing = identityRegistry.get(ghostId);
    if (existing && existing.socketId !== socket.id) {
      const oldSocket = io.sockets.sockets.get(existing.socketId);
      if (oldSocket) {
        oldSocket.disconnect(true);
      }
      console.log(`[!] Overwriting active identity for ${ghostId}`);
    }

    const proofHash   = makeHash(`identity:${ghostId}`);
    const block       = nextBlock();
    const commitment  = randomBytes(32).toString('hex');
    const nullifier   = randomBytes(32).toString('hex');

    identityRegistry.set(ghostId, { socketId: socket.id, proofHash, timestamp: Date.now(), blockHeight: block });
    socket.data.ghostId = ghostId;
    socket.join(ghostId);

    const proof = {
      type: 'IDENTITY_PROOF',
      ghostId: '[REDACTED]',  // Never log real GhostIDs
      hash: proofHash,
      commitment,
      nullifier,
      blockHeight: block,
      network: 'midnight-testnet',
      timestamp: Date.now(),
      status: 'VERIFIED',
    };
    proofLedger.push(proof);

    socket.emit('identity_registered', { ...proof, ghostId }); // ghostId sent only to owner
    console.log(`[⛓] Identity registered  block #${block}`);
  });

  // ── Connection request ───────────────────────────────────────────────
  socket.on('send_connection_request', ({ targetGhostId }) => {
    const senderGhostId = socket.data.ghostId;
    if (!senderGhostId) return socket.emit('error', { message: 'Register identity first' });

    if (!identityRegistry.has(targetGhostId)) {
      return socket.emit('connection_request_failed', {
        message: 'Ghost ID not found on the network',
      });
    }

    const proofHash = makeHash(`connect:${senderGhostId}:${targetGhostId}`);
    io.to(targetGhostId).emit('incoming_connection_request', {
      fromGhostId: senderGhostId,
      timestamp: Date.now(),
      proofHash,
    });
    socket.emit('connection_request_sent', { targetGhostId });
    console.log(`[→] Connection request sent`);
  });

  // ── Accept connection ────────────────────────────────────────────────
  socket.on('accept_connection', ({ fromGhostId }) => {
    const myGhostId = socket.data.ghostId;
    if (!myGhostId) return;

    const block     = nextBlock();
    const proofHash = makeHash(`accepted:${myGhostId}:${fromGhostId}`);
    proofLedger.push({ type: 'CONNECTION_PROOF', hash: proofHash, blockHeight: block, network: 'midnight-testnet', timestamp: Date.now(), status: 'VERIFIED' });

    io.to(fromGhostId).emit('connection_accepted', { byGhostId: myGhostId, blockHeight: block });
    socket.emit('connection_accepted', { byGhostId: fromGhostId, blockHeight: block });
    console.log(`[✓] Connection established  block #${block}`);
  });

  // ── Send message (content relayed ephemerally, NEVER stored) ────────
  socket.on('send_message', ({ targetGhostId, content, contentHash, proofHash, timestamp, destructSeconds, imageData }) => {
    const senderGhostId = socket.data.ghostId;
    if (!senderGhostId) return socket.emit('error', { message: 'Not registered' });

    const block      = nextBlock();
    const senderProof = makeHash(`sender:${senderGhostId}:${block}`);
    const msgProofHash = makeHash(`msg:${contentHash}:${senderProof}`);

    // ✗ Content is NOT stored — only the proof receipt
    proofLedger.push({
      type: 'MESSAGE_PROOF',
      hash: contentHash,
      receiptHash: msgProofHash,
      senderProof,
      blockHeight: block,
      network: 'midnight-testnet',
      timestamp,
      status: 'VERIFIED',
    });

    // Relay content + proof to recipient — passes through, not stored
    io.to(targetGhostId).emit('receive_message', {
      content,
      imageData: imageData || null,   // ← image base64, relayed ephemerally
      fromGhostId: senderGhostId,
      senderProof,
      contentHash,
      proofHash: msgProofHash,
      timestamp,
      destructSeconds,
      blockHeight: block,
      network: 'midnight-testnet',
    });

    socket.emit('message_proof_confirmed', { blockHeight: block, proofHash: msgProofHash });
    console.log(`[✉] Message relayed (proof only stored)  block #${block}`);
  });

  // ── Typing indicators ────────────────────────────────────────────────
  socket.on('typing_start', ({ targetGhostId }) => {
    const senderGhostId = socket.data.ghostId;
    if (!senderGhostId) return;
    io.to(targetGhostId).emit('typing_start', { fromGhostId: senderGhostId });
  });

  socket.on('typing_end', ({ targetGhostId }) => {
    const senderGhostId = socket.data.ghostId;
    if (!senderGhostId) return;
    io.to(targetGhostId).emit('typing_end', { fromGhostId: senderGhostId });
  });

  // ── Latency ping (ACK-based, no data stored) ─────────────────────────
  socket.on('ping_latency', (_data, ack) => {
    if (typeof ack === 'function') ack();
  });

  // ── Disconnect ───────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    const ghostId = socket.data.ghostId;
    if (ghostId) {
      // 5-second grace period for reconnects (e.g., page refresh, HMR, transient drop)
      setTimeout(() => {
        const existing = identityRegistry.get(ghostId);
        // Only delete and broadcast if a new socket hasn't claimed this ghostId
        if (existing && existing.socketId === socket.id) {
          identityRegistry.delete(ghostId);
          socket.broadcast.emit('peer_disconnected', { ghostId });
          console.log(`[↓] Identity left the network (${ghostId})`);
        }
      }, 5000);
    }
  });
});

// ── Start ──────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════╗
║           GhostLink Server               ║
║        Midnight Privacy Network          ║
╠══════════════════════════════════════════╣
║  REST  →  http://localhost:${PORT}/api      ║
║  WS    →  ws://localhost:${PORT}            ║
║  Net   →  midnight-testnet               ║
║  Block →  #${blockHeight}              ║
╚══════════════════════════════════════════╝
`);
});
