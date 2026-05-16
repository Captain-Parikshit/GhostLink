import { useEffect, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import useGhostStore from '../store/useGhostStore';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

// Latency measurement
let _pingInterval = null;
const measureLatency = (socket, setStatus) => {
  if (_pingInterval) clearInterval(_pingInterval);
  _pingInterval = setInterval(() => {
    if (!socket.connected) return;
    const t0 = Date.now();
    socket.emit('ping_latency', {}, () => {
      setStatus({ latency: Date.now() - t0 });
    });
  }, 5000);
};

// Singleton socket — persists across React re-renders / strict mode double-invoke
let _socket = null;
const getSocket = () => {
  if (!_socket) {
    _socket = io(SOCKET_URL, {
      autoConnect: false,
      reconnection: true,
      reconnectionDelay: 1500,
      reconnectionAttempts: 10,
      transports: ['websocket', 'polling'],
    });
  }
  return _socket;
};

export default function useSocket() {
  const socket = getSocket();
  const listenersAttached = useRef(false);

  const identity = useGhostStore(s => s.identity);

  useEffect(() => {
    // Identity-driven connection management
    if (!identity) {
      if (socket.connected) socket.disconnect();
      return;
    }

    if (!socket.connected) socket.connect();
    
    // Guard against double-attach in StrictMode
    if (listenersAttached.current) return;
    listenersAttached.current = true;

    // ── Connection lifecycle ─────────────────────────────────────────────
    socket.on('connect', () => {
      const store = useGhostStore.getState();
      store.setNetworkStatus({ connected: true, socketId: socket.id });
      // Start latency measurement
      measureLatency(socket, (s) => useGhostStore.getState().setNetworkStatus(s));

      // Re-register if identity already exists (e.g. hot reload)
      const { identity } = useGhostStore.getState();
      if (identity?.ghostId) {
        socket.emit('register_identity', { ghostId: identity.ghostId });
      }
    });

    socket.on('disconnect', () => {
      clearInterval(_pingInterval);
      useGhostStore.getState().setNetworkStatus({ connected: false, socketId: null, latency: null });
    });

    socket.on('connect_error', () => {
      useGhostStore.getState().setNetworkStatus({ connected: false });
    });

    // ── Server events ────────────────────────────────────────────────────
    socket.on('identity_registered', ({ blockHeight, hash, network }) => {
      useGhostStore.getState().updateIdentityBlockHeight(blockHeight);
      useGhostStore.getState().setNetworkStatus({ blockHeight });
    });

    socket.on('incoming_connection_request', ({ fromGhostId, timestamp, proofHash }) => {
      useGhostStore.getState().addPendingRequest({
        ghostId: fromGhostId,
        timestamp,
        proof: { verified: true, hash: proofHash },
      });
    });

    socket.on('connection_accepted', ({ byGhostId, blockHeight }) => {
      useGhostStore.getState().addConnection({
        ghostId: byGhostId,
        status: 'connected',
        timestamp: Date.now(),
        blockHeight,
      });
    });

    socket.on('receive_message', ({
      content, fromGhostId, senderProof, contentHash, proofHash,
      timestamp, destructSeconds, blockHeight, network, imageData,
    }) => {
      const state = useGhostStore.getState();

      const connectionId = fromGhostId
        || state.activeConnection?.ghostId
        || state.connections.find((c) => c.status === 'connected')?.ghostId;
      if (!connectionId) return;

      // If peer was marked disconnected but we just got a message from them, mark them connected again
      const conn = state.connections.find((c) => c.ghostId === connectionId);
      if (conn && conn.status === 'disconnected') {
        state.updateConnectionStatus(connectionId, 'connected');
      }

      const msg = {
        id: `msg-${timestamp}-rx`,
        content,
        imageData: imageData || null,
        sender: connectionId,
        timestamp,
        isDecrypting: true,
        proof: {
          type: 'MESSAGE_PROOF',
          label: 'Message Proof Record',
          status: 'VERIFIED',
          hash: contentHash,
          receiptHash: proofHash,
          txHash: contentHash + (senderProof || '').substring(0, 32),
          merkleRoot: senderProof,
          network: network || 'midnight-testnet',
          blockHeight,
        },
        destructSeconds,
        destructAt: destructSeconds ? Date.now() + destructSeconds * 1000 : null,
      };

      state.addMessage(connectionId, msg);
    });

    // ── Connection request failed ────────────────────────────────────────
    socket.on('connection_request_failed', ({ message }) => {
      useGhostStore.getState().setConnectionError(message || 'Ghost ID not found on the network');
    });

    socket.on('message_proof_confirmed', ({ blockHeight }) => {
      useGhostStore.getState().setNetworkStatus({ blockHeight });
    });

    socket.on('peer_disconnected', ({ ghostId }) => {
      // Update connection status in store
      useGhostStore.getState().updateConnectionStatus(ghostId, 'disconnected');
      
      // Optionally add a system message to chat log
      const state = useGhostStore.getState();
      const msg = {
        id: `sys-dc-${Date.now()}`,
        content: `Peer ${ghostId} disconnected from network.`,
        sender: 'SYSTEM',
        timestamp: Date.now(),
        isDecrypting: false,
        proof: null,
        destructSeconds: null,
        destructAt: null
      };
      state.addMessage(ghostId, msg);
    });

    socket.on('error', (err) => {
      console.warn('[GhostLink] Socket error:', err.message);
    });

    socket.on('typing_start', ({ fromGhostId }) => {
      useGhostStore.getState().setTypingStatus(fromGhostId, true);
    });

    socket.on('typing_end', ({ fromGhostId }) => {
      useGhostStore.getState().setTypingStatus(fromGhostId, false);
    });

    return () => {
      listenersAttached.current = false;
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('identity_registered');
      socket.off('incoming_connection_request');
      socket.off('connection_accepted');
      socket.off('connection_request_failed');
      socket.off('receive_message');
      socket.off('message_proof_confirmed');
      socket.off('peer_disconnected');
      socket.off('typing_start');
      socket.off('typing_end');
      socket.off('error');
    };
  }, []); // run once

  // ── Emitters ────────────────────────────────────────────────────────────

  const registerIdentity = useCallback((ghostId) => {
    if (socket.connected) {
      socket.emit('register_identity', { ghostId });
    }
  }, []);

  const sendConnectionRequest = useCallback((targetGhostId) => {
    if (socket.connected) {
      socket.emit('send_connection_request', { targetGhostId });
      return true;
    }
    return false;
  }, []);

  const acceptConnection = useCallback((fromGhostId) => {
    if (socket.connected) {
      socket.emit('accept_connection', { fromGhostId });
    }
  }, []);

  const sendMessage = useCallback((targetGhostId, content, contentHash, proofHash, destructSeconds, imageData = null) => {
    if (socket.connected) {
      socket.emit('send_message', {
        targetGhostId,
        content,
        contentHash,
        proofHash,
        timestamp: Date.now(),
        destructSeconds,
        imageData,
      });
      return true;
    }
    return false;
  }, []);

  const sendTypingStart = useCallback((targetGhostId) => {
    if (socket.connected) socket.emit('typing_start', { targetGhostId });
  }, []);

  const sendTypingEnd = useCallback((targetGhostId) => {
    if (socket.connected) socket.emit('typing_end', { targetGhostId });
  }, []);

  const { networkStatus } = useGhostStore();

  return {
    isConnected: networkStatus.connected,
    socketId: networkStatus.socketId,
    registerIdentity,
    sendConnectionRequest,
    acceptConnection,
    sendMessage,
    sendTypingStart,
    sendTypingEnd,
  };
}
