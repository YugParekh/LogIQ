import { motion } from 'framer-motion';

export default function LoadingSpinner({ message = 'Analyzing' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-6 py-12">
      {/* Spinning ring */}
      <div className="relative w-16 h-16">
        {/* Outer ring */}
        <motion.div
          className="absolute inset-0 rounded-full border-2 border-neon-blue/20"
          animate={{ rotate: 360 }}
          transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
        />
        {/* Inner arc */}
        <motion.div
          className="absolute inset-1 rounded-full border-2 border-transparent border-t-neon-blue border-r-neon-purple"
          animate={{ rotate: -360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
        />
        {/* Center dot */}
        <motion.div
          className="absolute inset-[22px] rounded-full bg-neon-blue/30"
          animate={{
            scale: [1, 1.3, 1],
            opacity: [0.5, 1, 0.5],
          }}
          transition={{ duration: 1.5, repeat: Infinity }}
        />
      </div>

      {/* Text with animated dots */}
      <div className="flex items-center gap-1 text-sm text-gray-400 font-mono">
        <span>{message}</span>
        <span className="flex gap-0.5">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="text-neon-blue"
              animate={{ opacity: [0, 1, 0] }}
              transition={{
                duration: 1.2,
                repeat: Infinity,
                delay: i * 0.3,
              }}
            >
              .
            </motion.span>
          ))}
        </span>
      </div>

      {/* Scanning line effect */}
      <div className="w-48 h-px bg-dark-700 relative overflow-hidden rounded-full">
        <motion.div
          className="absolute h-full w-12 bg-gradient-to-r from-transparent via-neon-blue to-transparent"
          animate={{ x: [-48, 192] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>
    </div>
  );
}
