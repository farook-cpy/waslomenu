import React, { useMemo, useState } from 'react';
import { Camera, Check, Edit3, Plus, Search, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { uploadDishImage } from '../../lib/objectStorage';
import { useWasloStore } from '../../store/useWasloStore';
import { MENU_CATEGORIES, MenuCategory, PortionVariant } from '../../types/waslo';
import { FssaiBadge } from '../FssaiBadge';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';

export const MenuManager: React.FC = () => {
  const restaurant = useWasloStore((s) => s.getActiveRestaurant());
  const menuItems = restaurant.menuItems;
  const updatePortionPrice = useWasloStore((s) => s.updatePortionPrice);
  const updateMenuItemImage = useWasloStore((s) => s.updateMenuItemImage);
  const addMenuItem = useWasloStore((s) => s.addMenuItem);
  const deleteMenuItem = useWasloStore((s) => s.deleteMenuItem);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | MenuCategory>('All');

  // Inline price editor state: itemId -> { portionIdx, draftPrice }
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingPortionIdx, setEditingPortionIdx] = useState<number>(0);
  const [draftPrice, setDraftPrice] = useState<number>(0);

  // Add New Dish drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newCode, setNewCode] = useState('D109');
  const [newName, setNewName] = useState('');
  const [newRegional, setNewRegional] = useState('');
  const [newCategory, setNewCategory] = useState<MenuCategory>('Dosas & Tiffins');
  const [newIsVeg, setNewIsVeg] = useState(true);
  const [newPortions, setNewPortions] = useState<PortionVariant[]>([
    { label: 'Regular', price: 120 },
  ]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [compressedInfo, setCompressedInfo] = useState<string>('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.regionalName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
      );
    });
  }, [menuItems, search, category]);

  const openPriceEditor = (itemId: string, portionIdx: number, currentPrice: number) => {
    setEditingItemId(itemId);
    setEditingPortionIdx(portionIdx);
    setDraftPrice(currentPrice);
  };

  const handleSavePrice = (itemId: string) => {
    updatePortionPrice(itemId, editingPortionIdx, draftPrice);
    setEditingItemId(null);
    toast.success('Price updated & synced to Table Hub');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { url, sizeBytes } = await uploadDishImage(file, newCode);
      setNewImageUrl(url);
      const kb = (sizeBytes / 1024).toFixed(1);
      setCompressedInfo(`Ready (${kb} KB WebP)`);
      toast.success(`Photo ready (${kb} KB WebP)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not process image');
    }
  };

  const handleExistingDishPhotoChange = async (
    itemId: string,
    itemCode: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { url, sizeBytes } = await uploadDishImage(file, itemCode);
      updateMenuItemImage(itemId, url);
      toast.success(`Updated dish photo (${(sizeBytes / 1024).toFixed(1)} KB)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update dish photo');
    }
  };

  const handleCreateDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const validPortions = newPortions
      .filter((p) => p.label.trim() && p.price > 0)
      .map((p) => ({ label: p.label.trim(), price: Math.round(p.price) }));

    if (validPortions.length === 0) {
      toast.error('Add at least one valid portion price');
      return;
    }

    addMenuItem({
      code: newCode.trim().toUpperCase().slice(0, 4) || 'D109',
      name: newName.trim(),
      regionalName: newRegional.trim() || newName.trim(),
      category: newCategory,
      isVeg: newIsVeg,
      available: true,
      imageUrl: newImageUrl,
      portions: validPortions,
    });

    toast.success(`${newName.trim()} added to menu`);
    setDrawerOpen(false);
    setNewName('');
    setNewRegional('');
    setNewImageUrl('');
    setCompressedInfo('');
    setNewPortions([{ label: 'Regular', price: 120 }]);
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">
            Menu &amp; Prices
          </h1>
          <p className="text-[16px] text-[#475569] dark:text-[#94A3B8]">
            Tap Edit Price on any dish to adjust rates in seconds.
          </p>
        </div>
        <Button variant="lime" size="lg" onClick={() => setDrawerOpen(true)}>
          <Plus className="h-5 w-5" />
          Add New Dish
        </Button>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569] dark:text-[#94A3B8]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dish name, code (D101), or മലയാളം..."
            className="pl-10"
          />
        </div>
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          {(['All', ...MENU_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`tactile-btn shrink-0 rounded-lg border-1.5 px-3.5 py-2 text-[15px] font-semibold ${
                category === cat
                  ? 'border-[#09090B]/20 bg-[#B8FF00] text-[#09090B]'
                  : 'border-[#E2E4E9] bg-[#FFFFFF] text-[#0F172A] dark:border-[#242832] dark:bg-[#131519] dark:text-[#F8FAFC]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive Card Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((item) => {
          const isEditing = editingItemId === item.id;
          return (
            <Card key={item.id} className="flex flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex items-center gap-2">
                      <FssaiBadge isVeg={item.isVeg} />
                      <span className="rounded bg-[#FAF8F5] px-2 py-0.5 font-mono text-[13px] font-bold text-[#475569] dark:bg-[#0B0C0E] dark:text-[#94A3B8]">
                        {item.code}
                      </span>
                      {!item.available && (
                        <span className="rounded bg-rose-100 px-2 py-0.5 text-[13px] font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-200">
                          Sold Out
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-[18px] font-bold leading-snug">
                      {item.name}
                    </h2>
                    <p className="text-[15px] text-[#475569] dark:text-[#94A3B8]">
                      {item.regionalName}
                    </p>
                  </div>

                  <label
                    title="Change dish photo"
                    className="group relative shrink-0 cursor-pointer"
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-16 w-16 rounded-xl border-1.5 border-[#E2E4E9] object-cover dark:border-[#242832]"
                      />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-xl border-1.5 border-dashed border-[#E2E4E9] bg-[#FAF8F5] dark:border-[#242832] dark:bg-[#0B0C0E]">
                        <Camera className="h-5 w-5 text-[#64748B]" />
                      </div>
                    )}
                    <span className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#09090B] text-[#FFFFFF] shadow-sm">
                      <Camera className="h-3.5 w-3.5" />
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleExistingDishPhotoChange(item.id, item.code, e)
                      }
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Portions & Prices */}
                <div className="mt-3 space-y-2">
                  {item.portions.map((portion, idx) => (
                    <div
                      key={portion.label}
                      className="flex items-center justify-between rounded-lg border-1.5 border-[#E2E4E9] bg-[#FAF8F5] px-3 py-2 dark:border-[#242832] dark:bg-[#0B0C0E]"
                    >
                      <span className="text-[15px] font-semibold">{portion.label}</span>
                      <div className="flex items-center gap-2.5">
                        <span className="font-display text-[20px] font-extrabold tabular-nums">
                          ₹{portion.price}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openPriceEditor(item.id, idx, portion.price)}
                        >
                          <Edit3 className="h-4 w-4" />
                          Edit Price
                        </Button>
                        {idx === 0 && (
                          <Button
                            variant="destructive"
                            size="icon"
                            aria-label={`Delete ${item.name}`}
                            title={`Delete ${item.name}`}
                            onClick={() => {
                              deleteMenuItem(item.id);
                              toast.success(`Deleted ${item.name}`);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Inline Price Stepper */}
              {isEditing && (
                <div className="mt-3 rounded-xl border-1.5 border-[#09090B]/30 bg-[#FAF8F5] p-3 dark:border-[#B8FF00]/40 dark:bg-[#0B0C0E]">
                  <p className="mb-2 text-[14px] font-bold">
                    Editing: {item.portions[editingPortionIdx]?.label}
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[-10, -5, 5, 10].map((delta) => (
                      <button
                        key={delta}
                        type="button"
                        onClick={() => setDraftPrice((p) => Math.max(1, p + delta))}
                        className="tactile-btn rounded-lg border-1.5 border-[#E2E4E9] bg-[#FFFFFF] py-2 font-display text-[14px] font-bold hover:bg-[#E2E4E9]/40 dark:border-[#242832] dark:bg-[#131519]"
                      >
                        {delta > 0 ? `+ ₹${delta}` : `- ₹${Math.abs(delta)}`}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      value={draftPrice}
                      onChange={(e) => setDraftPrice(Number(e.target.value) || 0)}
                      className="font-display text-[18px] font-bold"
                    />
                    <Button variant="lime" onClick={() => handleSavePrice(item.id)}>
                      <Check className="h-4 w-4" />
                      Save
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Add New Dish Slide-Over Drawer */}
      <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogContent side="right">
          <DialogTitle>Add New Dish</DialogTitle>
          <p className="mt-1 text-[15px] text-[#475569] dark:text-[#94A3B8]">
            Photos are automatically compressed to &lt;80KB WebP on your device.
          </p>

          <form onSubmit={handleCreateDish} className="mt-5 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-[14px] font-semibold">Code</label>
                <Input
                  value={newCode}
                  maxLength={4}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  className="font-mono font-bold uppercase"
                  required
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-[14px] font-semibold">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as MenuCategory)}
                  className="flex min-h-[44px] w-full rounded-lg border-1.5 border-[#E2E4E9] bg-[#FFFFFF] px-3 text-[16px] font-medium dark:border-[#242832] dark:bg-[#0B0C0E]"
                >
                  {MENU_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[14px] font-semibold">
                Dish Name (English)
              </label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Appam with Vegetable Stew"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-[14px] font-semibold">
                Regional Name (Malayalam / Tamil)
              </label>
              <Input
                value={newRegional}
                onChange={(e) => setNewRegional(e.target.value)}
                placeholder="e.g. അപ്പം & വെജ് സ്റ്റൂ"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[14px] font-semibold">
                Dietary Type
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setNewIsVeg(true)}
                  className={`tactile-btn flex min-h-[44px] items-center justify-center gap-2 rounded-lg border-1.5 font-semibold ${
                    newIsVeg
                      ? 'border-[#09090B]/20 bg-[#B8FF00] text-[#09090B]'
                      : 'border-[#E2E4E9] bg-[#FAF8F5] dark:border-[#242832] dark:bg-[#0B0C0E]'
                  }`}
                >
                  <FssaiBadge isVeg={true} />
                  Pure Veg
                </button>
                <button
                  type="button"
                  onClick={() => setNewIsVeg(false)}
                  className={`tactile-btn flex min-h-[44px] items-center justify-center gap-2 rounded-lg border-1.5 font-semibold ${
                    !newIsVeg
                      ? 'border-[#09090B]/20 bg-[#B8FF00] text-[#09090B]'
                      : 'border-[#E2E4E9] bg-[#FAF8F5] dark:border-[#242832] dark:bg-[#0B0C0E]'
                  }`}
                >
                  <FssaiBadge isVeg={false} />
                  Non-Veg
                </button>
              </div>
            </div>

            {/* Portion Variants Builder */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-[14px] font-semibold">Portion Variants</label>
                <button
                  type="button"
                  onClick={() =>
                    setNewPortions((prev) => [...prev, { label: 'Half', price: 180 }])
                  }
                  className="text-[14px] font-bold underline"
                >
                  + Add Portion
                </button>
              </div>
              <div className="space-y-2">
                {newPortions.map((p, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      value={p.label}
                      placeholder="Quarter / Regular"
                      onChange={(e) =>
                        setNewPortions((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, label: e.target.value } : row
                          )
                        )
                      }
                    />
                    <Input
                      type="number"
                      min={1}
                      value={p.price}
                      onChange={(e) =>
                        setNewPortions((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, price: Number(e.target.value) } : row
                          )
                        )
                      }
                      className="w-28 font-display font-bold"
                    />
                    {newPortions.length > 1 && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={() =>
                          setNewPortions((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Canvas WebP Photo Compressor */}
            <div>
              <label className="mb-1.5 block text-[14px] font-semibold">
                Dish Photo (Optional)
              </label>
              <label className="tactile-btn flex cursor-pointer items-center justify-center gap-2 rounded-xl border-1.5 border-dashed border-[#E2E4E9] bg-[#FAF8F5] p-4 text-[15px] font-semibold hover:bg-[#E2E4E9]/30 dark:border-[#242832] dark:bg-[#0B0C0E]">
                <Upload className="h-5 w-5" />
                <span>{compressedInfo || 'Upload Photo (auto <80KB WebP)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
              {newImageUrl && (
                <img
                  src={newImageUrl}
                  alt="Preview"
                  className="mt-2 h-20 w-20 rounded-xl border-1.5 border-[#E2E4E9] object-cover"
                />
              )}
            </div>

            <Button type="submit" variant="lime" size="lg" className="w-full">
              Save Dish to Menu
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
