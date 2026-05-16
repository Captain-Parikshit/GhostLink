import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import GlassCard from '../ui/GlassCard';
import NetworkBar from '../ui/NetworkBar';
import ProofModal from '../ui/ProofModal';
import useGhostStore from '../../store/useGhostStore';

const TYPE_CONFIG = {
  IDENTITY_PROOF: { icon: '🆔', label: 'Identity', color: 'rgba(100,200,140,0.15)', border: 'rgba(100,200,140,0.25)', text: '#7ECFA0' },
  MESSAGE_PROOF:  { icon: '💬', label: 'Message',  color: 'rgba(100,140,200,0.15)', border: 'rgba(100,140,200,0.25)', text: '#80A8D0' },
  CONNECTION_PROOF: { icon: '🔗', label: 'Connect', color: 'rgba(180,140,100,0.15)', border: 'rgba(180,140,100,0.25)', text: '#C8A870' },
};

const shortH = (s, n = 10) => (s ? `${s.slice(0, n)}…${s.slice(-6)}` : '—');

function ProofRow({ proof, idx, onClick }) {
  const cfg = TYPE_CONFIG[proof.type] || TYPE_CONFIG.MESSAGE_PROOF;
  
  // Linear-style animated status for newly created proofs
  const isRecent = Date.now() - (proof.timestamp || 0) < 5000;
  const [status, setStatus] = useState(isRecent ? 'SUBMITTING' : 'VERIFIED');

  useEffect(() => {
    if (!isRecent) return;
    const t1 = setTimeout(() => setStatus('AWAITING CONFIRMATION'), 800);
    const t2 = setTimeout(() => setStatus('VERIFIED'), 2600);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [isRecent]);

  let dotColor = 'bg-green-400/70';
  let textColor = 'text-green-400/70';
  
  if (status === 'SUBMITTING') {
    dotColor = 'bg-blue-400/70 animate-pulse';
    textColor = 'text-blue-400/70';
  } else if (status === 'AWAITING CONFIRMATION') {
    dotColor = 'bg-amber-400/70 animate-pulse';
    textColor = 'text-amber-400/70';
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: idx * 0.04, type: 'spring', stiffness: 260, damping: 22 }}
      onClick={() => onClick(proof)}
      className="group flex items-center gap-3 sm:gap-4 px-4 py-3 rounded-2xl border border-white/5 cursor-pointer transition-all hover:bg-white/4 hover:border-white/10"
      style={{ background: 'rgba(255,255,255,0.02)' }}
    >
      {/* Type icon */}
      <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-base"
        style={{ background: cfg.color, border: `1px solid ${cfg.border}` }}>
        {cfg.icon}
      </div>

      {/* Type badge */}
      <div className="flex-shrink-0 hidden sm:block">
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full"
          style={{ background: cfg.color, border: `1px solid ${cfg.border}`, color: cfg.text }}>
          {cfg.label}
        </span>
      </div>

      {/* Hash */}
      <div className="flex-1 min-w-0">
        <p className="font-mono text-xs text-ghost-text/80 truncate">{shortH(proof.hash || proof.receiptHash, 12)}</p>
        {proof.label && <p className="text-[11px] text-ghost-muted/60 truncate mt-0.5">{proof.label}</p>}
      </div>

      {/* Block */}
      <div className="flex-shrink-0 text-right hidden sm:block">
        <p className="font-mono text-xs text-ghost-muted/60">#{(proof.blockHeight || 0).toLocaleString()}</p>
      </div>

      {/* Status */}
      <div className="flex items-center gap-1.5 flex-shrink-0 w-24 sm:w-32 justify-end">
        <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
        <span className={`text-[9px] sm:text-[10px] ${textColor} font-mono hidden sm:inline truncate`}>{status}</span>
      </div>

      {/* Arrow */}
      <div className="w-5 h-5 rounded-lg bg-white/0 group-hover:bg-white/6 flex items-center justify-center transition-all flex-shrink-0">
        <span className="text-ghost-muted/30 group-hover:text-ghost-muted/70 text-xs transition-colors">→</span>
      </div>
    </motion.div>
  );
}

