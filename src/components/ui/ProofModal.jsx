import { motion, AnimatePresence } from 'framer-motion';

const truncate = (s, n = 24) => (s && s.length > n ? s.slice(0, n) + '…' : s || '—');
const truncateFull = (s) => s ? `${s.slice(0,8)}...${s.slice(-8)}` : '—';

const FieldRow = ({ label, value, mono = true, fullWidth = false, isStatus = false, isGreen = false }) => (
  <div className={`flex ${fullWidth ? 'flex-col gap-1' : 'items-center justify-between'} py-2.5 border-b border-white/5 last:border-0`}>
    <span className="text-xs text-ghost-muted flex-shrink-0">{label}</span>
    {isStatus ? (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-500/10 border border-green-500/20 text-green-400 text-xs font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
        {value}
      </span>
    ) : (
      <span className={`text-xs ${mono ? 'font-mono' : ''} ${isGreen ? 'text-green-400/80' : 'text-ghost-accent'} ${fullWidth ? '' : 'text-right ml-4 truncate max-w-[55%]'}`}>
        {value}
      </span>
    )}
  </div>
);

export default function ProofModal({ proof, onClose }) {
  if (!proof) return null;

  const type = proof.proofType || proof.type || 'PROOF';
  const typeLabel = {
    IDENTITY_PROOF: 'Identity Proof',
    MESSAGE_PROOF: 'Message Proof',
    CONNECTION_PROOF: 'Connection Proof',
    ANONYMOUS_IDENTITY_V1: 'Identity Proof',
    MESSAGE_PROOF_V1: 'Message Proof',
  }[type] || type;

  const typeIcon = {
    IDENTITY_PROOF: '🆔',
    MESSAGE_PROOF: '💬',
    CONNECTION_PROOF: '🔗',
    ANONYMOUS_IDENTITY_V1: '🆔',
    MESSAGE_PROOF_V1: '💬',
  }[type] || '🔐';

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div className="absolute inset-0 bg-black/75 backdrop-blur-md" />

        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ type: 'spring', stiffness: 280, damping: 24 }}
          className="relative glass-card rounded-3xl w-full max-w-md z-10 overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header gradient */}
          <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
          <div className="absolute top-0 left-0 right-0 h-24 pointer-events-none"
            style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(100,140,200,0.08) 0%, transparent 70%)' }} />

          <div className="p-6">
            {/* Header */}
            <div className="flex items-start justify-between mb-5">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-lg bg-green-500/10 border border-green-500/20 flex items-center justify-center">
                    <span className="w-2 h-2 rounded-full bg-green-400 block" />
                  </div>
                  <span className="text-xs font-mono text-green-400/80 tracking-widest uppercase">
                    Midnight Blockchain · Verified
                  </span>
                </div>
                <h3 className="text-base font-semibold text-ghost-text flex items-center gap-2">
                  <span>{typeIcon}</span>
                  <span>{typeLabel}</span>
                </h3>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-ghost-muted hover:text-ghost-text hover:bg-white/10 transition-all text-sm flex-shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Label pill */}
            {proof.label && (
              <div className="mb-4 px-3 py-2 rounded-xl bg-blue-500/5 border border-blue-500/12">
                <p className="text-xs text-blue-400/80">{proof.label}</p>
              </div>
            )}

            {/* Proof fields */}
            <div className="space-y-0">
              <FieldRow label="Status" value="VERIFIED" isStatus />
              <FieldRow label="Network" value={proof.network || 'midnight-testnet'} />
              <FieldRow label="Block Height" value={`#${(proof.blockHeight || 0).toLocaleString()}`} isGreen />
              <FieldRow label="Proof Type" value={typeLabel} mono={false} />

              {(proof.identityHash || proof.hash) && (
                <FieldRow label="Identity / Content Hash" value={truncateFull(proof.identityHash || proof.hash)} />
              )}
              {proof.verificationHash && (
                <FieldRow label="Verification Hash" value={truncateFull(proof.verificationHash)} />
              )}
              {proof.receiptHash && (
                <FieldRow label="Receipt Hash" value={truncateFull(proof.receiptHash)} />
              )}
              {proof.txHash && (
                <FieldRow label="Transaction ID" value={truncateFull(proof.txHash)} />
              )}
              {proof.merkleRoot && (
                <FieldRow label="Merkle Root" value={truncateFull(proof.merkleRoot)} />
              )}
              {proof.commitment && (
                <FieldRow label="Commitment" value={truncateFull(proof.commitment)} />
              )}
              {proof.nullifier && (
                <FieldRow label="Nullifier" value={truncateFull(proof.nullifier)} />
              )}
              <FieldRow label="Timestamp" value={new Date(proof.timestamp).toLocaleString()} mono={false} />
            </div>

            {/* ZK proof explanation */}
            <div className="mt-4 p-3 rounded-xl bg-white/2 border border-white/5">
              <p className="text-xs text-ghost-muted/70 leading-relaxed">
                <span className="text-ghost-muted/90 font-medium">Zero-Knowledge Verified.</span>{' '}
                This proof record cryptographically confirms authenticity without exposing
                any personal data. Only the proof hash is stored on-chain — never identity
                or message content.
              </p>
            </div>

            {/* Block visual indicator */}
            <div className="mt-3 flex items-center gap-2">
              <div className="flex-1 h-px bg-gradient-to-r from-white/5 via-green-500/20 to-white/5" />
              <span className="text-xs font-mono text-ghost-muted/40">
                midnight-testnet · immutable
              </span>
              <div className="flex-1 h-px bg-gradient-to-l from-white/5 via-green-500/20 to-white/5" />
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
