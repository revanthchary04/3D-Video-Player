'use client';

import { useEffect, useState } from 'react';

interface Props {
  message: string | null;
  icon?: React.ReactNode;
  duration?: number;
}

export function PlayerToastHUD({ message, icon, duration = 1200 }: Props) {
  const [visible, setVisible] = useState(false);
  const [currentText, setCurrentText] = useState('');

  useEffect(() => {
    if (!message) {
      setVisible(false);
      return;
    }
    setCurrentText(message);
    setVisible(true);

    const timer = setTimeout(() => {
      setVisible(false);
    }, duration);

    return () => clearTimeout(timer);
  }, [message, duration]);

  if (!visible && !message) return null;

  return (
    <div
      className={`
        absolute top-8 left-1/2 -translate-x-1/2 z-30 pointer-events-none select-none
        transition-all duration-200 ease-out
        ${visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-2'}
      `}
    >
      <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-black/85 backdrop-blur-xl border border-white/20 shadow-2xl shadow-black/80 text-white font-medium text-xs sm:text-sm tracking-wide">
        {icon}
        <span>{currentText}</span>
      </div>
    </div>
  );
}
