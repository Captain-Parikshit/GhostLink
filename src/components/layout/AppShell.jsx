import { AnimatePresence, motion } from 'framer-motion';
import { lazy, Suspense, useEffect } from 'react';
import useGhostStore from '../../store/useGhostStore';

const LandingScreen = lazy(() => import('../screens/LandingScreen'));
const IdentityScreen = lazy(() => import('../screens/IdentityScreen'));
const ConnectionScreen = lazy(() => import('../screens/ConnectionScreen'));
const ChatScreen = lazy(() => import('../screens/ChatScreen'));
const VerificationScreen = lazy(() => import('../screens/VerificationScreen'));

const screenMap = {
  landing: LandingScreen,
  identity: IdentityScreen,
  connection: ConnectionScreen,
  chat: ChatScreen,
  verification: VerificationScreen,
};

const pageVariants = {
  initial: { opacity: 0, filter: 'blur(8px)', scale: 0.99 },
  animate: {
    opacity: 1,
    filter: 'blur(0px)',
    scale: 1,
    transition: { duration: 0.4, ease: [0.25, 0.1, 0.25, 1] },
  },
  exit: {
    opacity: 0,
    filter: 'blur(4px)',
    scale: 1.005,
    transition: { duration: 0.25, ease: [0.25, 0.1, 0.25, 1] },
  },
};

function LoadingFallback() {
  return (
    <div className="min-h-screen bg-ghost-black flex items-center justify-center">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
        className="w-8 h-8 border border-white/10 border-t-ghost-accent/60 rounded-full"
      />
    </div>
  );
}

export default function AppShell() {
  const { 
    screen, identity, isExpired, isDemoMode, 
    setTimeLeft, setIsExpired, clearIdentity 
  } = useGhostStore();
  const Screen = screenMap[screen] || LandingScreen;

  // Global Identity Monitor
  useEffect(() => {
    if (!identity || !identity.expiresAt || isExpired) {
      if (!identity) setTimeLeft(null);
      return;
    }

    const updateTimer = () => {
      if (isDemoMode) {
        setTimeLeft(1800000); // Fixed 30m for demo
        return;
      }
      
      const remaining = identity.expiresAt - Date.now();
      if (remaining <= 0) {
        setTimeLeft(0);
        setIsExpired(true);
        // Dissolve session after grace period
        setTimeout(() => clearIdentity(), 5000);
      } else {
        setTimeLeft(remaining);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [identity, isDemoMode, isExpired, setTimeLeft, setIsExpired, clearIdentity]);

  return (
    <div className="min-h-screen w-full bg-ghost-black overflow-hidden relative">
      <AnimatePresence mode="wait">
        <motion.div
          key={screen}
          variants={pageVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          className="w-full"
        >
          <Suspense fallback={<LoadingFallback />}>
            <Screen />
          </Suspense>
        </motion.div>
      </AnimatePresence>

      {/* Global Expiration Overlay */}
      <AnimatePresence>
        {isExpired && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-xl"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center p-8"
            >
              <div className="text-6xl mb-6 opacity-50 grayscale animate-pulse">👻</div>
              <h2 className="text-3xl font-light text-red-400 mb-4 tracking-tight">Identity Expired</h2>
              <p className="text-ghost-muted max-w-xs mx-auto leading-relaxed">
                Your ephemeral privacy session has terminated. <br/>
                All cryptographic keys and message history have been destroyed.
              </p>
              <div className="mt-8 flex justify-center gap-2">
                <div className="w-1 h-1 rounded-full bg-red-500/50 animate-ping" />
                <div className="w-1 h-1 rounded-full bg-red-500/50 animate-ping delay-75" />
                <div className="w-1 h-1 rounded-full bg-red-500/50 animate-ping delay-150" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
