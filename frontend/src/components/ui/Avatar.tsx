import React from 'react';

export interface AvatarProps {
  name?: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  role?: 'ADMIN' | 'VENDOR' | 'CUSTOMER';
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  name = 'User',
  src,
  size = 'md',
  role,
  className = '',
}) => {
  const sizeClasses = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-9 h-9 text-xs',
    lg: 'w-11 h-11 text-sm',
    xl: 'w-14 h-14 text-base',
  };

  const getInitials = (str: string) => {
    const parts = str.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return str.substring(0, 2).toUpperCase();
  };

  // Deterministic background color based on name string
  const getBgColor = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const colors = [
      'bg-indigo-600 text-white',
      'bg-blue-600 text-white',
      'bg-emerald-600 text-white',
      'bg-violet-600 text-white',
      'bg-cyan-600 text-white',
      'bg-amber-600 text-white',
      'bg-rose-600 text-white',
    ];
    return colors[Math.abs(hash) % colors.length];
  };

  const roleBadgeColors = {
    ADMIN: 'bg-purple-500',
    VENDOR: 'bg-indigo-500',
    CUSTOMER: 'bg-emerald-500',
  };

  return (
    <div className="relative inline-flex shrink-0">
      {src ? (
        <img
          src={src}
          alt={name}
          className={`${sizeClasses[size]} rounded-full object-cover ring-2 ring-white dark:ring-slate-900 ${className}`}
        />
      ) : (
        <div
          className={`${sizeClasses[size]} ${getBgColor(name)} rounded-full font-semibold flex items-center justify-center ring-2 ring-white dark:ring-slate-900 select-none shadow-xs ${className}`}
        >
          {getInitials(name)}
        </div>
      )}
      {role && (
        <span
          className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${roleBadgeColors[role]}`}
          title={role}
        />
      )}
    </div>
  );
};
