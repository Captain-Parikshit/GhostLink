import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import GlassCard from '../ui/GlassCard';
import GhostButton from '../ui/GhostButton';
import NetworkBar from '../ui/NetworkBar';
import useGhostStore from '../../store/useGhostStore';
import useSocket from '../../hooks/useSocket';
import { generateGhostId, generateIdentityProof, shortHash } from '../../utils/crypto';

const fadeUp = {
  hidden: { opacity: 0, y: 20, filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { type: 'spring', stiffness: 200, damping: 20 } },
};

function HashRow({ label, value }) {
  return (
    <div>
      <p className="text-xs text-ghost-muted mb-1">{label}</p>
      <div className="flex items-center gap-2">
        <p className="hash-text flex-1">{shortHash(value)}</p>
        <div className="w-1.5 h-1.5 rounded-full bg-green-400/50 flex-shrink-0" />
      </div>
    </div>
  );
}

export default function IdentityScreen() {
  const { 
    identity, isGenerating, setIdentity, clearIdentity, 
    setIsGenerating, setScreen, isCopied, setIsCopied, 
    isDemoMode, timeLeft, isExpired, setIsExpired 
  } = useGhostStore();
  const { registerIdentity, isConnected } = useSocket();
  const [phase, setPhase] = useState('idle'); // idle | hashing | registering | done
  const [lifespan, setLifespan] = useState(30);

  const generateIdentity = useCallback(async () => {
    setIsGenerating(true);
    setPhase('hashing');

    await new Promise(r => setTimeout(r, 1400));
    setPhase('registering');

    const ghostId = generateGhostId();
    const proof = await generateIdentityProof(ghostId, lifespan);
    setIdentity(proof);

    await new Promise(r => setTimeout(r, 800));

    // Register with live backend
    registerIdentity(ghostId);

    setIsGenerating(false);
    setPhase('done');
    setIsExpired(false);
  }, [setIdentity, setIsGenerating, registerIdentity, lifespan, setIsExpired]);

  const formatCountdown = (ms) => {
    if (ms === null || ms <= 0) return '00:00';
    const totalSeconds = Math.floor(ms / 1000);
    const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const s = (totalSeconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const isExpiringSoon = timeLeft !== null && timeLeft < 60000 && timeLeft > 0;

  const copyId = () => {
    if (!identity) return;
    navigator.clipboard.writeText(identity.ghostId);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const phaseLabel = {
    idle: '',
    hashing: 'Computing cryptographic commitment…',
    registering: 'Registering on Midnight Network…',
    done: '',
  }[phase];

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'radial-gradient(ellipse at 30% 20%, rgba(20,20,50,0.8) 0%, #0A0A0B 60%)' }}>

      {/* Nav */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex items-center justify-between px-6 sm:px-8 pt-7"
      >
        <button
          onClick={() => setScreen('landing')}
          className="flex items-center gap-2 text-ghost-muted hover:text-ghost-text transition-colors text-sm"
        >
          ← Back
        </button>
        <NetworkBar />
      </motion.div>

      {/* Content */}
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-8"
          >
            <h2 className="text-3xl sm:text-4xl font-light text-ghost-text mb-2" style={{ fontFamily: 'DM Sans, sans-serif' }}>
              Anonymous Identity
            </h2>
            <p className="text-ghost-muted text-sm leading-relaxed">
              Your identity is generated cryptographically — no email, no phone, no traces.
            </p>
          </motion.div>

          {/* Identity Card */}
          <motion.div layout animate={{ opacity: isExpired ? 0.4 : 1, filter: isExpired ? 'blur(4px)' : 'blur(0px)' }}>
            <GlassCard layoutId="identity-card" glow padding="p-6 sm:p-8" className={`mb-4 transition-all duration-1000 ${isExpiringSoon ? 'shadow-[0_0_30px_rgba(255,50,50,0.15)] border-red-500/20' : ''}`}>
              <AnimatePresence mode="wait">

                {/* Empty state */}
                {!identity && !isGenerating && (
                  <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center py-4">
                    <div className="w-20 h-20 mx-auto mb-5 rounded-2xl bg-white/4 border border-white/8 flex items-center justify-center">
                      <span className="text-4xl">👻</span>
                    </div>
                    <h3 className="text-ghost-text font-medium mb-1.5">No Identity Yet</h3>
                    <p className="text-ghost-muted text-sm">Click generate to create your anonymous identity.</p>
                  </motion.div>
                )}

                {/* Generating state */}
                {isGenerating && (
                  <motion.div key="generating" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center py-2">
                    <div className="relative w-20 h-20 mx-auto mb-5">
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                        className="absolute inset-0 rounded-full" style={{ borderTop: '1px solid rgba(200,200,210,0.6)', border: '1px solid transparent' }} />
                      <motion.div animate={{ rotate: -360 }} transition={{ duration: 1.3, repeat: Infinity, ease: 'linear' }}
                        className="absolute inset-2 rounded-full" style={{ borderTop: '1px solid rgba(200,200,210,0.3)', border: '1px solid transparent' }} />
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                        className="absolute inset-4 rounded-full" style={{ borderBottom: '1px solid rgba(100,150,200,0.3)', border: '1px solid transparent' }} />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-2xl">👻</span>
                      </div>
                    </div>
                    <p className="text-ghost-muted text-sm mb-1">{phaseLabel}</p>
                    <p className="text-xs font-mono text-ghost-muted/40">midnight-testnet</p>
                    <div className="mt-4 overflow-hidden h-16">
                      <motion.div
                        animate={{ y: [-60, 60] }}
                        transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                        className="space-y-1"
                      >
                        {Array.from({ length: 8 }).map((_, i) => (
                          <p key={i} className="hash-text text-ghost-muted/25 text-center text-[10px]">
                            {Math.random().toString(36).substring(2, 22)}
                          </p>
                        ))}
                      </motion.div>
                    </div>
                  </motion.div>
                )}

                {/* Identity revealed */}
                {identity && !isGenerating && !isExpired && (
                  <motion.div
                    key="identity"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1, x: isExpiringSoon ? [-1, 1, -1, 1, 0] : 0 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 20, x: { duration: 0.2, repeat: isExpiringSoon ? Infinity : 0, repeatDelay: 2 } }}
                  >
                    {/* Ghost ID */}
                    <div className="text-center mb-6">
                      <div className={`verified-badge inline-flex mb-3 ${isExpiringSoon ? 'text-red-400 border-red-500/20' : ''}`}>
                        <span>✓</span>
                        <span>{isExpiringSoon ? 'Identity Expiring Soon' : 'Verified Anonymous Identity'}</span>
                      </div>
                      <motion.p
                        className={`text-2xl sm:text-3xl font-mono font-medium tracking-widest mb-1 transition-colors duration-1000 ${isExpiringSoon ? 'text-red-400 drop-shadow-[0_0_10px_rgba(255,50,50,0.8)]' : 'text-ghost-text'}`}
                        initial={{ scale: 0.85 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 15 }}
                      >
                        {identity.ghostId}
                      </motion.p>
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: isExpiringSoon ? '#ef4444' : '#10b981' }} />
                        <p className={`text-xs font-mono ${isExpiringSoon ? 'text-red-400' : 'text-green-400/80'}`}>
                          {formatCountdown(timeLeft)} remaining
                        </p>
                      </div>
                    </div>

                    {/* Proof hashes */}
                    <div className="space-y-3 p-4 rounded-xl bg-white/2 border border-white/5 mb-4">
                      <HashRow label="Identity Hash" value={identity.identityHash} />
                      <HashRow label="Verification Hash" value={identity.verificationHash} />
                      <HashRow label="Receipt Hash" value={identity.receiptHash} />
                    </div>

                    {/* Blockchain footer */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-green-400/70" />
                        <span className="text-xs text-ghost-muted">Block #{identity.blockHeight?.toLocaleString()}</span>
                      </div>
                      <span className="font-mono text-xs text-ghost-muted/50">{identity.network}</span>
                    </div>

                    {/* Network registration status */}
                    <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between">
                      {isConnected ? (
                        <span className="text-xs text-green-400/70 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-400/70 inline-block" />
                          Registered on Midnight Network
                        </span>
                      ) : (
                        <span className="text-xs text-yellow-500/60 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-yellow-500/60 inline-block" />
                          Offline — connect to enable messaging
                        </span>
                      )}
                      <div className="proof-badge">⛓ On-Chain</div>
                    </div>
                  </motion.div>
                )}

                {/* Expired state */}
                {isExpired && (
                  <motion.div
                    key="expired"
                    initial={{ opacity: 0, scale: 1.05 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-8"
                  >
                    <div className="text-4xl mb-4 opacity-50 grayscale">👻</div>
                    <h3 className="text-red-400 font-medium mb-2">Identity Expired</h3>
                    <p className="text-ghost-muted text-sm">Your privacy session has been terminated and cryptographic keys destroyed.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </GlassCard>
          </motion.div>

          {/* Actions */}
          <motion.div variants={fadeUp} initial="hidden" animate="show" className="space-y-3">
            {!identity || isExpired ? (
              <>
                <div className="flex justify-center gap-2 mb-6">
                  {[10, 30, 60].map((min) => (
                    <button
                      key={min}
                      onClick={() => setLifespan(min)}
                      className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                        lifespan === min
                          ? 'bg-white/10 text-ghost-text border border-white/20'
                          : 'bg-transparent text-ghost-muted border border-white/5 hover:bg-white/5'
                      }`}
                    >
                      {min}m
                    </button>
                  ))}
                </div>
                <GhostButton onClick={generateIdentity} loading={isGenerating} variant="primary" size="lg" fullWidth>
                  {isGenerating ? 'Generating…' : 'Generate Anonymous Identity'}
                </GhostButton>
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex gap-3">
                  <GhostButton onClick={copyId} variant="default" fullWidth>
                    {isCopied ? '✓ Copied!' : '⧉ Copy Ghost ID'}
                  </GhostButton>
                  <GhostButton onClick={generateIdentity} variant="ghost" fullWidth>
                    ↻ Regenerate
                  </GhostButton>
                </div>
                <GhostButton onClick={() => setScreen('connection')} variant="primary" size="lg" fullWidth>
                  Connect with Someone →
                </GhostButton>
                <GhostButton onClick={() => { setIsExpired(true); setTimeout(() => clearIdentity(), 5000); }} variant="danger" fullWidth>
                  Force Expire Identity (Demo)
                </GhostButton>
              </div>
            )}
          </motion.div>

          {/* Privacy note */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-6 text-center">
            <p className="text-xs text-ghost-muted/50 leading-relaxed max-w-sm mx-auto">
              Identity authenticity can be verified without exposing personal information.
              Only cryptographic proofs are stored on the Midnight network.
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
