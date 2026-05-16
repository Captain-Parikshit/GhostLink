import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

const useGhostStore = create(
  persist(
    (set, get) => ({
  // App state
  screen: 'landing',

  // Network / socket status
  networkStatus: {
    connected: false,
    socketId: null,
    blockHeight: null,
    latency: null,
  },

  isDemoMode: false,

  // Identity
  identity: null,
  isGenerating: false,

  // Connections
  connections: [],
  pendingRequests: [],
  activeConnection: null,

  // Typing states { connectionId: boolean }
  typingStatus: {},

  // Messages  { connectionId: [msg] }
  messages: {},

  // Proof records (blockchain ledger UI)
  proofRecords: [],

  // UI state
  isCopied: false,
  selectedProof: null,
  connectionError: null, // set when a connection request fails
  
  // Identity Expiration Tracking
  timeLeft: null,
  isExpired: false,

  // ── Actions ────────────────────────────────────────────────────────────

  setScreen: (screen) => set({ screen }),

  setDemoMode: (isDemoMode) => set({ isDemoMode }),

  setNetworkStatus: (status) =>
    set((s) => ({ networkStatus: { ...s.networkStatus, ...status } })),

  setIdentity: (identity) => {
    set({ identity });
    if (identity) {
      get().addProofRecord({
        type: 'IDENTITY_PROOF',
        label: 'Anonymous Identity Created',
        hash: identity.identityHash,
        receiptHash: identity.receiptHash,
        txHash: identity.commitment + identity.nullifier,
        merkleRoot: identity.verificationHash,
        timestamp: identity.timestamp,
        blockHeight: identity.blockHeight,
        network: identity.network,
        status: 'VERIFIED',
        commitment: identity.commitment,
        nullifier: identity.nullifier,
      });
    }
  },

  updateIdentityBlockHeight: (blockHeight) =>
    set((s) =>
      s.identity
        ? { identity: { ...s.identity, blockHeight } }
        : {}
    ),

  clearIdentity: () => set({ 
    identity: null,
    connections: [],
    pendingRequests: [],
    activeConnection: null,
    messages: {},
    typingStatus: {},
    timeLeft: null,
    isExpired: false,
    screen: 'landing',
  }),

  setTimeLeft: (timeLeft) => set({ timeLeft }),
  setIsExpired: (isExpired) => set({ isExpired }),

  setIsGenerating: (val) => set({ isGenerating: val }),

  addConnection: (conn) =>
    set((s) => ({
      connections: [
        ...s.connections.filter((c) => c.ghostId !== conn.ghostId),
        conn,
      ],
    })),

  addPendingRequest: (req) =>
    set((s) => ({
      pendingRequests: [
        ...s.pendingRequests.filter((r) => r.ghostId !== req.ghostId),
        req,
      ],
    })),

  acceptRequest: (ghostId) =>
    set((s) => {
      const req = s.pendingRequests.find((r) => r.ghostId === ghostId);
      if (!req) return {};
      return {
        pendingRequests: s.pendingRequests.filter((r) => r.ghostId !== ghostId),
        connections: [
          ...s.connections.filter((c) => c.ghostId !== ghostId),
          { ...req, status: 'connected' },
        ],
      };
    }),

  rejectRequest: (ghostId) =>
    set((s) => ({
      pendingRequests: s.pendingRequests.filter((r) => r.ghostId !== ghostId),
    })),

  setActiveConnection: (conn) => set({ activeConnection: conn }),

  updateConnectionStatus: (ghostId, status) =>
    set((s) => ({
      connections: s.connections.map((c) =>
        c.ghostId === ghostId ? { ...c, status } : c
      ),
      activeConnection: s.activeConnection?.ghostId === ghostId 
        ? { ...s.activeConnection, status } 
        : s.activeConnection
    })),

  setTypingStatus: (ghostId, isTyping) => 
    set((s) => ({
      typingStatus: {
        ...s.typingStatus,
        [ghostId]: isTyping
      }
    })),

  removeConnection: (ghostId) =>
    set((s) => {
      const newMessages = { ...s.messages };
      delete newMessages[ghostId];
      
      const newTyping = { ...s.typingStatus };
      delete newTyping[ghostId];

      return {
        connections: s.connections.filter((c) => c.ghostId !== ghostId),
        activeConnection: s.activeConnection?.ghostId === ghostId ? null : s.activeConnection,
        messages: newMessages,
        typingStatus: newTyping
      };
    }),

  addMessage: (connectionId, message) =>
    set((s) => {
      const existing = s.messages[connectionId] || [];
      // Deduplicate by id
      if (existing.find((m) => m.id === message.id)) return {};
      return {
        messages: {
          ...s.messages,
          [connectionId]: [...existing, message],
        },
      };
    }),

  expireMessage: (connectionId, messageId) =>
    set((s) => {
      const msgs = s.messages[connectionId] || [];
      return {
        messages: {
          ...s.messages,
          [connectionId]: msgs.map((m) =>
            m.id === messageId ? { ...m, expired: true } : m
          ),
        },
      };
    }),

  addProofRecord: (record) =>
    set((s) => ({ proofRecords: [record, ...s.proofRecords] })),

  setIsCopied: (val) => set({ isCopied: val }),
  setSelectedProof: (proof) => set({ selectedProof: proof }),
  setConnectionError: (msg) => set({ connectionError: msg }),
  clearConnectionError: () => set({ connectionError: null }),
}),
{
  name: 'ghostlink-v1',
  storage: createJSONStorage(() => sessionStorage),
  partialize: (s) => ({         // only persist these fields
    identity:         s.identity,
    proofRecords:     s.proofRecords,
    screen:           s.screen,
    isDemoMode:       s.isDemoMode,
  }),
}
  )
);

export default useGhostStore;
