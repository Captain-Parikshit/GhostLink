import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import NetworkBar from '../ui/NetworkBar';
import ProofModal from '../ui/ProofModal';
import useGhostStore from '../../store/useGhostStore';
import useSocket from '../../hooks/useSocket';
import { generateMessageProof, shortHash } from '../../utils/crypto';

const DESTRUCT_OPTIONS = [
  { label: '10s', value: 10 },
  { label: '30s', value: 30 },
  { label: '2m', value: 120 },
  { label: '5m', value: 300 },
  { label: '∞', value: null },
];

/* ─── Self-destruct countdown ring ─────────────────────────────────── */
function SelfDestructTimer({ destructAt, onExpire }) {
  const [remaining, setRemaining] = useState(null);
  const onExpireRef = useRef(onExpire);
  useEffect(() => { onExpireRef.current = onExpire; }, [onExpire]);

  useEffect(() => {
    if (!destructAt) return;
    const tick = () => {
      const r = Math.max(0, destructAt - Date.now());
      setRemaining(r);
      if (r <= 0) onExpireRef.current?.();
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [destructAt]);
  if (!destructAt || remaining === null) return null;
  const s = Math.ceil(remaining / 1000);
  const color = s <= 5 ? '#f87171' : s <= 15 ? '#fb923c' : '#60a5fa';
  return (
    <span style={{ fontSize: 10, fontFamily: 'monospace', color }}>{s}s</span>
  );
}

/* ─── Attachment menu with real image upload ────────────────────────── */
function MediaAttachMenu({ onClose, onImage }) {
  const fileRef = useRef(null);

  const handleImageClick = () => {
    fileRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      onImage(ev.target.result); // base64 data URL
      onClose();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: 8 }}
      style={{
        position: 'absolute', bottom: '100%', left: 0, marginBottom: 8,
        width: 220, zIndex: 40,
        background: 'rgba(20,20,26,0.96)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 16,
        padding: 8,
        backdropFilter: 'blur(24px)',
        boxShadow: '0 16px 48px rgba(0,0,0,0.6)',
      }}
    >
      <p style={{ fontSize: 10, color: 'rgba(180,180,190,0.5)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '6px 12px 4px' }}>Attach</p>

      {/* Image — real */}
      <button
        onClick={handleImageClick}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 10,
          padding: '8px 12px', borderRadius: 12, cursor: 'pointer',
          background: 'transparent', border: 'none', textAlign: 'left',
          transition: 'background 0.2s',
        }}
        onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
      >
        <span>🖼️</span>
        <div>
          <p style={{ fontSize: 13, color: '#E8E8EA', margin: 0 }}>Image</p>
          <p style={{ fontSize: 11, color: 'rgba(180,180,190,0.5)', margin: 0 }}>JPEG, PNG, WebP, GIF</p>
        </div>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileChange} />
      </button>

      {/* Document — soon */}
      {[{ icon: '📄', label: 'Document', sub: 'PDF, TXT, MD' },
        { icon: '🎤', label: 'Voice Note', sub: 'Encrypted audio' }].map(o => (
        <button key={o.label}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 10,
            padding: '8px 12px', borderRadius: 12, cursor: 'not-allowed', opacity: 0.5,
            background: 'transparent', border: 'none', textAlign: 'left',
          }}
        >
          <span>{o.icon}</span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <p style={{ fontSize: 13, color: '#E8E8EA', margin: 0 }}>{o.label}</p>
              <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 99, border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(180,180,190,0.5)' }}>Soon</span>
            </div>
            <p style={{ fontSize: 11, color: 'rgba(180,180,190,0.5)', margin: 0 }}>{o.sub}</p>
          </div>
        </button>
      ))}

      <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', margin: '4px 0', padding: '8px 12px 4px' }}>
        <p style={{ fontSize: 11, color: 'rgba(180,180,190,0.4)', lineHeight: 1.5 }}>Images are relayed end-to-end and never stored.</p>
      </div>
    </motion.div>
  );
}

