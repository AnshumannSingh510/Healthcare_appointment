import React, { useState, useEffect } from 'react';
import { Timer, AlertTriangle } from 'lucide-react';

interface SlotLockTimerProps {
  expiresAt: string | Date;
  onExpire?: () => void;
}

export const SlotLockTimer: React.FC<SlotLockTimerProps> = ({ expiresAt, onExpire }) => {
  const [secondsRemaining, setSecondsRemaining] = useState<number>(() => {
    const end = new Date(expiresAt).getTime();
    const now = Date.now();
    return Math.max(0, Math.floor((end - now) / 1000));
  });

  useEffect(() => {
    const targetTime = new Date(expiresAt).getTime();

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((targetTime - Date.now()) / 1000));
      setSecondsRemaining(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        if (onExpire) onExpire();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt, onExpire]);

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const percent = Math.min(100, Math.max(0, (secondsRemaining / 300) * 100)); // 300s = 5m

  if (secondsRemaining <= 0) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold">
        <AlertTriangle className="w-4 h-4 text-rose-600" />
        <span>Slot hold expired. Please re-select a time slot.</span>
      </div>
    );
  }

  return (
    <div className="bg-amber-50/90 border border-amber-200/90 rounded-xl p-3 shadow-xs">
      <div className="flex items-center justify-between text-xs font-medium text-amber-900 mb-1.5">
        <span className="flex items-center gap-1.5">
          <Timer className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
          <span>Slot Reserved for You:</span>
        </span>
        <span className="font-mono font-bold text-amber-950 text-sm">{formattedTime}</span>
      </div>

      <div className="w-full bg-amber-200/60 rounded-full h-1.5 overflow-hidden">
        <div
          className={`h-full transition-all duration-1000 ease-linear rounded-full ${
            secondsRemaining < 60 ? 'bg-rose-500' : 'bg-amber-500'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-[11px] text-amber-700 mt-1 text-right">
        Complete symptom intake and confirmation before timer expires.
      </p>
    </div>
  );
};
