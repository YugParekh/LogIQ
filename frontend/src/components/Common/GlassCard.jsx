import { motion } from 'framer-motion';
import clsx from 'clsx';

export default function GlassCard({ children, className, dark = false, ...props }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className={clsx(
        'rounded-lg p-4',
        dark ? 'glass-dark' : 'glass',
        className
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
}
