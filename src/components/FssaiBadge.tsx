import React from 'react';

interface FssaiBadgeProps {
  isVeg: boolean;
  className?: string;
}

/**
 * Standard Indian FSSAI geometric Veg (green circle in square) /
 * Non-Veg (maroon triangle in square) indicator.
 */
export const FssaiBadge: React.FC<FssaiBadgeProps> = ({ isVeg, className = '' }) => {
  const color = isVeg ? '#15803D' : '#B91C1C';
  return (
    <span
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] ${className}`}
      style={{ borderColor: color }}
      aria-label={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      title={isVeg ? 'Pure Veg' : 'Non-Veg'}
    >
      {isVeg ? (
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: color }}
        />
      ) : (
        <svg viewBox="0 0 10 10" className="h-2.5 w-2.5" aria-hidden="true">
          <polygon points="5,1.5 9,8.5 1,8.5" fill={color} />
        </svg>
      )}
    </span>
  );
};
