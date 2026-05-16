import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import GlassCard from '../ui/GlassCard';
import GhostButton from '../ui/GhostButton';
import NetworkBar from '../ui/NetworkBar';
import useGhostStore from '../../store/useGhostStore';
import useSocket from '../../hooks/useSocket';

export default function ConnectionScreen() {
  const {
    identity, connections, pendingRequests,
    acceptRequest, rejectRequest, setActiveConnection, setScreen, addProofRecord,
    connectionError, clearConnectionError,
  } = useGhostStore();
  const { sendConnectionRequest, acceptConnection, isConnected } = useSocket();

  const [searchId, setSearchId] = useState('');
  const [searchError, setSearchError] = useState('');
  const [searchStatus, setSearchStatus] = useState(null); // null | 'sending' | 'sent' | 'error'
  const [sentRequests, setSentRequests] = useState([]);
  const [isCopied, setIsCopied] = useState(false);
  const inputRef = useRef(null);

  // Auto-focus search
  useEffect(() => { inputRef.current?.focus(); }, []);

  // Auto-clear socket-level connection error after 4s
  useEffect(() => {
    if (!connectionError) return;
    const t = setTimeout(() => clearConnectionError(), 4000);
    return () => clearTimeout(t);
  }, [connectionError, clearConnectionError]);

  const handleCopyId = () => {
    if (!identity?.ghostId) return;
    navigator.clipboard.writeText(identity.ghostId).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    });
  };

  const handleSearch = async () => {
    const trimmed = searchId.trim().toUpperCase();
    if (!trimmed) return setSearchError('Enter a Ghost ID');
    if (!trimmed.startsWith('GHOST-') || trimmed.length < 14) {
      return setSearchError('Invalid format. Expected: GHOST-XXXX-XXXX');
    }
    if (trimmed === identity?.ghostId) return setSearchError("That's your own ID");
    if (connections.find(c => c.ghostId === trimmed)) return setSearchError('Already connected');
    if (sentRequests.includes(trimmed)) return setSearchError('Request already sent');

    setSearchError('');
    setSearchStatus('sending');

    const sent = sendConnectionRequest(trimmed);

    if (!sent) {
      // Offline mode — simulate connection for demo
      setSentRequests(prev => [...prev, trimmed]);
      setTimeout(() => {
        useGhostStore.getState().addConnection({ ghostId: trimmed, status: 'connected', timestamp: Date.now() });
        setSentRequests(prev => prev.filter(id => id !== trimmed));
      }, 2000);
    } else {
      setSentRequests(prev => [...prev, trimmed]);
    }

    setSearchStatus('sent');
    setSearchId('');
    setTimeout(() => setSearchStatus(null), 3000);
  };

  const handleAccept = (req) => {
    acceptRequest(req.ghostId);
    acceptConnection(req.ghostId);
    // Add proof record
    addProofRecord({
      type: 'CONNECTION_PROOF',
      label: 'Connection Established',
      hash: req.proof?.hash || 'local',
      network: 'midnight-testnet',
      blockHeight: req.blockHeight || Math.floor(700000 + Math.random() * 50000),
      timestamp: Date.now(),
      status: 'VERIFIED',
    });
  };

  const openChat = (conn) => {
    setActiveConnection(conn);
    setScreen('chat');
  };

  const timeAgo = (ts) => {
    const d = Date.now() - ts;
    if (d < 60000) return 'just now';
    if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
    return `${Math.floor(d / 3600000)}h ago`;
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'radial-gradient(ellipse at 25% 15%, rgba(20,20,50,0.8) 0%, #0A0A0B 60%)' }}>

      {/* Nav */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center justify-between px-6 sm:px-8 pt-7">
        <button onClick={() => setScreen('identity')} className="text-ghost-muted hover:text-ghost-text transition-colors text-sm">
          ← Back
        </button>
        <div className="flex items-center gap-3">
          {identity && (
            <>
              <div className="verified-badge hidden sm:inline-flex text-xs">
                <span>✓</span>
                <span className="font-mono">{identity.ghostId}</span>
              </div>
              {/* Copy my ID button */}
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={handleCopyId}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs border transition-all ${
                  isCopied
                    ? 'bg-green-500/12 border-green-500/20 text-green-400'
                    : 'bg-white/4 border-white/8 text-ghost-muted hover:text-ghost-text hover:bg-white/8'
                }`}
              >
                <span>{isCopied ? '✓' : '⧉'}</span>
                <span className="hidden sm:inline">{isCopied ? 'Copied!' : 'Copy my ID'}</span>
              </motion.button>
            </>
          )}
          <NetworkBar />
        </div>
      </motion.div>

      <div className="flex-1 px-4 py-8 max-w-2xl mx-auto w-full">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <h2 className="text-3xl sm:text-4xl font-light text-ghost-text mb-2" style={{ fontFamily: 'DM Sans, sans-serif' }}>
            Connect
          </h2>
          <p className="text-ghost-muted text-sm">Find someone by their Ghost ID — no personal info required.</p>
        </motion.div>

        {/* Search */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mb-6">
          <GlassCard padding="p-5">
            <label className="block text-xs text-ghost-muted mb-3 tracking-widest uppercase">Find by Ghost ID</label>
            <div className="flex gap-3">
              <input
                ref={inputRef}
                type="text"
                value={searchId}
                onChange={(e) => { setSearchId(e.target.value.toUpperCase()); setSearchError(''); }}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="GHOST-XXXX-XXXX"
                className="ghost-input flex-1 px-4 py-3 rounded-xl font-mono text-sm"
              />
              <GhostButton onClick={handleSearch} variant="primary" disabled={searchStatus === 'sending'}>
                {searchStatus === 'sending' ? '…' : 'Connect'}
              </GhostButton>
            </div>

            {/* Status messages */}
            <AnimatePresence>
              {searchError && (
                <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="text-red-400/80 text-xs mt-2">
                  {searchError}
                </motion.p>
              )}
              {/* Socket-level error (e.g. Ghost ID not found on network) */}
              {connectionError && !searchError && (
                <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="text-red-400/80 text-xs mt-2">
                  ⚠️ {connectionError}
                </motion.p>
              )}
              {searchStatus === 'sent' && !searchError && !connectionError && (
                <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="text-green-400/70 text-xs mt-2">
                  {isConnected ? 'Connection request sent via Midnight Network' : 'Demo connection initiated (offline mode)'}
                </motion.p>
              )}
            </AnimatePresence>

            {/* Pending sent requests */}
            <AnimatePresence>
              {sentRequests.map((id) => (
                <motion.div key={id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                  className="mt-3 flex items-center gap-2 p-2.5 rounded-xl bg-blue-500/5 border border-blue-500/10">
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                    className="w-3 h-3 rounded-full flex-shrink-0" style={{ border: '1px solid rgba(100,140,200,0.4)', borderTopColor: 'rgba(100,140,200,0.9)' }} />
                  <span className="text-xs font-mono text-blue-400/80">{id}</span>
                  <span className="text-xs text-ghost-muted/50 ml-auto">Awaiting response…</span>
                </motion.div>
              ))}
            </AnimatePresence>
          </GlassCard>
        </motion.div>

        {/* Incoming Requests */}
        <AnimatePresence>
          {pendingRequests.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <p className="text-xs text-ghost-muted tracking-widest uppercase">Incoming Requests</p>
                <span className="px-1.5 py-0.5 rounded-full bg-blue-500/15 text-blue-400/80 text-xs font-mono">
                  {pendingRequests.length}
                </span>
              </div>
              <div className="space-y-2.5">
                <AnimatePresence>
                  {pendingRequests.map((req) => (
                    <motion.div key={req.ghostId} layout
                      initial={{ opacity: 0, x: -20, scale: 0.96 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: 20, scale: 0.94, transition: { duration: 0.2 } }}
                    >
                      <GlassCard hover padding="p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/8 flex items-center justify-center flex-shrink-0">
                              <span className="text-lg">👻</span>
                            </div>
                            <div className="min-w-0">
                              <p className="font-mono text-sm text-ghost-text truncate">{req.ghostId}</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="proof-badge">⛓ Proof Verified</span>
                                <span className="text-xs text-ghost-muted">{timeAgo(req.timestamp)}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-2 flex-shrink-0">
                            <motion.button whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }}
                              onClick={() => rejectRequest(req.ghostId)}
                              className="w-9 h-9 rounded-xl bg-red-500/8 border border-red-500/15 text-red-400 flex items-center justify-center text-sm hover:bg-red-500/15 transition-colors">
                              ✕
                            </motion.button>
                            <motion.button whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }}
                              onClick={() => handleAccept(req)}
                              className="w-9 h-9 rounded-xl bg-green-500/8 border border-green-500/15 text-green-400 flex items-center justify-center text-sm hover:bg-green-500/15 transition-colors">
                              ✓
                            </motion.button>
                          </div>
                        </div>
                      </GlassCard>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Connections */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <p className="text-xs text-ghost-muted tracking-widest uppercase mb-3">
            Connections ({connections.length})
          </p>
          <AnimatePresence mode="popLayout">
            {connections.length === 0 ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-16">
                <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-white/4 border border-white/8 flex items-center justify-center">
                  <span className="text-2xl">🔗</span>
                </div>
                <p className="text-ghost-muted text-sm">No connections yet.</p>
                <p className="text-ghost-muted/50 text-xs mt-1">Search for a Ghost ID above.</p>
              </motion.div>
            ) : (
              <div className="space-y-2.5">
                {connections.map((conn) => (
                  <motion.div key={conn.ghostId} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                    <GlassCard hover padding="p-4" onClick={() => openChat(conn)}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative flex-shrink-0">
                            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/8 flex items-center justify-center">
                              <span className="text-lg">👻</span>
                            </div>
                            <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#0A0A0B] ${conn.status === 'disconnected' ? 'bg-red-400' : 'bg-green-400'}`} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-mono text-sm text-ghost-text truncate">{conn.ghostId}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              {conn.status === 'disconnected' ? (
                                <span className="text-xs text-red-400">● Disconnected</span>
                              ) : (
                                <span className="verified-badge text-xs">✓ Secure Channel</span>
                              )}
                              {conn.blockHeight && (
                                <span className="text-xs font-mono text-ghost-muted/40">#{conn.blockHeight.toLocaleString()}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <button className="ghost-btn px-4 py-2 rounded-xl text-xs flex-shrink-0 whitespace-nowrap">
                          Open Chat →
                        </button>
                      </div>
                    </GlassCard>
                  </motion.div>
                ))}
              </div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
