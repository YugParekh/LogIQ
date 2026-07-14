import { useMemo } from 'react';
import { motion } from 'framer-motion';
import CopyButton from '../Common/CopyButton';

function diffLines(originalText, correctedText) {
  const origLines = (originalText || '').split('\n');
  const corrLines = (correctedText || '').split('\n');
  const maxLen = Math.max(origLines.length, corrLines.length);

  const result = [];
  for (let i = 0; i < maxLen; i++) {
    const origLine = i < origLines.length ? origLines[i] : null;
    const corrLine = i < corrLines.length ? corrLines[i] : null;
    const changed = origLine !== corrLine;
    result.push({ lineNum: i + 1, origLine, corrLine, changed });
  }
  return result;
}

function DiffPanel({ title, accentColor, lines, side, copyText }) {
  const borderColor = accentColor === 'red' ? 'border-red-500/40' : 'border-emerald-500/40';
  const titleColor = accentColor === 'red' ? 'text-red-400' : 'text-emerald-400';
  const changedBg =
    accentColor === 'red'
      ? 'bg-red-500/10 border-l-2 border-red-500/50'
      : 'bg-emerald-500/10 border-l-2 border-emerald-500/50';

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Panel header */}
      <div
        className={`flex items-center justify-between px-3 py-2 border-b ${borderColor} bg-white/[0.02]`}
      >
        <span className={`text-xs font-semibold uppercase tracking-wider ${titleColor}`}>
          {title}
        </span>
        <CopyButton text={copyText} />
      </div>

      {/* Code lines */}
      <div className="flex-1 overflow-auto font-mono text-xs leading-5">
        {lines.map((entry) => {
          const lineText = side === 'left' ? entry.origLine : entry.corrLine;
          const isEmpty = lineText === null;

          return (
            <div
              key={entry.lineNum}
              className={`flex ${entry.changed ? changedBg : 'border-l-2 border-transparent'} ${
                isEmpty ? 'opacity-30' : ''
              }`}
            >
              {/* Line number */}
              <span className="w-10 shrink-0 text-right pr-3 py-px text-gray-600 select-none">
                {isEmpty ? '' : entry.lineNum}
              </span>

              {/* Line content */}
              <span className="flex-1 py-px pr-3 text-gray-300 whitespace-pre overflow-x-auto">
                {isEmpty ? '' : lineText}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ConfigDiffView({ original, corrected, language }) {
  const lines = useMemo(() => diffLines(original, corrected), [original, corrected]);

  const changedCount = lines.filter((l) => l.changed).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="flex flex-col rounded-lg border border-white/[0.06] overflow-hidden bg-[#0a0a0f]"
    >
      {/* Stats bar */}
      <div className="flex items-center gap-3 px-4 py-2 bg-white/[0.02] border-b border-white/[0.06] text-xs text-gray-500">
        <span>
          {language && (
            <span className="text-gray-400 font-medium uppercase mr-2">{language}</span>
          )}
          {changedCount} line{changedCount !== 1 ? 's' : ''} changed
        </span>
      </div>

      {/* Side-by-side panels */}
      <div className="flex divide-x divide-white/[0.06] max-h-[500px]">
        <DiffPanel
          title="Original"
          accentColor="red"
          lines={lines}
          side="left"
          copyText={original || ''}
        />
        <DiffPanel
          title="Corrected"
          accentColor="green"
          lines={lines}
          side="right"
          copyText={corrected || ''}
        />
      </div>
    </motion.div>
  );
}
