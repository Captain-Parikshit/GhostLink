import { motion } from 'framer-motion';

export default function GhostButton({
  children,
  onClick,
  variant = 'default', // default | primary | danger | ghost
  size = 'md', // sm | md | lg
  disabled = false,
  loading = false,
  className = '',
  icon = null,
  fullWidth = false,
}) {
  const sizes = {
    sm: 'px-4 py-2 text-sm rounded-xl',
    md: 'px-6 py-3 text-sm rounded-xl',
    lg: 'px-8 py-4 text-base rounded-2xl',
  };

  const variants = {
    default: 'ghost-btn',
    primary: 'ghost-btn ghost-btn-primary',
    danger: 'ghost-btn !border-red-500/20 !text-red-400 hover:!bg-red-500/10',
    ghost: 'ghost-btn !bg-transparent !border-transparent hover:!bg-white/5',
  };

  return (
    <motion.button
      whileHover={{ scale: disabled ? 1 : 1.02 }}
      whileTap={{ scale: disabled ? 1 : 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      onClick={!disabled && !loading ? onClick : undefined}
      disabled={disabled || loading}
      className={`
        ${variants[variant]} ${sizes[size]}
        ${fullWidth ? 'w-full' : ''}
        inline-flex items-center justify-center gap-2
        font-medium tracking-wide
        disabled:opacity-40 disabled:cursor-not-allowed
        ${className}
      `}
    >
      {loading ? (
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="w-4 h-4 border border-ghost-accent/40 border-t-ghost-accent rounded-full"
        />
      ) : icon}
      {children}
    </motion.button>
  );
}
