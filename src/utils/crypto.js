/**
 * GhostLink — Cryptographic Identity & Proof Utilities
 * Simulates Midnight blockchain-style proof generation
 */

const GHOST_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HEX_CHARS = '0123456789abcdef';

// Generates a random segment of given length from charset
const randomSegment = (length, charset = GHOST_CHARS) => {
  let result = '';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  for (let i = 0; i < length; i++) {
    result += charset[array[i] % charset.length];
  }
  return result;
};

// Generate GhostID: GHOST-XXXX-XXXX format
export const generateGhostId = () => {
  return `GHOST-${randomSegment(4)}-${randomSegment(4)}`;
};

// Generate a SHA-256-style hex hash string (simulated)
export const generateHash = async (input) => {
  const encoder = new TextEncoder();
  const data = encoder.encode(input + Date.now() + Math.random());
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

// Short hash for display (first 16 chars)
export const shortHash = (hash, len = 16) => hash ? hash.substring(0, len) + '…' : '—';

// Generate identity proof object (Midnight-style)
export const generateIdentityProof = async (ghostId, lifespanMinutes = 30) => {
  const identityHash = await generateHash(`identity:${ghostId}`);
  const verificationHash = await generateHash(`verify:${identityHash}`);
  const receiptHash = await generateHash(`receipt:${verificationHash}`);
  
  const expiresAt = Date.now() + lifespanMinutes * 60 * 1000;

  return {
    ghostId,
    identityHash,
    verificationHash,
    receiptHash,
    timestamp: Date.now(),
    expiresAt,
    lifespanMinutes,
    proofType: 'ANONYMOUS_IDENTITY_V1',
    network: 'midnight-testnet',
    status: 'VERIFIED',
    blockHeight: Math.floor(Math.random() * 1000000) + 500000,
    commitment: randomSegment(32, HEX_CHARS),
    nullifier: randomSegment(32, HEX_CHARS),
  };
};

// Generate message proof object
// Args: content (message text), senderId (ghostId)
export const generateMessageProof = async (content, senderId) => {
  const contentHash = await generateHash(`msg:${content}:${senderId}`);
  const senderProof = await generateHash(`sender:${senderId}:${Date.now()}`);
  const proofHash = await generateHash(`proof:${contentHash}:${senderProof}`);
  const integrityHash = await generateHash(`integrity:${contentHash}:${senderProof}`);

  return {
    contentHash,
    senderProof,
    proofHash,        // alias used by server relay
    integrityHash,
    timestamp: Date.now(),
    proofType: 'MESSAGE_PROOF_V1',
    network: 'midnight-testnet',
    status: 'VERIFIED',
    blockHeight: Math.floor(Math.random() * 1000000) + 500000,
    commitment: randomSegment(32, HEX_CHARS),
  };
};

// Format timestamp to readable string
export const formatTime = (ts) => {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

// Format full date
export const formatDate = (ts) => {
  const d = new Date(ts);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

// Truncate a string with ellipsis
export const truncate = (str, n = 20) => {
  if (!str) return '';
  return str.length > n ? str.substring(0, n) + '…' : str;
};

// Self-destruct timer options
export const DESTRUCT_OPTIONS = [
  { label: '5s', seconds: 5 },
  { label: '30s', seconds: 30 },
  { label: '1m', seconds: 60 },
  { label: '5m', seconds: 300 },
  { label: '∞', seconds: null },
];
