import { motion } from 'framer-motion';
import clsx from 'clsx';

const severityConfig = {
  critical: {
    bg: 'bg-red-500/15',
    border: 'border-red-500/40',
    text: 'text-red-400',
    dot: 'bg-red-500',
  },
  warning: {
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/40',
    text: 'text-amber-400',
    dot: 'bg-amber-500',
  },
  info: {
    bg: 'bg-blue-400/15',
    border: 'border-blue-400/40',
    text: 'text-blue-400',
    dot: 'bg-blue-400',
  },
  success: {
    bg: 'bg-green-500/15',
    border: 'border-green-500/40',
    text: 'text-green-400',
    dot: 'bg-green-500',
  },
};

export default function SeverityBadge({ severity, label }) {
  const config = severityConfig[severity] || severityConfig.info;
  const displayLabel = label || severity;

  return (
    <motion.span
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={clsx(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border',
        config.bg,
        config.border,
        config.text
      )}
    >
      <span className={clsx('w-1.5 h-1.5 rounded-full', config.dot)} />
      {displayLabel}
    </motion.span>
  );
}