/* ─── Message bubble ────────────────────────────────────────────────── */
function MessageBubble({ msg, isMe, ghostMode, onExpire, onProofClick }) {
  const [decrypting, setDecrypting] = useState(msg.isDecrypting);
  useEffect(() => {
    if (decrypting) {
      const timer = setTimeout(() => setDecrypting(false), 600 + Math.random() * 400);
      return () => clearTimeout(timer);
    }
  }, [decrypting]);
  const sentStyle = {
    background: 'rgba(90, 120, 200, 0.22)',
    border: '1px solid rgba(100, 140, 220, 0.35)',
    borderRadius: '18px 18px 4px 18px',
    padding: '10px 14px',
    position: 'relative',
    maxWidth: '100%',
  };
  const recvStyle = {
    background: 'rgba(255, 255, 255, 0.09)',
    border: '1px solid rgba(255, 255, 255, 0.14)',
    borderRadius: '18px 18px 18px 4px',
    padding: '10px 14px',
    position: 'relative',
    maxWidth: '100%',
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      style={{ display: 'flex', justifyContent: isMe ? 'flex-end' : 'flex-start' }}
    >
      <div style={{ maxWidth: '75%', display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start', gap: 4 }}>
        {/* Bubble */}
        <div style={isMe ? sentStyle : recvStyle}>
          {/* Ghost blur overlay */}
          {ghostMode && (
            <div style={{
              position: 'absolute', inset: 0, borderRadius: 'inherit',
              backdropFilter: 'blur(12px)', background: 'rgba(0,0,0,0.25)',
              zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12 }}>👻 Hidden</span>
            </div>
          )}

          {msg.expired ? (
            <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)', fontStyle: 'italic', margin: 0 }}>Message self-destructed</p>
          ) : decrypting ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '2px 4px' }}>
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                style={{ width: 12, height: 12, borderRadius: '50%', border: '1.5px solid rgba(192,132,252,0.3)', borderTopColor: '#c084fc' }} />
              <span style={{ fontSize: 12, color: '#c084fc', fontFamily: 'monospace', letterSpacing: '0.05em' }}>DECRYPTING...</span>
            </div>
          ) : msg.imageData ? (
            /* Image message */
            <img
              src={msg.imageData}
              alt="shared"
              style={{ maxWidth: 260, maxHeight: 200, borderRadius: 10, display: 'block', objectFit: 'cover' }}
            />
          ) : (
            /* Text message */
            <p style={{ fontSize: 14, color: '#E8E8EA', lineHeight: 1.55, margin: 0, wordBreak: 'break-word' }}>
              {msg.content}
            </p>
          )}
        </div>

        {/* Meta row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexDirection: isMe ? 'row-reverse' : 'row', paddingInline: 2 }}>
          <span style={{ fontSize: 10, color: 'rgba(180,180,190,0.4)', fontFamily: 'monospace' }}>
            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          {msg.destructAt && !msg.expired && (
            <SelfDestructTimer destructAt={msg.destructAt} onExpire={onExpire} />
          )}
          {msg.proof && (
            <button
              onClick={onProofClick}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 4,
                padding: '2px 7px', borderRadius: 10,
                background: 'rgba(100,140,200,0.1)', border: '1px solid rgba(100,140,200,0.2)',
                color: '#80A8D0', fontSize: 10, cursor: 'pointer', fontFamily: 'monospace',
                letterSpacing: '0.04em',
              }}
            >
              ⛓ {shortHash(msg.proof.hash, 6)}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/* ─── Privacy Guardian AI Scanner ───────────────────────────────────────── */
function scanForSensitiveData(text) {
  const patterns = [
    { type: 'Credit Card', regex: /\b(?:\d[ -]*?){13,16}\b/ },
    { type: 'SSN', regex: /\b\d{3}[- ]?\d{2}[- ]?\d{4}\b/ },
    { type: 'Email', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/ },
    { type: 'Phone Number', regex: /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/ }
  ];
  for (let p of patterns) {
    if (p.regex.test(text)) return p.type;
  }
  return null;
}

/* ─── Main ChatScreen ───────────────────────────────────────────────── */
export default function ChatScreen() {
  const {
    identity, activeConnection, messages, typingStatus,
    expireMessage, addMessage, addProofRecord,
    setScreen, setSelectedProof, selectedProof,
    networkStatus, setActiveConnection, updateConnectionStatus, removeConnection,
    timeLeft, isExpired, setIsExpired, clearIdentity
  } = useGhostStore();
  const { sendMessage, isConnected, sendTypingStart, sendTypingEnd } = useSocket();

  const [input, setInput] = useState('');
  const [destructTimer, setDestructTimer] = useState(null);
  const [ghostMode, setGhostMode] = useState(false);
  const [showAttach, setShowAttach] = useState(false);
  const [sendState, setSendState] = useState('idle'); // 'idle', 'encrypting', 'sending'
  const [guardianWarning, setGuardianWarning] = useState(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const connectionId = activeConnection?.ghostId;
  const chatMessages = messages[connectionId] || [];

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chatMessages.length]);
  useEffect(() => { inputRef.current?.focus(); }, []);

  // Close attach menu on outside click
  useEffect(() => {
    if (!showAttach) return;
    const handler = (e) => {
      if (!e.target.closest('[data-attach-area]')) setShowAttach(false);
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, [showAttach]);

  // Cleanup typing timeout on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const buildMsg = useCallback(async (text, imageData = null) => {
    const proof = await generateMessageProof(text || '[image]', identity?.ghostId || 'anon');
    const blockHeight = networkStatus?.blockHeight || Math.floor(700000 + Math.random() * 50000);
    return {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      content: text,
      imageData,
      sender: 'me',
      timestamp: Date.now(),
      proof: {
        type: 'MESSAGE_PROOF', label: 'Message Proof Record', status: 'VERIFIED',
        hash: proof.contentHash, receiptHash: proof.proofHash,
        txHash: proof.contentHash + proof.proofHash.slice(0, 16),
        merkleRoot: proof.senderProof, network: 'midnight-testnet', blockHeight,
      },
      destructSeconds: destructTimer,
      destructAt: destructTimer ? Date.now() + destructTimer * 1000 : null,
    };
  }, [identity, destructTimer, networkStatus]);

  const dispatchMsg = useCallback((msg) => {
    addMessage(connectionId, msg);
    addProofRecord({ ...msg.proof, timestamp: msg.timestamp, label: 'Message Sent' });
    sendMessage(connectionId, msg.content || '[image]', msg.proof.hash, msg.proof.receiptHash, msg.destructSeconds, msg.imageData);
  }, [connectionId, addMessage, addProofRecord, sendMessage]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || sendState !== 'idle') return;
    setSendState('encrypting');
    setInput('');
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    sendTypingEnd(connectionId);
    
    await new Promise(r => setTimeout(r, 450)); // Simulated AES encryption delay
    setSendState('sending');
    const msg = await buildMsg(text);
    dispatchMsg(msg);
    setSendState('idle');
  }, [input, sendState, buildMsg, dispatchMsg, sendTypingEnd, connectionId]);

  const handleImage = useCallback(async (dataUrl) => {
    setSendState('encrypting');
    await new Promise(r => setTimeout(r, 600)); // Simulated AES encryption delay for images
    setSendState('sending');
    const msg = await buildMsg('', dataUrl);
    dispatchMsg(msg);
    setSendState('idle');
  }, [buildMsg, dispatchMsg]);

  const handleLeave = useCallback(async () => {
    // Send a final message to let the other user know we're leaving
    const msg = await buildMsg('Ghost has left the conversation.');
    dispatchMsg(msg);

    // Give it a tiny bit to emit, then clear the connection
    setTimeout(() => {
      removeConnection(connectionId);
      setScreen('connection');
    }, 300);
  }, [buildMsg, dispatchMsg, setScreen, connectionId, removeConnection]);

  if (!activeConnection) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0A0A0B' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#6B6B72', marginBottom: 16 }}>No active connection.</p>
          <button onClick={() => setScreen('connection')}
            style={{ padding: '8px 20px', borderRadius: 12, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#E8E8EA', cursor: 'pointer', fontSize: 13 }}>
            Go to Connections
          </button>
        </div>
      </div>
    );
  }

  const isExpiringSoon = timeLeft !== null && timeLeft < 60000 && timeLeft > 0;
  const isAboutToDie = timeLeft !== null && timeLeft < 10000 && timeLeft > 0;

  return (
    <div 
      className={`min-h-screen flex flex-col transition-all duration-1000 ${isExpiringSoon ? 'shadow-[inset_0_0_100px_rgba(255,0,0,0.1)]' : ''}`}
      style={{ 
        background: 'radial-gradient(ellipse at 30% 10%, rgba(30,30,60,0.5) 0%, transparent 50%), radial-gradient(ellipse at 70% 90%, rgba(20,20,45,0.4) 0%, transparent 50%), #0A0A0B',
        filter: isAboutToDie ? `blur(${Math.max(0, (10000 - timeLeft) / 2000)}px)` : 'none'
      }}
    >
      {/* Expiry Warning Glitch */}
      <AnimatePresence>
        {isExpiringSoon && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ 
              opacity: [0.1, 0.3, 0.1, 0.4, 0.2],
              x: isAboutToDie ? [-1, 1, -2, 2, 0] : 0 
            }}
            transition={{ repeat: Infinity, duration: 0.5 }}
            className="fixed inset-0 pointer-events-none z-50 bg-red-500/5 mix-blend-overlay"
          />
        )}
      </AnimatePresence>

      {/* ── Header ── */}
      <motion.div
        initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
        style={{
          flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 20px', borderBottom: '1px solid rgba(255,255,255,0.07)',
          backdropFilter: 'blur(20px)', background: 'rgba(10,10,11,0.85)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={() => setScreen('connection')}
            style={{ color: '#6B6B72', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16 }}>←</button>
          <div style={{ position: 'relative' }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.09)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>👻</div>
            <div style={{ position: 'absolute', bottom: -2, right: -2, width: 10, height: 10, borderRadius: '50%', background: activeConnection?.status === 'disconnected' ? '#f87171' : '#4ade80', border: '2px solid #0A0A0B' }} />
          </div>
          <div>
            <p style={{ fontFamily: 'monospace', fontSize: 13, color: '#E8E8EA', margin: 0, fontWeight: 500 }}>{connectionId}</p>
            {activeConnection?.status === 'disconnected' ? (
              <p style={{ fontSize: 11, color: 'rgba(248,113,113,0.7)', margin: 0 }}>● Peer Disconnected</p>
            ) : (
              <p style={{ fontSize: 11, color: 'rgba(74,222,128,0.7)', margin: 0 }}>● Secure Channel</p>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button onClick={handleLeave}
            style={{ padding: '6px 12px', borderRadius: 12, background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.2)', color: '#f87171', cursor: 'pointer', fontSize: 12 }}>
            Leave
          </button>

          <button onClick={() => { setIsExpired(true); setTimeout(() => clearIdentity(), 5000); }}
            style={{ padding: '6px 12px', borderRadius: 12, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444', cursor: 'pointer', fontSize: 12 }}>
            Expire Identity
          </button>

          <motion.button whileTap={{ scale: 0.92 }} onClick={() => setGhostMode(g => !g)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px',
              borderRadius: 12, border: '1px solid', cursor: 'pointer', fontSize: 12,
              background: ghostMode ? 'rgba(168,85,247,0.15)' : 'rgba(255,255,255,0.05)',
              borderColor: ghostMode ? 'rgba(168,85,247,0.3)' : 'rgba(255,255,255,0.1)',
              color: ghostMode ? '#c084fc' : '#6B6B72',
            }}>
            <span>👻</span>
            <span>{ghostMode ? 'Ghost On' : 'Ghost'}</span>
          </motion.button>

          <motion.button 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setScreen('verification')}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/8 bg-white/4 text-ghost-muted hover:text-ghost-text hover:bg-white/8 transition-all"
            style={{ fontSize: 12 }}
          >
            <span className="text-[14px]">🔗</span>
            <span>Proof Log</span>
          </motion.button>

          <NetworkBar />

          {isExpiringSoon && (
            <motion.div 
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ repeat: Infinity, duration: 1 }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              <span className="text-[10px] font-mono text-red-400 font-bold uppercase tracking-wider">
                {Math.ceil(timeLeft / 1000)}s
              </span>
            </motion.div>
          )}
        </div>
      </motion.div>

      {/* ── Privacy notice ── */}
      <div style={{ flexShrink: 0, margin: '12px 16px 4px', padding: '8px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 12 }}>🔒</span>
        <p style={{ fontSize: 11, color: 'rgba(180,180,190,0.55)', margin: 0 }}>
          Messages are relayed end-to-end and <strong style={{ color: 'rgba(180,180,190,0.8)', fontWeight: 500 }}>never stored</strong>. Only proof hashes are recorded on the Midnight Network.
        </p>
      </div>

      {/* ── Messages ── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <AnimatePresence initial={false}>
          {chatMessages.length === 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ textAlign: 'center', paddingTop: 60 }}>
              <p style={{ color: 'rgba(180,180,190,0.4)', fontSize: 14 }}>No messages yet.</p>
              <p style={{ color: 'rgba(180,180,190,0.25)', fontSize: 12, marginTop: 4 }}>Say hello anonymously.</p>
            </motion.div>
          )}
          {chatMessages.map((msg) => (
            <MessageBubble
              key={msg.id}
              msg={msg}
              isMe={msg.sender === 'me'}
              ghostMode={ghostMode}
              onExpire={() => expireMessage(connectionId, msg.id)}
              onProofClick={() => setSelectedProof(msg.proof)}
            />
          ))}
          {typingStatus[connectionId] && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              style={{ display: 'flex', justifyContent: 'flex-start' }}
            >
              <div style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '18px 18px 18px 4px',
                padding: '12px 16px',
                display: 'flex', gap: 6, alignItems: 'center',
                backdropFilter: 'blur(8px)',
              }}>
                <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.2, delay: 0 }} style={{ width: 6, height: 6, borderRadius: '50%', background: 'rgba(255,255,255,0.6)' }} />
                <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.2, delay: 0.2 }} style={{ width: 6, height: 6, borderRadius: '50%', background: 'rgba(255,255,255,0.6)' }} />
                <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.2, delay: 0.4 }} style={{ width: 6, height: 6, borderRadius: '50%', background: 'rgba(255,255,255,0.6)' }} />
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginLeft: 6, fontStyle: 'italic' }}>
                  {connectionId.substring(0, 8)}... is typing
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>

      {/* ── Input bar ── */}
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        style={{ flexShrink: 0, padding: '12px 16px 16px', borderTop: '1px solid rgba(255,255,255,0.07)', backdropFilter: 'blur(20px)', background: 'rgba(10,10,11,0.88)' }}
      >
        {/* Destruct timer row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 10 }}>
          <span style={{ fontSize: 11, color: 'rgba(180,180,190,0.4)', marginRight: 4 }}>⏱</span>
          {DESTRUCT_OPTIONS.map(opt => (
            <button
              key={String(opt.value)}
              onClick={() => setDestructTimer(opt.value)}
              style={{
                padding: '4px 10px', borderRadius: 8, fontSize: 11, cursor: 'pointer', border: '1px solid',
                background: destructTimer === opt.value ? 'rgba(255,255,255,0.12)' : 'transparent',
                borderColor: destructTimer === opt.value ? 'rgba(255,255,255,0.2)' : 'transparent',
                color: destructTimer === opt.value ? '#E8E8EA' : 'rgba(180,180,190,0.45)',
                transition: 'all 0.15s',
              }}
            >{opt.label}</button>
          ))}
          {destructTimer && (
            <span style={{ fontSize: 11, color: 'rgba(251,146,60,0.7)', marginLeft: 4 }}>
              Self-destructs in {DESTRUCT_OPTIONS.find(o => o.value === destructTimer)?.label}
            </span>
          )}
        </div>

        {/* Guardian AI Toast */}
        <AnimatePresence>
          {guardianWarning && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              style={{
                position: 'absolute', top: -45, left: '50%', transform: 'translateX(-50%)',
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                padding: '6px 14px', borderRadius: 12,
                display: 'flex', alignItems: 'center', gap: 8,
                backdropFilter: 'blur(12px)', zIndex: 50,
                boxShadow: '0 4px 20px rgba(239,68,68,0.2)'
              }}
            >
              <span style={{ fontSize: 12 }}>🛡️</span>
              <span style={{ color: '#fca5a5', fontSize: 12, fontWeight: 500 }}>
                Privacy Guardian: Detected {guardianWarning}. Messages are encrypted, but be careful.
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Input row */}
        {activeConnection?.status === 'disconnected' ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '10px 0' }}>
            <p style={{ color: 'rgba(248,113,113,0.8)', fontSize: 14, marginBottom: 12 }}>The other user has disconnected.</p>
            <button onClick={handleLeave} style={{ padding: '10px 24px', borderRadius: 12, background: 'rgba(248,113,113,0.15)', border: '1px solid rgba(248,113,113,0.3)', color: '#f87171', cursor: 'pointer', fontSize: 14, fontWeight: 500 }}>
              Leave Conversation
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
            {/* Attach */}
            <div data-attach-area="" style={{ position: 'relative', flexShrink: 0 }}>
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={() => setShowAttach(a => !a)}
                style={{
                  width: 40, height: 40, borderRadius: 12,
                  background: showAttach ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', color: showAttach ? '#E8E8EA' : '#6B6B72',
                  transition: 'all 0.15s',
                }}
              >
                <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                </svg>
              </motion.button>
              <AnimatePresence>
                {showAttach && (
                  <MediaAttachMenu
                    onClose={() => setShowAttach(false)}
                    onImage={handleImage}
                  />
                )}
              </AnimatePresence>
            </div>

            {/* Textarea */}
            <textarea
              ref={inputRef}
              value={input}
              disabled={activeConnection?.status === 'disconnected'}
              onChange={e => {
                const val = e.target.value;
                setInput(val);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;

                // Guardian scan
                const scanResult = scanForSensitiveData(val);
                setGuardianWarning(scanResult);

                // Typing indicator logic
                if (val.trim().length > 0) {
                  sendTypingStart(connectionId);
                  if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                  typingTimeoutRef.current = setTimeout(() => {
                    sendTypingEnd(connectionId);
                  }, 2000); // 2 second timeout
                } else {
                  if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                  sendTypingEnd(connectionId);
                }
              }}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); e.target.style.height = 'auto'; } }}
              placeholder="Type a message… (Enter to send)"
              rows={1}
              style={{
                flex: 1, padding: '10px 16px', borderRadius: 16, fontSize: 14,
                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                color: '#E8E8EA', resize: 'none', fontFamily: 'Inter, sans-serif',
                outline: 'none', lineHeight: 1.5, maxHeight: 120, overflowY: 'auto',
                transition: 'border-color 0.2s',
              }}
              onFocus={e => e.target.style.borderColor = 'rgba(200,200,210,0.3)'}
              onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
            />

            {/* Send */}
            <motion.button
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              onClick={handleSend}
              disabled={!input.trim() || sendState !== 'idle' || activeConnection?.status === 'disconnected'}
              style={{
                width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: input.trim() ? 'pointer' : 'not-allowed',
                background: input.trim() ? 'rgba(100,130,200,0.25)' : 'rgba(255,255,255,0.05)',
                border: input.trim() ? '1px solid rgba(100,130,200,0.4)' : '1px solid rgba(255,255,255,0.08)',
                color: input.trim() ? '#a0b8f0' : '#4a4a52',
                transition: 'all 0.15s',
              }}
            >
              {sendState === 'encrypting' ? (
                <span style={{ fontSize: 14 }}>🔒</span>
              ) : sendState === 'sending' ? (
                <motion.div animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                  style={{ width: 16, height: 16, borderRadius: '50%', border: '1.5px solid rgba(255,255,255,0.2)', borderTopColor: 'rgba(255,255,255,0.7)' }} />
              ) : (
                <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                </svg>
              )}
            </motion.button>
          </div>
        )}
      </motion.div>

      {/* ── Proof modal ── */}
      <AnimatePresence>
        {selectedProof && <ProofModal proof={selectedProof} onClose={() => setSelectedProof(null)} />}
      </AnimatePresence>
    </div>
  );
}