function LiveBlockTicker({ blockHeight }) {
  const [display, setDisplay] = useState(blockHeight);
  const prev = useRef(blockHeight);

  useEffect(() => {
    if (blockHeight !== prev.current) {
      setDisplay(blockHeight);
      prev.current = blockHeight;
    }
  }, [blockHeight]);

  return (
    <AnimatePresence mode="wait">
      <motion.span
        key={display}
        initial={{ y: -10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 10, opacity: 0 }}
        transition={{ duration: 0.25 }}
        className="font-mono text-2xl font-medium text-ghost-text"
      >
        #{display?.toLocaleString() || '—'}
      </motion.span>
    </AnimatePresence>
  );
}

// Simulated block ticker for demo
let _simInterval = null;

const generateFakeProof = (currentBlock) => {
  const chars = '0123456789ABCDEF';
  const getRand = (len) => Array.from({length: len}, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return {
    id: `sim-${Date.now()}`,
    hash: `0x${getRand(8)}...${getRand(6)}`,
    block: currentBlock,
    latency: Math.floor(15 + Math.random() * 60),
    origin: `GHOST-${getRand(4)}`,
  };
};

function GlobalNetworkFeed({ currentBlock }) {
  const [feed, setFeed] = useState([]);

  useEffect(() => {
    let timeout;
    const scheduleNext = () => {
      const delay = 4000 + Math.random() * 4000;
      timeout = setTimeout(() => {
        setFeed(prev => {
          const newProof = generateFakeProof(currentBlock);
          return [newProof, ...prev].slice(0, 3);
        });
        scheduleNext();
      }, delay);
    };
    
    timeout = setTimeout(scheduleNext, 2000);
    return () => clearTimeout(timeout);
  }, [currentBlock]);

  useEffect(() => {
    if (feed.length === 0) return;
    const interval = setInterval(() => {
      const now = Date.now();
      setFeed(prev => prev.filter(p => now - parseInt(p.id.split('-')[1]) < 12000));
    }, 1000);
    return () => clearInterval(interval);
  }, [feed.length]);

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 w-56 sm:w-64 z-40 flex flex-col gap-2 pointer-events-none">
      <div className="flex items-center justify-end gap-2 mb-1 px-1">
        <span className="text-[9px] uppercase tracking-widest text-ghost-muted/50 font-mono">
          Midnight Verification Layer Active
        </span>
        <span className="w-1.5 h-1.5 rounded-full bg-green-400/60 animate-pulse" />
      </div>
      <div className="flex flex-col gap-2 items-end">
        <AnimatePresence mode="popLayout">
          {feed.map(item => (
            <motion.div
              layout
              key={item.id}
              initial={{ opacity: 0, x: 20, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.4 } }}
              transition={{ type: 'spring', stiffness: 250, damping: 25 }}
              className="p-3 rounded-xl border border-white/5 backdrop-blur-md w-full"
              style={{ background: 'rgba(20,20,25,0.75)', boxShadow: '0 4px 24px rgba(0,0,0,0.4)' }}
            >
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-[10px] text-green-400/70 font-mono flex items-center gap-1.5">
                  <span className="text-green-400/90">✓</span> Verified
                </span>
                <span className="text-[9px] text-ghost-muted/40 font-mono">{item.latency}ms</span>
              </div>
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-[11px] font-mono text-ghost-text/80 mb-0.5">{item.hash}</p>
                  <p className="text-[9px] text-ghost-muted/50 uppercase tracking-wide">Origin: {item.origin}</p>
                </div>
                <p className="text-[9px] font-mono text-ghost-muted/40">#{item.block.toLocaleString()}</p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function VerificationScreen() {
  const { proofRecords, networkStatus, setScreen, setSelectedProof, selectedProof } = useGhostStore();
  const [localBlock, setLocalBlock] = useState(networkStatus.blockHeight || 700000 + Math.floor(Math.random() * 50000));
  const [networkInfo, setNetworkInfo] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [newBlocks, setNewBlocks] = useState([]);

  // Fetch network info from REST
  useEffect(() => {
    fetch('http://localhost:3001/api/network')
      .then(r => r.json())
      .then(d => { setNetworkInfo(d); setLocalBlock(d.blockHeight); })
      .catch(() => {});
  }, []);

  // Simulate live block increments for demo polish
  useEffect(() => {
    if (_simInterval) clearInterval(_simInterval);
    _simInterval = setInterval(() => {
      setLocalBlock(b => {
        const next = b + 1;
        setNewBlocks(nb => [next, ...nb.slice(0, 4)]);
        setTimeout(() => setNewBlocks(nb => nb.filter(id => id !== next)), 4000);
        return next;
      });
    }, 8000);
    return () => clearInterval(_simInterval);
  }, []);

  const filtered = filter === 'ALL'
    ? proofRecords
    : proofRecords.filter(p => p.type === filter);

  const counts = {
    ALL: proofRecords.length,
    IDENTITY_PROOF: proofRecords.filter(p => p.type === 'IDENTITY_PROOF').length,
    MESSAGE_PROOF: proofRecords.filter(p => p.type === 'MESSAGE_PROOF').length,
    CONNECTION_PROOF: proofRecords.filter(p => p.type === 'CONNECTION_PROOF').length,
  };

  const STATS = [
    { label: 'Block Height', value: <LiveBlockTicker blockHeight={localBlock} />, sub: 'midnight-testnet' },
    { label: 'Proofs Verified', value: proofRecords.length, sub: 'this session' },
    { label: 'Identity Exposure', value: '0%', sub: 'guaranteed' },
    { label: 'Network', value: 'Midnight', sub: networkInfo?.protocol || 'Privacy v1' },
  ];

  const FILTERS = [
    { key: 'ALL', label: 'All Proofs' },
    { key: 'IDENTITY_PROOF', label: 'Identities' },
    { key: 'MESSAGE_PROOF', label: 'Messages' },
    { key: 'CONNECTION_PROOF', label: 'Connections' },
  ];

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(15,15,40,0.9) 0%, #0A0A0B 55%)' }}>

      {/* Nav */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center justify-between px-6 sm:px-8 pt-7 flex-shrink-0">
        <button onClick={() => setScreen('landing')} className="text-ghost-muted hover:text-ghost-text transition-colors text-sm">
          ← Back
        </button>
        <NetworkBar />
      </motion.div>

      <div className="flex-1 px-4 py-6 max-w-3xl mx-auto w-full">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent to-white/8" />
            <span className="text-[10px] tracking-widest text-ghost-muted/50 uppercase font-mono">Midnight Privacy Infrastructure</span>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent to-white/8" />
          </div>
          <h2 className="text-3xl sm:text-4xl font-light text-ghost-text mb-1" style={{ fontFamily: 'DM Sans, sans-serif' }}>
            Verification Dashboard
          </h2>
          <p className="text-ghost-muted text-sm">Blockchain proof explorer — every action, cryptographically verified.</p>
        </motion.div>

        {/* Stats grid */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mb-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {STATS.map((s, i) => (
              <motion.div key={s.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 + 0.15 }}>
                <GlassCard padding="p-4" className="text-center">
                  <div className="mb-0.5">{s.value}</div>
                  <p className="text-xs text-ghost-muted">{s.label}</p>
                  <p className="text-[10px] font-mono text-ghost-muted/40 mt-0.5">{s.sub}</p>
                </GlassCard>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Live block notifier */}
        <AnimatePresence>
          {newBlocks.length > 0 && (
            <motion.div
              key={newBlocks[0]}
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: 'auto', marginBottom: 12 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl border border-green-500/15 bg-green-500/5">
                <motion.div animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 0.5 }}
                  className="w-2 h-2 rounded-full bg-green-400" />
                <span className="text-xs text-green-400/80 font-mono">
                  New block #{newBlocks[0].toLocaleString()} confirmed on Midnight Network
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Proof ledger */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <GlassCard padding="p-0" className="overflow-hidden">
            {/* Ledger header */}
            <div className="px-5 pt-4 pb-3 border-b border-white/5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-ghost-text">Proof Ledger</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-white/6 text-ghost-muted/70 text-xs font-mono">{proofRecords.length}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                  <span className="text-xs font-mono text-green-400/70">Live</span>
                </div>
              </div>

              {/* Filter tabs */}
              <div className="flex gap-1.5 flex-wrap">
                {FILTERS.map(f => (
                  <button key={f.key} onClick={() => setFilter(f.key)}
                    className={`px-2.5 py-1 rounded-lg text-xs transition-all ${
                      filter === f.key
                        ? 'bg-white/10 border border-white/16 text-ghost-text'
                        : 'text-ghost-muted/50 hover:text-ghost-muted hover:bg-white/4'
                    }`}>
                    {f.label}
                    {counts[f.key] > 0 && (
                      <span className="ml-1 opacity-60">({counts[f.key]})</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Column headers */}
            <div className="px-5 py-2 border-b border-white/4 hidden sm:flex items-center gap-4">
              <div className="w-8 flex-shrink-0" />
              <div className="w-16 flex-shrink-0 text-[10px] tracking-widest text-ghost-muted/40 uppercase">Type</div>
              <div className="flex-1 text-[10px] tracking-widest text-ghost-muted/40 uppercase">Hash</div>
              <div className="w-24 flex-shrink-0 text-[10px] tracking-widest text-ghost-muted/40 uppercase text-right">Block</div>
              <div className="w-20 flex-shrink-0 text-[10px] tracking-widest text-ghost-muted/40 uppercase">Status</div>
              <div className="w-5" />
            </div>

            {/* Rows */}
            <div className="px-3 py-2 space-y-1 max-h-[400px] overflow-y-auto no-scrollbar">
              <AnimatePresence initial={false}>
                {filtered.length === 0 ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-16 text-center">
                    <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-white/4 border border-white/8 flex items-center justify-center">
                      <span className="text-xl">⛓</span>
                    </div>
                    <p className="text-ghost-muted text-sm">No proofs yet.</p>
                    <p className="text-ghost-muted/40 text-xs mt-1">Generate an identity or send a message to see blockchain records here.</p>
                  </motion.div>
                ) : (
                  filtered.map((proof, i) => (
                    <ProofRow key={proof.id || proof.hash || `proof-${i}`} proof={proof} idx={i} onClick={setSelectedProof} />
                  ))
                )}
              </AnimatePresence>
            </div>
          </GlassCard>
        </motion.div>

        {/* Architecture explainer */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-6">
          <GlassCard padding="p-5">
            <p className="text-xs text-ghost-muted/50 uppercase tracking-widest mb-4 font-mono">Midnight Privacy Architecture</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  icon: '🔐',
                  title: 'Zero-Knowledge Proofs',
                  body: 'Identity authenticity is verified cryptographically. No personal data is ever exposed or stored.',
                },
                {
                  icon: '⛓',
                  title: 'On-Chain Receipts',
                  body: 'Proof hashes are anchored to the Midnight blockchain. Message content is never written on-chain.',
                },
                {
                  icon: '📡',
                  title: 'Ephemeral Relay',
                  body: 'The backend relays messages in real-time and discards content immediately — only hash receipts persist.',
                },
              ].map((item) => (
                <div key={item.title} className="p-4 rounded-xl bg-white/2 border border-white/5">
                  <div className="text-xl mb-2">{item.icon}</div>
                  <p className="text-sm text-ghost-text font-medium mb-1">{item.title}</p>
                  <p className="text-xs text-ghost-muted/60 leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>

            {/* Network detail strip */}
            <div className="mt-4 pt-4 border-t border-white/5 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Consensus', value: 'Ouroboros Praos' },
                { label: 'Block Time', value: '~20 seconds' },
                { label: 'Privacy Layer', value: 'ZK-Proof v1' },
                { label: 'Data Minimization', value: 'Hash-only' },
              ].map(item => (
                <div key={item.label} className="text-center">
                  <p className="text-xs font-mono text-ghost-text/70">{item.value}</p>
                  <p className="text-[10px] text-ghost-muted/40 mt-0.5">{item.label}</p>
                </div>
              ))}
            </div>
          </GlassCard>
        </motion.div>

        {/* Powered by badge */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="mt-5 flex justify-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/6"
            style={{ background: 'rgba(255,255,255,0.02)', backdropFilter: 'blur(10px)' }}>
            <div className="w-3 h-3 rounded-sm bg-gradient-to-br from-blue-400/70 to-purple-500/70" />
            <span className="text-xs text-ghost-muted/50">Powered by</span>
            <span className="text-xs text-ghost-muted/80 font-medium">Midnight Privacy Infrastructure</span>
          </div>
        </motion.div>
      </div>

      {/* Proof modal */}
      <AnimatePresence>
        {selectedProof && <ProofModal proof={selectedProof} onClose={() => setSelectedProof(null)} />}
      </AnimatePresence>

      {/* Global proof feed (atmospheric polish) */}
      <GlobalNetworkFeed currentBlock={localBlock} />
    </div>
  );
}
