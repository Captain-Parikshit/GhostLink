import { motion } from 'framer-motion';
import { Suspense } from 'react';
import ParticleField from '../three/ParticleField';
import TypewriterText from '../ui/TypewriterText';
import GhostButton from '../ui/GhostButton';
import GlassCard from '../ui/GlassCard';
import NetworkBar from '../ui/NetworkBar';
import useGhostStore from '../../store/useGhostStore';
import useSocket from '../../hooks/useSocket';

const fadeUp = {
  hidden: { opacity: 0, y: 24, filter: 'blur(8px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)' },
};

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.14, delayChildren: 0.3 } },
};

const PILLS = [
  '🔒 Zero Identity Exposure',
  '⛓ Blockchain Verified',
  '💬 Self-Destructing Messages',
  '🕵️ Anonymous by Design',
  '🔐 ZK-Proof Backed',
];

export default function LandingScreen() {
  const setScreen = useGhostStore((s) => s.setScreen);
  useSocket(); // Connect immediately on landing

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col" style={{ background: 'radial-gradient(ellipse at 20% 20%, rgba(20,20,50,0.9) 0%, #0A0A0B 60%)' }}>

      {/* Three.js Background */}
      <div className="absolute inset-0 z-0">
        <Suspense fallback={null}>
          <ParticleField className="w-full h-full" />
        </Suspense>
      </div>

      {/* Subtle ambient gradients */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[400px] rounded-full opacity-40"
          style={{ background: 'radial-gradient(ellipse, rgba(80,80,160,0.15) 0%, transparent 70%)' }} />
        <div className="absolute bottom-1/3 right-1/4 w-80 h-80 rounded-full opacity-30"
          style={{ background: 'radial-gradient(ellipse, rgba(40,60,120,0.12) 0%, transparent 70%)' }} />
      </div>

      {/* Nav */}
      <motion.nav
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.6 }}
        className="relative z-10 flex items-center justify-between px-6 sm:px-10 pt-7"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-white/15 to-white/5 border border-white/10 flex items-center justify-center">
            <span className="text-sm">👻</span>
          </div>
          <span className="font-semibold text-ghost-text tracking-tight text-lg">GhostLink</span>
        </div>
        <NetworkBar />
      </motion.nav>

      {/* Hero */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          variants={stagger}
          initial="hidden"
          animate="show"
          className="text-center max-w-3xl mx-auto"
        >
          {/* Eyebrow — Midnight branding */}
          <motion.div variants={fadeUp} className="flex items-center justify-center gap-3 mb-8">
            <div className="h-px w-10 bg-gradient-to-r from-transparent to-white/15" />
            <span className="text-[11px] tracking-[0.28em] text-ghost-muted/80 font-medium uppercase">
              Privacy Blockchain Infrastructure
            </span>
            <div className="h-px w-10 bg-gradient-to-l from-transparent to-white/15" />
          </motion.div>

          {/* H1 */}
          <motion.h1
            variants={fadeUp}
            className="text-5xl sm:text-7xl md:text-[88px] font-light text-ghost-text mb-3 leading-none tracking-tight"
            style={{ fontFamily: 'DM Sans, sans-serif' }}
          >
            Talk Freely.
          </motion.h1>
          <motion.h1
            variants={fadeUp}
            className="text-5xl sm:text-7xl md:text-[88px] font-light mb-8 leading-none tracking-tight"
            style={{
              fontFamily: 'DM Sans, sans-serif',
              background: 'linear-gradient(135deg, #C8C8D0 0%, #7878A0 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}
          >
            Reveal Nothing.
          </motion.h1>

          {/* Subtitle */}
          <motion.p variants={fadeUp} className="text-ghost-muted text-base sm:text-lg mb-10 max-w-xl mx-auto leading-relaxed">
            <TypewriterText
              text="A Midnight-compatible privacy communication architecture simulation using anchored verification proofs and ephemeral encrypted messaging concepts."
              delay={1000}
              speed={22}
            />
          </motion.p>

          {/* CTAs */}
          <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-3 items-center justify-center mb-12">
            <motion.button
              whileHover={{ scale: 1.03, boxShadow: '0 0 30px rgba(200,200,220,0.08)' }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setScreen('identity')}
              className="ghost-btn ghost-btn-primary px-8 py-4 rounded-2xl text-sm font-semibold tracking-wide"
              style={{ minWidth: '200px' }}
            >
              Enter GhostLink
            </motion.button>
            <button
              onClick={() => setScreen('verification')}
              className="ghost-btn px-6 py-4 rounded-2xl text-sm text-ghost-muted hover:text-ghost-text"
            >
              View Proof Dashboard →
            </button>
          </motion.div>

          {/* Feature pills */}
          <motion.div variants={fadeUp} className="flex flex-wrap items-center justify-center gap-2 mb-10">
            {PILLS.map((item) => (
              <div
                key={item}
                className="glass-card px-3 py-1.5 rounded-full text-xs text-ghost-muted"
              >
                {item}
              </div>
            ))}
          </motion.div>

          {/* Powered by Midnight — premium badge */}
          <motion.div
            variants={fadeUp}
            className="flex items-center justify-center"
          >
            <div
              className="inline-flex items-center gap-3 px-5 py-2.5 rounded-2xl border border-white/8"
              style={{ background: 'rgba(255,255,255,0.025)', backdropFilter: 'blur(12px)' }}
            >
              {/* Midnight logo-inspired mark */}
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-4 rounded-md flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #3a3a6a, #1a1a3a)' }}>
                  <div className="w-2 h-2 rounded-sm bg-gradient-to-br from-blue-400/80 to-purple-500/80" />
                </div>
              </div>
              <div className="h-4 w-px bg-white/10" />
              <span className="text-xs text-ghost-muted/70 tracking-wide">
                Powered by{' '}
                <span className="text-ghost-muted/90 font-medium">Midnight Privacy Infrastructure</span>
              </span>
              <div className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400/60" />
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* Stats Bar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.6, duration: 0.7 }}
        className="relative z-10 px-6 pb-8"
      >
        <GlassCard className="max-w-2xl mx-auto" padding="px-6 sm:px-10 py-4" rounded="rounded-2xl">
          <div className="grid grid-cols-3 divide-x divide-white/6">
            {[
              { label: 'Messages Sent', value: '∞', sub: 'zero stored' },
              { label: 'Network', value: 'Midnight', sub: 'privacy blockchain' },
              { label: 'Identity Exposure', value: '0%', sub: 'guaranteed' },
            ].map((stat) => (
              <div key={stat.label} className="text-center px-3 sm:px-4">
                <p className="text-lg sm:text-xl font-semibold text-ghost-text mb-0.5">{stat.value}</p>
                <p className="text-[11px] text-ghost-muted">{stat.label}</p>
                <p className="text-[10px] text-ghost-muted/50 font-mono">{stat.sub}</p>
              </div>
            ))}
          </div>
        </GlassCard>
      </motion.div>
    </div>
  );
}
