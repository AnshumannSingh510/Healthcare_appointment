import React from 'react';
import { UrgencyLevel } from '../types';
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface UrgencyBadgeProps {
  level?: UrgencyLevel | string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

export const UrgencyBadge: React.FC<UrgencyBadgeProps> = ({
  level = 'LOW',
  size = 'md',
  showIcon = true,
}) => {
  const norm = (level || 'LOW').toUpperCase();

  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
    lg: 'text-sm px-3.5 py-1.5 font-bold',
  }[size];

  if (norm === 'HIGH') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-rose-50 text-rose-700 border border-rose-200 shadow-xs ${sizeClasses}`}
      >
        {showIcon && <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />}
        {showIcon && <AlertCircle className="w-3.5 h-3.5 text-rose-600" />}
        <span>HIGH URGENCY</span>
      </span>
    );
  }

  if (norm === 'MEDIUM') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-amber-50 text-amber-800 border border-amber-200 shadow-xs ${sizeClasses}`}
      >
        {showIcon && <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
        <span>MEDIUM PRIORITY</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-xs ${sizeClasses}`}
    >
      {showIcon && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
      <span>LOW PRIORITY</span>
    </span>
  );
};
