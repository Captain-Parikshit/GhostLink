import { motion } from 'framer-motion';
import { forwardRef } from 'react';

const GlassCard = forwardRef(({
  children,
  className = '',
  hover = false,
  glow = false,
  layoutId,
  onClick,
  padding = 'p-6',
  rounded = 'rounded-2xl',
}, ref) => {
  return (
    <motion.div
      ref={ref}
      layoutId={layoutId}
      onClick={onClick}
      className={`
        glass-card ${rounded} ${padding}
        ${hover ? 'glass-card-hover cursor-pointer' : ''}
        ${glow ? 'shadow-ghost' : ''}
        ${className}
      `}
      style={{
        ...(glow && {
          boxShadow: '0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.06), 0 0 60px rgba(200,200,210,0.04)',
        }),
      }}
    >
      {children}
    </motion.div>
  );
});

GlassCard.displayName = 'GlassCard';
export default GlassCard;
