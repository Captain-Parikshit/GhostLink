import { motion, AnimatePresence } from 'framer-motion';
import useGhostStore from '../../store/useGhostStore';

export default function NetworkBar() {
  const { connected, blockHeight, socketId } = useGhostStore((s) => s.networkStatus);

  return (
    <div className="flex items-center gap-2">
      <AnimatePresence mode="wait">
        {connected ? (
          <motion.div
            key="online"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-1.5"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-60" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-400" />
            </span>
            <span className="text-xs font-mono tracking-widest text-green-400/80">
              MIDNIGHT · LIVE
            </span>
            {blockHeight && (
              <span className="text-xs font-mono text-ghost-muted/60 hidden sm:inline">
                #{blockHeight.toLocaleString()}
              </span>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="offline"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-1.5"
          >
            <span className="w-2 h-2 rounded-full bg-yellow-500/70" />
            <span className="text-xs font-mono tracking-widest text-yellow-500/70">
              CONNECTING...
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
