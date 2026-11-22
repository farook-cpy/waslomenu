import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  LayoutGrid,
  Minus,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useWasloStore } from '../../store/useWasloStore';
import { MENU_CATEGORIES, MenuCategory, SelectedOrderItem } from '../../types/waslo';
import { FssaiBadge } from '../FssaiBadge';
import { SocialIconsRow } from '../SocialIconsRow';
import { Button } from '../ui/button';
import { Drawer, DrawerContent, DrawerTitle } from '../ui/drawer';
import { Input } from '../ui/input';

interface CustomerMenuSheetProps {
  tableNumber: string;
  onBackToHub: () => void;
}

type DietFilter = 'all' | 'veg' | 'nonveg' | 'bestseller';

const FALLBACK_DISH_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="#F1EFEA"/><circle cx="80" cy="80" r="46" fill="#E2E4E9"/><circle cx="80" cy="80" r="32" fill="#FFFFFF"/></svg>'
  );

export const CustomerMenuSheet: React.FC<CustomerMenuSheetProps> = ({
  tableNumber,
  onBackToHub,
}) => {
  const restaurant = useWasloStore((s) => s.getActiveRestaurant());
  const menuItems = restaurant.menuItems;
  const hubConfig = restaurant.hubConfig;

  const [searchQuery, setSearchQuery] = useState('');
  const [dietFilter, setDietFilter] = useState<DietFilter>('all');
  const [activeCategory, setActiveCategory] = useState<'All' | MenuCategory>('All');
  const [selectedPortions, setSelectedPortions] = useState<Record<string, number>>({});
  const [orderItems, setOrderItems] = useState<SelectedOrderItem[]>([]);
  const [categoryDrawerOpen, setCategoryDrawerOpen] = useState(false);
  const [waiterCardOpen, setWaiterCardOpen] = useState(false);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false;
      if (dietFilter === 'veg' && !item.isVeg) return false;
      if (dietFilter === 'nonveg' && item.isVeg) return false;
      if (dietFilter === 'bestseller' && !item.isBestseller) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.regionalName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
      );
    });
  }, [menuItems, activeCategory, dietFilter, searchQuery]);

  const totalCount = useMemo(
    () => orderItems.reduce((sum, entry) => sum + entry.quantity, 0),
    [orderItems]
  );

  const totalAmount = useMemo(
    () => orderItems.reduce((sum, entry) => sum + entry.unitPrice * entry.quantity, 0),
    [orderItems]
  );

  const getPortionIndex = (itemId: string) => selectedPortions[itemId] ?? 0;

  const getItemQty = (itemId: string, portionLabel: string) => {
    const found = orderItems.find(
      (o) => o.itemId === itemId && o.portionLabel === portionLabel
    );
    return found ? found.quantity : 0;
  };

  const adjustOrderItem = (
    item: (typeof menuItems)[number],
    portionIndex: number,
    delta: number
  ) => {
    const portion = item.portions[portionIndex] ?? item.portions[0];
    if (!portion) return;

    setOrderItems((prev) => {
      const idx = prev.findIndex(
        (o) => o.itemId === item.id && o.portionLabel === portion.label
      );
      if (idx === -1) {
        if (delta <= 0) return prev;
        return [
          ...prev,
          {
            itemId: item.id,
            code: item.code,
            name: item.name,
            regionalName: item.regionalName,
            portionLabel: portion.label,
            unitPrice: portion.price,
            quantity: delta,
            isVeg: item.isVeg,
          },
        ];
      }
      const nextQty = prev[idx].quantity + delta;
      if (nextQty <= 0) {
        return prev.filter((_, i) => i !== idx);
      }
      return prev.map((entry, i) =>
        i === idx ? { ...entry, quantity: nextQty } : entry
      );
    });
  };

  return (
    <div className="mx-auto min-h-screen w-full max-w-[440px] bg-[#FAF8F5] text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]">
      {/* Sticky Top Header & Controls */}
      <header className="sticky top-0 z-30 border-b border-[#E5E5DF] bg-[#EFEFE9] px-4 pb-3 pt-3 dark:border-[#242832] dark:bg-[#0B0C0E]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToHub}
            className="tactile-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border-1.5 border-[#E2E4E9] bg-[#FFFFFF] px-3 text-[15px] font-semibold text-[#0F172A] dark:border-[#242832] dark:bg-[#131519] dark:text-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4" />
            Hub
          </button>

          <div className="min-w-0 flex-1 text-center">
            <p className="truncate font-display text-[17px] font-extrabold tracking-tight">
              {hubConfig.restaurantName}
            </p>
          </div>

          <span className="inline-flex min-h-[36px] items-center rounded-lg border-1.5 border-[#E2E4E9] bg-[#FFFFFF] px-2.5 font-mono text-[14px] font-bold dark:border-[#242832] dark:bg-[#131519]">
            T-{tableNumber}
          </span>
        </div>

        {/* Instant Search */}
        <div className="relative mb-2.5">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569] dark:text-[#94A3B8]" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search English or മലയാളം / தமிழ்..."
            className="pl-10 pr-9 text-[15px]"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* 1-Tap Dietary Filters */}
        <div className="no-scrollbar mb-2.5 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setDietFilter(dietFilter === 'veg' ? 'all' : 'veg')}
            className={`tactile-btn inline-flex shrink-0 items-center gap-1.5 rounded-lg border-1.5 px-3 py-1.5 text-[14px] font-semibold ${
              dietFilter === 'veg'
                ? 'border-[#09090B]/30 bg-[#B8FF00] text-[#09090B]'
                : 'border-[#E2E4E9] bg-[#FFFFFF] text-[#0F172A] dark:border-[#242832] dark:bg-[#131519] dark:text-[#F8FAFC]'
            }`}
          >
            <FssaiBadge isVeg={true} />
            Pure Veg
          </button>

          <button
            type="button"
            onClick={() => setDietFilter(dietFilter === 'nonveg' ? 'all' : 'nonveg')}
            className={`tactile-btn inline-flex shrink-0 items-center gap-1.5 rounded-lg border-1.5 px-3 py-1.5 text-[14px] font-semibold ${
              dietFilter === 'nonveg'
                ? 'border-[#09090B]/30 bg-[#B8FF00] text-[#09090B]'
                : 'border-[#E2E4E9] bg-[#FFFFFF] text-[#0F172A] dark:border-[#242832] dark:bg-[#131519] dark:text-[#F8FAFC]'
            }`}
          >
            <FssaiBadge isVeg={false} />
            Non-Veg
          </button>

          <button
            type="button"
            onClick={() =>
              setDietFilter(dietFilter === 'bestseller' ? 'all' : 'bestseller')
            }
            className={`tactile-btn inline-flex shrink-0 items-center gap-1.5 rounded-lg border-1.5 px-3 py-1.5 text-[14px] font-semibold ${
              dietFilter === 'bestseller'
                ? 'border-[#09090B]/30 bg-[#B8FF00] text-[#09090B]'
                : 'border-[#E2E4E9] bg-[#FFFFFF] text-[#0F172A] dark:border-[#242832] dark:bg-[#131519] dark:text-[#F8FAFC]'
            }`}
          >
            <Star className="h-3.5 w-3.5 fill-current" />
            Bestsellers
          </button>
        </div>

        {/* Horizontal Category Tabs */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(['All', ...MENU_CATEGORIES] as const).map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`tactile-btn shrink-0 rounded-lg px-3.5 py-2 text-[14px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#09090B] text-[#F8FAFC] dark:bg-[#B8FF00] dark:text-[#09090B]'
                    : 'border-1.5 border-[#E2E4E9] bg-[#FFFFFF] text-[#475569] dark:border-[#242832] dark:bg-[#131519] dark:text-[#94A3B8]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </header>

      {/* Editorial Dish List */}
      <main className="space-y-3 px-4 pt-4 pb-32">
        {filteredItems.length === 0 ? (
          <div className="rounded-xl border-1.5 border-[#E2E4E9] bg-[#FFFFFF] p-8 text-center dark:border-[#242832] dark:bg-[#131519]">
            <p className="font-display text-lg font-bold">No dishes match your filter</p>
            <p className="mt-1 text-[15px] text-[#475569] dark:text-[#94A3B8]">
              Try clearing the search or switching categories.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setSearchQuery('');
                setDietFilter('all');
                setActiveCategory('All');
              }}
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          filteredItems.map((item) => {
            const portionIdx = getPortionIndex(item.id);
            const activePortion = item.portions[portionIdx] ?? item.portions[0];
            const qty = getItemQty(item.id, activePortion.label);

            return (
              <article
                key={item.id}
                className={`rounded-xl border-1.5 border-[#E2E4E9] bg-[#FFFFFF] p-3.5 transition-opacity dark:border-[#242832] dark:bg-[#131519] ${
                  !item.available ? 'opacity-50' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  {/* Left: Meta + Titles + Portions */}
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <FssaiBadge isVeg={item.isVeg} />
                      <span className="rounded bg-[#FAF8F5] px-1.5 py-0.5 font-mono text-[13px] font-bold text-[#475569] dark:bg-[#0B0C0E] dark:text-[#94A3B8]">
                        {item.code}
                      </span>
                      {item.isBestseller && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#B8FF00] px-2 py-0.5 text-[12px] font-bold text-[#09090B]">
                          Bestseller
                        </span>
                      )}
                    </div>

                    <h2 className="font-display text-[17px] font-bold leading-snug tracking-tight">
                      {item.name}
                    </h2>
                    <p className="mt-0.5 text-[14px] font-medium text-[#475569] dark:text-[#94A3B8]">
                      {item.regionalName}
                    </p>

                    <p className="mt-2 font-display text-[20px] font-extrabold tabular-nums">
                      ₹{activePortion.price}
                    </p>

                    {/* Interactive Portion Pills */}
                    {item.portions.length > 1 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {item.portions.map((portion, idx) => {
                          const isSelected = idx === portionIdx;
                          return (
                            <button
                              key={portion.label}
                              type="button"
                              onClick={() =>
                                setSelectedPortions((prev) => ({
                                  ...prev,
                                  [item.id]: idx,
                                }))
                              }
                              className={`tactile-btn rounded-lg border-1.5 px-2.5 py-1 font-sans text-[13px] font-semibold ${
                                isSelected
                                  ? 'border-[#09090B] bg-[#09090B] text-[#F8FAFC] dark:border-[#B8FF00] dark:bg-[#B8FF00] dark:text-[#09090B]'
                                  : 'border-[#E2E4E9] bg-[#FAF8F5] text-[#0F172A] dark:border-[#242832] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]'
                              }`}
                            >
                              {portion.label} ₹{portion.price}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Right: 88x88 Food Photo + ADD / Sold Out */}
                  <div className="flex shrink-0 flex-col items-center">
                    <img
                      src={item.imageUrl || FALLBACK_DISH_SVG}
                      alt={item.name}
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_DISH_SVG;
                      }}
                      className="h-[88px] w-[88px] rounded-xl border-1.5 border-[#E2E4E9] object-cover dark:border-[#242832]"
                    />

                    <div className="-mt-3.5">
                      {!item.available ? (
                        <span className="inline-flex min-h-[34px] items-center rounded-lg border-1.5 border-rose-300 bg-rose-50 px-2.5 text-[13px] font-bold text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
                          Sold Out
                        </span>
                      ) : qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => adjustOrderItem(item, portionIdx, 1)}
                          className="tactile-btn inline-flex min-h-[36px] min-w-[78px] items-center justify-center rounded-lg border-1.5 border-[#09090B]/20 bg-[#B8FF00] px-3 text-[14px] font-bold text-[#09090B] shadow-sm hover:bg-[#A6E600]"
                        >
                          + ADD
                        </button>
                      ) : (
                        <div className="inline-flex min-h-[36px] items-center overflow-hidden rounded-lg border-1.5 border-[#09090B] bg-[#09090B] text-[#F8FAFC] shadow-sm">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => adjustOrderItem(item, portionIdx, -1)}
                            className="px-2 py-1.5 hover:bg-[#1E293B]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-2 font-display text-[14px] font-bold tabular-nums text-[#B8FF00]">
                            {qty}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => adjustOrderItem(item, portionIdx, 1)}
                            className="px-2 py-1.5 hover:bg-[#1E293B]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}

        {/* Restaurant Social Links at bottom of menu */}
        <div className="flex flex-col items-center gap-2 pt-4 text-center">
          <p className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            Follow {hubConfig.restaurantName}
          </p>
          <SocialIconsRow links={hubConfig.socialLinks} className="justify-center" />
        </div>
      </main>

      {/* Thumb-Zone Floating Category Button */}
      <button
        type="button"
        onClick={() => setCategoryDrawerOpen(true)}
        className={`tactile-btn fixed right-4 z-30 inline-flex items-center gap-2 rounded-xl border-1.5 border-[#E2E4E9] bg-[#FFFFFF] px-4 py-3 text-[15px] font-bold text-[#0F172A] shadow-lg dark:border-[#242832] dark:bg-[#131519] dark:text-[#F8FAFC] ${
          totalCount > 0 ? 'bottom-24' : 'bottom-6'
        }`}
        style={{
          right: 'max(1rem, calc(50% - 220px + 1rem))',
        }}
      >
        <LayoutGrid className="h-4 w-4" />
        Menu
      </button>

      {/* Floating Table Selection Bar */}
      {totalCount > 0 && (
        <div className="fixed inset-x-0 bottom-3 z-40 mx-auto w-full max-w-[440px] px-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border-1.5 border-[#242832] bg-[#09090B] px-4 py-3 text-[#F8FAFC] shadow-2xl">
            <div>
              <p className="text-[14px] font-medium text-[#94A3B8]">
                {totalCount} {totalCount === 1 ? 'Item' : 'Items'} Selected
              </p>
              <p className="font-display text-[20px] font-extrabold tabular-nums">
                ₹{totalAmount}
              </p>
            </div>
            <Button
              variant="lime"
              size="default"
              onClick={() => setWaiterCardOpen(true)}
              className="font-bold"
            >
              Show to Waiter
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Category Jump Drawer (vaul) */}
      <Drawer open={categoryDrawerOpen} onOpenChange={setCategoryDrawerOpen}>
        <DrawerContent>
          <DrawerTitle className="mb-4">Jump to Category</DrawerTitle>
          <div className="space-y-2">
            {(['All', ...MENU_CATEGORIES] as const).map((cat) => {
              const count =
                cat === 'All'
                  ? menuItems.length
                  : menuItems.filter((m) => m.category === cat).length;
              const isSelected = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat);
                    setCategoryDrawerOpen(false);
                  }}
                  className={`tactile-btn flex w-full items-center justify-between rounded-xl border-1.5 px-4 py-3.5 text-left text-[16px] font-semibold ${
                    isSelected
                      ? 'border-[#09090B]/20 bg-[#B8FF00] text-[#09090B]'
                      : 'border-[#E2E4E9] bg-[#FAF8F5] text-[#0F172A] dark:border-[#242832] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {isSelected && <Check className="h-4 w-4" />}
                    {cat}
                  </span>
                  <span className="font-mono text-[14px] font-bold">{count}</span>
                </button>
              );
            })}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Full-Screen Paper Bill Waiter Show-Card */}
      {waiterCardOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Table Order Bill"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#09090B]/75 p-4"
        >
          <div className="flex max-h-[92vh] w-full max-w-[400px] flex-col overflow-hidden rounded-sm bg-[#FFFCF5] text-[#111827] shadow-2xl">
            {/* Paper Receipt Header */}
            <div className="border-b-2 border-dashed border-[#CBD5E1] px-5 pb-4 pt-5 text-center">
              <div className="flex items-start justify-between">
                <span className="font-mono text-[13px] font-bold">
                  TABLE {tableNumber}
                </span>
                <button
                  type="button"
                  aria-label="Close Bill"
                  onClick={() => setWaiterCardOpen(false)}
                  className="rounded p-1 text-[#475569] hover:bg-[#E2E8F0]/50 hover:text-[#111827]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <h2 className="mt-1 font-display text-xl font-extrabold uppercase tracking-tight">
                {hubConfig.restaurantName}
              </h2>
              <p className="mt-0.5 font-mono text-[12px] text-[#475569]">
                ORDER SLIP • {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>

            {/* Itemized Receipt Rows */}
            <div className="flex-1 overflow-y-auto px-5 py-3">
              <div className="flex justify-between border-b border-dashed border-[#CBD5E1] pb-1.5 font-mono text-[12px] font-bold uppercase text-[#475569]">
                <span>Item</span>
                <span>Qty / Amt</span>
              </div>

              <div className="divide-y divide-dashed divide-[#E2E8F0]">
                {orderItems.map((entry) => (
                  <div
                    key={`${entry.itemId}-${entry.portionLabel}`}
                    className="flex items-start justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[12px] font-bold text-[#475569]">
                          {entry.code}
                        </span>
                        <span className="text-[12px] font-medium text-[#475569]">
                          ({entry.portionLabel})
                        </span>
                      </div>
                      <p className="mt-0.5 font-display text-[16px] font-bold leading-snug text-[#111827]">
                        {entry.name}
                      </p>
                      <p className="text-[13px] text-[#475569]">
                        {entry.regionalName}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="font-mono text-[20px] font-extrabold leading-none text-[#111827]">
                        ×{entry.quantity}
                      </p>
                      <p className="mt-1 font-mono text-[13px] font-semibold text-[#475569] tabular-nums">
                        ₹{entry.unitPrice * entry.quantity}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Receipt Total & Footer */}
            <div className="border-t-2 border-dashed border-[#CBD5E1] bg-[#F8F5EC] px-5 py-4">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[14px] font-bold uppercase text-[#475569]">
                  Total ({totalCount} items)
                </span>
                <span className="font-mono text-2xl font-extrabold text-[#111827] tabular-nums">
                  ₹{totalAmount}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setOrderItems([]);
                    setWaiterCardOpen(false);
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] py-2.5 text-[14px] font-bold text-[#111827] hover:bg-[#F1F5F9]"
                >
                  Clear Slip
                </button>
                <button
                  type="button"
                  onClick={() => setWaiterCardOpen(false)}
                  className="rounded-lg bg-[#111827] py-2.5 text-[14px] font-bold text-[#FFFFFF] hover:bg-[#1E293B]"
                >
                  Back to Menu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
