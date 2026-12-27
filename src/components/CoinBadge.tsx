import React from 'react';

interface CoinIconProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export const CoinIcon: React.FC<CoinIconProps> = ({ size = 'sm', className = '' }) => {
  const sizes = {
    xs: 'w-4 h-4 text-[9px]',
    sm: 'w-5 h-5 text-[10px]',
    md: 'w-7 h-7 text-xs',
    lg: 'w-9 h-9 text-sm',
  };

  return (
    <span
      className={`brass-coin inline-flex items-center justify-center rounded-full font-mono-tech font-bold text-[#3B2506] select-none shrink-0 border border-[#FFE9A8]/60 ${sizes[size]} ${className}`}
      aria-hidden="true"
    >
      ¥
    </span>
  );
};

interface CoinCounterProps {
  coins: number;
  compact?: boolean;
}

export const CoinCounter: React.FC<CoinCounterProps> = ({ coins, compact = false }) => {
  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full bg-[#12100E] border border-[#F5EFE4]/15 ${
        compact ? 'px-2.5 py-0.5' : 'px-3 py-1'
      }`}
    >
      <CoinIcon size={compact ? 'xs' : 'sm'} />
      <span className="font-mono-tech font-bold text-sm text-[#F7D78C] tabular-nums min-w-[1.2ch] text-center">
        {coins}
      </span>
    </div>
  );
};
