import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

export default function CopyButton({ text, className }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  return (
    <button
      onClick={handleCopy}
      className={clsx(
        'inline-flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors',
        'hover:bg-white/10 text-gray-400 hover:text-neon-blue',
        className
      )}
      title="Copy to clipboard"
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-neon-green" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
      <span>{copied ? 'Copied!' : 'Copy'}</span>
    </button>
  );
}
