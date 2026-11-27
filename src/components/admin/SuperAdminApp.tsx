import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  KeyRound,
  Lock,
  Plus,
  Search,
  Shield,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { useWasloStore } from '../../store/useWasloStore';
import { RestaurantTenant } from '../../types/waslo';
import { compressImageToWebP } from '../../utils/imageCompressor';
import { CommandDeskSection } from '../ai/CommandDeskSection';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';

interface SuperAdminAppProps {
  onBackToOwnerPanel: () => void;
  onImpersonated: () => void;
}

const BRAND_SWATCHES = ['#B8FF00', '#10B981', '#F59E0B', '#38BDF8', '#09090B'];

function formatCreatedDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Created —';
  return `Created ${date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })}`;
}

export const SuperAdminApp: React.FC<SuperAdminAppProps> = ({
  onBackToOwnerPanel,
  onImpersonated,
}) => {
  const restaurants = useWasloStore((s) => s.restaurants);
  const unlocked = useWasloStore((s) => s.superAdminUnlocked);
  const hydrateAdminFromCloud = useWasloStore((s) => s.hydrateAdminFromCloud);
  const unlockSuperAdmin = useWasloStore((s) => s.unlockSuperAdmin);
  const lockSuperAdmin = useWasloStore((s) => s.lockSuperAdmin);
  const updateSuperAdminPasscode = useWasloStore(
    (s) => s.updateSuperAdminPasscode
  );
  const addRestaurant = useWasloStore((s) => s.addRestaurant);
  const updateRestaurantCredentials = useWasloStore(
    (s) => s.updateRestaurantCredentials
  );
  const toggleRestaurantStatus = useWasloStore((s) => s.toggleRestaurantStatus);
  const deleteRestaurant = useWasloStore((s) => s.deleteRestaurant);
  const impersonateRestaurant = useWasloStore((s) => s.impersonateRestaurant);

  useEffect(() => {
    void hydrateAdminFromCloud();
  }, [hydrateAdminFromCloud]);

  // 6-digit passcode gate for /farook
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [passcodeModalOpen, setPasscodeModalOpen] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const [search, setSearch] = useState('');
  const [adminSection, setAdminSection] = useState<'outlets' | 'desk'>('outlets');
  const [addOpen, setAddOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<RestaurantTenant | null>(null);

  // Add form state
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newTagline, setNewTagline] = useState('');
  const [newOwnerName, setNewOwnerName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Edit credentials & branding state
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editTagline, setEditTagline] = useState('');
  const [editLogoInitials, setEditLogoInitials] = useState('');
  const [editLogoUrl, setEditLogoUrl] = useState<string | undefined>(undefined);
  const [editBrandColor, setEditBrandColor] = useState('#B8FF00');
  const [editOwnerName, setEditOwnerName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');

  const filtered = restaurants.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.hubConfig.restaurantName.toLowerCase().includes(q) ||
      r.hubConfig.city.toLowerCase().includes(q) ||
      r.ownerUsername.toLowerCase().includes(q) ||
      r.ownerName.toLowerCase().includes(q)
    );
  });

  const handleAddRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newUsername.trim() || !newPassword.trim()) return;
    const res = await addRestaurant({
      restaurantName: newName,
      slug:
        newSlug.trim() ||
        newName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-'),
      city: newCity || 'Kerala, India',
      tagline: newTagline,
      ownerName: newOwnerName || 'Owner',
      ownerUsername: newUsername,
      ownerPassword: newPassword,
    });
    if (!res.success) {
      toast.error(res.error || 'Could not create restaurant');
      return;
    }
    toast.success(`Added ${newName.trim()}`);
    setAddOpen(false);
    setNewName('');
    setNewSlug('');
    setNewCity('');
    setNewTagline('');
    setNewOwnerName('');
    setNewUsername('');
    setNewPassword('');
  };

  const openEditModal = (tenant: RestaurantTenant) => {
    setEditingTenant(tenant);
    setEditName(tenant.hubConfig.restaurantName);
    setEditSlug(tenant.hubConfig.slug);
    setEditCity(tenant.hubConfig.city);
    setEditTagline(tenant.hubConfig.tagline);
    setEditLogoInitials(tenant.hubConfig.logoInitials);
    setEditLogoUrl(tenant.hubConfig.logoUrl);
    setEditBrandColor(tenant.hubConfig.brandColor || '#B8FF00');
    setEditOwnerName(tenant.ownerName);
    setEditUsername(tenant.ownerUsername);
    setEditPassword('');
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) {
      toast.error('Please upload an image under 10 MB.');
      return;
    }
    try {
      const { dataUrl } = await compressImageToWebP(file);
      setEditLogoUrl(dataUrl);
      toast.success('Brand logo updated');
    } catch {
      toast.error('Could not process logo image');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTenant) return;
    const res = await updateRestaurantCredentials(editingTenant.id, {
      restaurantName: editName,
      slug: editSlug,
      city: editCity,
      tagline: editTagline,
      logoInitials: editLogoInitials,
      logoUrl: editLogoUrl,
      brandColor: editBrandColor,
      ownerName: editOwnerName,
      ownerUsername: editUsername,
      ownerPassword: editPassword,
    });
    if (!res.success) {
      toast.error(res.error || 'Could not update restaurant');
      return;
    }
    toast.success(`Updated branding & credentials for ${editName}`);
    setEditingTenant(null);
  };

  const handleImpersonate = async (tenant: RestaurantTenant) => {
    await impersonateRestaurant(tenant.id);
    toast.success(`Impersonating ${tenant.hubConfig.restaurantName}`);
    onImpersonated();
  };

  const activeCount = restaurants.filter((r) => r.status === 'active').length;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await unlockSuperAdmin(pinInput.trim());
    if (res.success) {
      setPinError('');
      setPinInput('');
    } else {
      setPinError(res.error || 'Incorrect 6-digit passcode.');
    }
  };

  const handleUpdatePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPin.trim();
    if (!/^\d{6}$/.test(clean)) {
      toast.error('Passcode must be exactly 6 digits');
      return;
    }
    if (clean !== confirmPin.trim()) {
      toast.error('Passcodes do not match');
      return;
    }
    const res = await updateSuperAdminPasscode(clean);
    if (!res.success) {
      toast.error(res.error || 'Could not update passcode');
      return;
    }
    setPasscodeModalOpen(false);
    setNewPin('');
    setConfirmPin('');
    toast.success('Super Admin passcode updated');
  };

  if (!unlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#EFEFE9] px-4 text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]">
        <Card className="w-full max-w-sm rounded-3xl border-0 p-6 shadow-sm dark:border">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#09090B] text-[#B8FF00]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-center font-display text-xl font-extrabold tracking-tight">
            Admin Passcode
          </h1>
          <p className="mt-1 text-center text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            Enter the 6-digit passcode to access Waslo Admin
          </p>

          <form onSubmit={handleUnlock} className="mt-5 space-y-3.5">
            <Input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                setPinError('');
              }}
              placeholder="••••••"
              className="h-12 text-center font-mono text-2xl font-bold tracking-[0.4em]"
              autoFocus
              required
            />
            {pinError && (
              <p className="text-center text-[13px] font-semibold text-rose-600">
                {pinError}
              </p>
            )}
            <Button type="submit" variant="lime" className="w-full">
              Unlock
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={onBackToOwnerPanel}
            >
              Back to Owner View
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#EFEFE9] text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]">
      <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
        {/* Top Bar */}
        <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#09090B] text-[#B8FF00]">
              <Shield className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-extrabold tracking-tight sm:text-2xl">
                Waslo Super Admin
              </h1>
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] sm:text-[15px]">
                Manage outlets, brand logos, colors &amp; credentials
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-full bg-[#FFFFFF] p-1 shadow-sm dark:border dark:border-[#242832] dark:bg-[#131519]">
              <button
                type="button"
                onClick={() => setAdminSection('outlets')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-bold transition-colors ${
                  adminSection === 'outlets'
                    ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]'
                    : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8]'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Outlets
              </button>
              <button
                type="button"
                onClick={() => setAdminSection('desk')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-bold transition-colors ${
                  adminSection === 'desk'
                    ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]'
                    : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8]'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" />
                Command Desk
              </button>
            </div>
            <Button variant="outline" size="sm" onClick={onBackToOwnerPanel}>
              Owner View
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPasscodeModalOpen(true)}
            >
              <KeyRound className="h-4 w-4" />
              Passcode
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void lockSuperAdmin()}
              title="Lock Admin"
            >
              <Lock className="h-4 w-4" />
            </Button>
            <Button variant="lime" size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Restaurant
            </Button>
          </div>
        </header>

        {adminSection === 'desk' ? (
          <CommandDeskSection mode="admin" />
        ) : (
          <>
            {/* Summary Strip + Search */}
        <div className="mb-6 grid grid-cols-2 gap-3.5 md:grid-cols-4 md:gap-4">
          <Card className="rounded-3xl border-0 p-4 shadow-sm dark:border sm:p-5">
            <p className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8] sm:text-[14px]">
              Total Outlets
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums sm:text-3xl">
              {restaurants.length}
            </p>
          </Card>

          <Card className="rounded-3xl border-0 p-4 shadow-sm dark:border sm:p-5">
            <p className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8] sm:text-[14px]">
              Active Outlets
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums sm:text-3xl">
              {activeCount}
            </p>
          </Card>

          <div className="col-span-2 flex items-center">
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search restaurant, city, or username..."
                className="h-12 rounded-full border-0 bg-[#FFFFFF] pl-11 pr-5 shadow-sm dark:border dark:bg-[#131519] sm:h-14"
              />
            </div>
          </div>
        </div>

        {/* Outlets Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
          {filtered.map((tenant) => {
            return (
              <Card
                key={tenant.id}
                className="flex flex-col justify-between rounded-3xl border-0 p-5 shadow-sm dark:border sm:p-6"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    {tenant.hubConfig.logoUrl ? (
                      <img
                        src={tenant.hubConfig.logoUrl}
                        alt={tenant.hubConfig.restaurantName}
                        className="h-12 w-12 shrink-0 rounded-2xl object-cover"
                      />
                    ) : (
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-extrabold text-[#09090B]"
                        style={{
                          backgroundColor: tenant.hubConfig.brandColor || '#B8FF00',
                        }}
                      >
                        {tenant.hubConfig.logoInitials}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-display text-lg font-extrabold tracking-tight">
                          {tenant.hubConfig.restaurantName}
                        </h2>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-bold ${
                            tenant.status === 'active'
                              ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              tenant.status === 'active'
                                ? 'bg-[#B8FF00]'
                                : 'bg-rose-500'
                            }`}
                          />
                          {tenant.status === 'active' ? 'Active' : 'Suspended'}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                        {tenant.hubConfig.city} • {formatCreatedDate(tenant.createdAt)} •{' '}
                        <a
                          href={`/menu/${tenant.hubConfig.slug}?table=04`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-[13px] underline hover:text-[#0F172A] dark:hover:text-[#F8FAFC]"
                        >
                          /menu/{tenant.hubConfig.slug}
                        </a>
                      </p>
                    </div>
                  </div>

                  {/* Credentials Box */}
                  <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl bg-[#EFEFE9]/75 p-4 dark:bg-[#0B0C0E] sm:grid-cols-2">
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                        Owner Username
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[14px] font-bold">
                        {tenant.ownerUsername}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                        Password
                      </p>
                      <p className="mt-0.5 font-mono text-[13px] font-semibold text-[#64748B]">
                        Encrypted (reset in Edit)
                      </p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(tenant)}
                    >
                      <KeyRound className="h-4 w-4" />
                      Brand &amp; Access
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        toggleRestaurantStatus(tenant.id);
                        toast.success(
                          tenant.status === 'active'
                            ? `${tenant.hubConfig.restaurantName} suspended`
                            : `${tenant.hubConfig.restaurantName} activated`
                        );
                      }}
                    >
                      {tenant.status === 'active' ? 'Suspend' : 'Activate'}
                    </Button>
                    {restaurants.length > 1 && (
                      <Button
                        variant="destructive"
                        size="icon"
                        aria-label={`Delete ${tenant.hubConfig.restaurantName}`}
                        title="Delete restaurant"
                        onClick={() => {
                          deleteRestaurant(tenant.id);
                          toast.success(`Deleted ${tenant.hubConfig.restaurantName}`);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => handleImpersonate(tenant)}
                  >
                    <Building2 className="h-4 w-4" />
                    Impersonate
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
          </>
        )}
      </div>

      {/* Add Restaurant Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogTitle>Add New Restaurant</DialogTitle>
          <form onSubmit={handleAddRestaurant} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-[14px] font-semibold">
                Restaurant Name
              </label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Paragon Spice House"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[14px] font-semibold">URL Slug</label>
                <Input
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  placeholder="paragon-spice"
                />
              </div>
              <div>
                <label className="mb-1 block text-[14px] font-semibold">City</label>
                <Input
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="Kochi, Kerala"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[14px] font-semibold">Tagline</label>
              <Input
                value={newTagline}
                onChange={(e) => setNewTagline(e.target.value)}
                placeholder="Authentic Malabar Kitchen"
              />
            </div>

            <div className="border-t border-[#E5E5DF] pt-3 dark:border-[#242832]">
              <p className="mb-2 font-display text-[15px] font-bold">
                Owner Login Credentials
              </p>
              <div className="space-y-3">
                <Input
                  value={newOwnerName}
                  onChange={(e) => setNewOwnerName(e.target.value)}
                  placeholder="Owner Full Name"
                  required
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Username"
                    required
                  />
                  <Input
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Password"
                    required
                  />
                </div>
              </div>
            </div>

            <Button type="submit" variant="lime" className="w-full">
              Create Restaurant Outlet
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Branding & Credentials Modal */}
      <Dialog
        open={!!editingTenant}
        onOpenChange={(open) => !open && setEditingTenant(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogTitle>Edit Brand, Logo &amp; Access</DialogTitle>
          <form onSubmit={handleSaveEdit} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-[14px] font-semibold">
                Restaurant Name
              </label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[14px] font-semibold">Slug</label>
                <Input
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-[14px] font-semibold">City</label>
                <Input
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[14px] font-semibold">Tagline</label>
              <Input
                value={editTagline}
                onChange={(e) => setEditTagline(e.target.value)}
              />
            </div>

            {/* Logo & Brand Color */}
            <div className="rounded-2xl bg-[#EFEFE9]/75 p-3.5 dark:bg-[#0B0C0E]">
              <p className="mb-2.5 font-display text-[15px] font-bold">
                Logo &amp; Brand Color
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <div className="w-24">
                  <label className="mb-1 block text-[12px] font-semibold">
                    Initials
                  </label>
                  <Input
                    value={editLogoInitials}
                    maxLength={3}
                    onChange={(e) => setEditLogoInitials(e.target.value.toUpperCase())}
                    className="text-center font-display font-bold uppercase"
                  />
                </div>

                <div className="flex-1">
                  <label className="mb-1 block text-[12px] font-semibold">
                    Logo Image (optional)
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="tactile-btn inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-[#E5E5DF] bg-[#FFFFFF] px-3 text-[13px] font-semibold dark:border-[#242832] dark:bg-[#131519]">
                      <Upload className="h-4 w-4" />
                      Upload Logo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                    {editLogoUrl && (
                      <button
                        type="button"
                        onClick={() => setEditLogoUrl(undefined)}
                        className="text-[13px] font-semibold text-rose-600 underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-3">
                <label className="mb-1.5 block text-[12px] font-semibold">
                  Brand Accent Color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {BRAND_SWATCHES.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Select color ${color}`}
                      onClick={() => setEditBrandColor(color)}
                      className={`h-9 w-9 rounded-full border-2 ${
                        editBrandColor.toLowerCase() === color.toLowerCase()
                          ? 'border-[#09090B] scale-110 dark:border-[#FFFFFF]'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  <Input
                    value={editBrandColor}
                    onChange={(e) => setEditBrandColor(e.target.value)}
                    className="h-9 w-28 font-mono text-[13px]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[14px] font-semibold">
                Owner Name
              </label>
              <Input
                value={editOwnerName}
                onChange={(e) => setEditOwnerName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[14px] font-semibold">
                  Username
                </label>
                <Input
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="font-mono"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-[14px] font-semibold">
                  New Password (optional)
                </label>
                <Input
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Leave blank to keep existing"
                  className="font-mono"
                />
              </div>
            </div>

            <Button type="submit" variant="lime" className="w-full">
              Save Brand &amp; Credentials
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Change 6-Digit Super Admin Passcode Modal */}
      <Dialog open={passcodeModalOpen} onOpenChange={setPasscodeModalOpen}>
        <DialogContent>
          <DialogTitle>Change 6-Digit Passcode</DialogTitle>
          <form onSubmit={handleUpdatePasscode} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-[14px] font-semibold">
                New 6-Digit Passcode
              </label>
              <Input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) =>
                  setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                placeholder="6 digits"
                className="font-mono text-lg tracking-widest"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-[14px] font-semibold">
                Confirm Passcode
              </label>
              <Input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmPin}
                onChange={(e) =>
                  setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                placeholder="Re-enter 6 digits"
                className="font-mono text-lg tracking-widest"
                required
              />
            </div>
            <Button type="submit" variant="lime" className="w-full">
              Update Passcode
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
