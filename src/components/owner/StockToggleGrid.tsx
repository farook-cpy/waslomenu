import React from 'react';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { useWasloStore } from '../../store/useWasloStore';
import { FssaiBadge } from '../FssaiBadge';
import { Card } from '../ui/card';

export const StockToggleGrid: React.FC = () => {
  const restaurant = useWasloStore((s) => s.getActiveRestaurant());
  const menuItems = restaurant.menuItems;
  const toggleItemAvailability = useWasloStore((s) => s.toggleItemAvailability);

  const availableCount = menuItems.filter((i) => i.available).length;
  const soldOutCount = menuItems.length - availableCount;

  const handleToggle = (id: string, name: string, wasAvailable: boolean) => {
    toggleItemAvailability(id);
    toast(
      wasAvailable
        ? `${name} marked SOLD OUT`
        : `${name} is AVAILABLE again`
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">
            Stock On / Off
          </h1>
          <p className="text-[16px] text-[#475569] dark:text-[#94A3B8]">
            Tap any dish rocker switch to update Table QR menus instantly.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="rounded-lg bg-[#B8FF00] px-3 py-1.5 text-[15px] font-bold text-[#09090B]">
            {availableCount} Available
          </span>
          <span className="rounded-lg border-1.5 border-rose-300 bg-rose-50 px-3 py-1.5 text-[15px] font-bold text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
            {soldOutCount} Sold Out
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        {menuItems.map((item) => (
          <Card
            key={item.id}
            className="flex items-center justify-between gap-3 p-4"
          >
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <FssaiBadge isVeg={item.isVeg} />
                <span className="font-mono text-[13px] font-bold text-[#475569] dark:text-[#94A3B8]">
                  {item.code}
                </span>
              </div>
              <p className="truncate font-display text-[18px] font-bold">
                {item.name}
              </p>
              <p className="truncate text-[14px] text-[#475569] dark:text-[#94A3B8]">
                {item.regionalName}
              </p>
            </div>

            {/* Large High-Contrast Physical Rocker-Switch Button */}
            <button
              type="button"
              onClick={() => handleToggle(item.id, item.name, item.available)}
              aria-pressed={item.available}
              className={`tactile-btn inline-flex min-h-[52px] min-w-[146px] shrink-0 items-center justify-center gap-2 rounded-xl border-1.5 px-3.5 font-display text-[15px] font-extrabold tracking-tight ${
                item.available
                  ? 'border-[#09090B]/20 bg-[#B8FF00] text-[#09090B] shadow-sm'
                  : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200'
              }`}
            >
              {item.available ? (
                <>
                  <Check className="h-4 w-4 stroke-[3]" />
                  AVAILABLE
                </>
              ) : (
                <>
                  <X className="h-4 w-4 stroke-[3]" />
                  SOLD OUT
                </>
              )}
            </button>
          </Card>
        ))}
      </div>
    </div>
  );
};
