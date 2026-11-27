import React, { useState } from 'react';
import {
  Award,
  ExternalLink,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Power,
  QrCode,
  Search,
  Settings,
  Terminal,
  UtensilsCrossed,
} from 'lucide-react';
import { toast } from 'sonner';
import { useWasloStore } from '../../store/useWasloStore';
import { StylizedQrCode } from '../StylizedQrCode';
import { CommandDeskSection } from '../ai/CommandDeskSection';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { HubSettings } from './HubSettings';
import { LoyaltyAndFeedback } from './LoyaltyAndFeedback';
import { MenuManager } from './MenuManager';
import { StockToggleGrid } from './StockToggleGrid';

type OwnerTab = 'overview' | 'menu' | 'stock' | 'loyalty' | 'settings' | 'desk';

interface OwnerAppProps {
  onOpenSuperAdmin: () => void;
}

const NAV_ITEMS: {
  id: OwnerTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: LayoutGrid },
  { id: 'menu', label: 'Menu & Prices', shortLabel: 'Menu', icon: UtensilsCrossed },
  { id: 'stock', label: 'Stock On / Off', shortLabel: 'Stock', icon: Power },
  { id: 'loyalty', label: 'Loyalty & Inbox', shortLabel: 'Loyalty', icon: Award },
  { id: 'settings', label: 'QR & Settings', shortLabel: 'Settings', icon: Settings },
  { id: 'desk', label: 'Command Desk', shortLabel: 'Desk', icon: Terminal },
];

export const OwnerApp: React.FC<OwnerAppProps> = ({ onOpenSuperAdmin }) => {
  const [activeTab, setActiveTab] = useState<OwnerTab>('overview');
  const [quickSearch, setQuickSearch] = useState('');

  const restaurant = useWasloStore((s) => s.getActiveRestaurant());
  const impersonatingFromAdmin = useWasloStore((s) => s.impersonatingFromAdmin);
  const exitImpersonation = useWasloStore((s) => s.exitImpersonation);
  const logoutOwner = useWasloStore((s) => s.logoutOwner);
  const toggleItemAvailability = useWasloStore((s) => s.toggleItemAvailability);
  const updateHubConfig = useWasloStore((s) => s.updateHubConfig);

  const { hubConfig, menuItems, loyaltyProfiles, feedbackEntries, ownerName } =
    restaurant;

  const availableCount = menuItems.filter((m) => m.available).length;
  const soldOutCount = menuItems.length - availableCount;
  const openFeedbackCount = feedbackEntries.filter((f) => !f.resolved).length;

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSearch.trim()) return;
    setActiveTab('menu');
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#EFEFE9] text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]">
      <div className="mx-auto max-w-[1360px] px-4 pb-24 pt-4 md:px-8 md:pb-10 md:pt-7">
        {/* Top Header */}
        <header className="mb-6 flex items-center justify-between gap-3 md:mb-7">
          <div className="flex min-w-0 items-center gap-3">
            {hubConfig.logoUrl ? (
              <img
                src={hubConfig.logoUrl}
                alt={hubConfig.restaurantName}
                className="h-11 w-11 shrink-0 rounded-2xl object-cover shadow-sm md:h-12 md:w-12"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFFFFF] font-display text-base font-extrabold text-[#09090B] shadow-sm dark:border dark:border-[#242832] dark:bg-[#131519] dark:text-[#F8FAFC] md:h-12 md:w-12 md:text-lg">
                {hubConfig.logoInitials}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-extrabold tracking-tight sm:text-2xl">
                Hello, {ownerName}!
              </h1>
              <p className="truncate text-[13px] text-[#64748B] dark:text-[#94A3B8] sm:text-[15px]">
                {hubConfig.restaurantName} • {hubConfig.city}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Desktop-only Pill Search Bar (hidden on mobile to keep header clean) */}
            <form
              onSubmit={handleQuickSearchSubmit}
              className="hidden h-12 items-center rounded-full bg-[#FFFFFF] pl-4 pr-1.5 shadow-sm dark:border dark:border-[#242832] dark:bg-[#131519] md:flex md:w-64 lg:w-72"
            >
              <input
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search menu..."
                className="w-full bg-transparent text-[15px] outline-none placeholder:text-[#64748B]"
              />
              <button
                type="submit"
                aria-label="Search"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]"
              >
                <Search className="h-4 w-4" />
              </button>
            </form>

            {impersonatingFromAdmin && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => {
                  exitImpersonation();
                  onOpenSuperAdmin();
                }}
              >
                Exit
              </Button>
            )}

            {/* Primary CTA (10% Brand Accent) — Opens Published Menu in a new tab */}
            <a
              href={`/menu/${hubConfig.slug}?table=04`}
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-btn inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 font-sans text-[14px] font-bold text-[#09090B] shadow-sm sm:h-12 sm:px-5 sm:text-[15px]"
              style={{ backgroundColor: hubConfig.brandColor || '#B8FF00' }}
            >
              <span>Published</span>
              <span className="hidden sm:inline">Menu</span>
              <ExternalLink className="h-4 w-4" />
            </a>

            {!impersonatingFromAdmin && (
              <button
                type="button"
                onClick={logoutOwner}
                title="Sign Out"
                aria-label="Sign Out"
                className="tactile-btn inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FFFFFF] text-[#64748B] shadow-sm hover:text-[#0F172A] dark:border dark:border-[#242832] dark:bg-[#131519] dark:text-[#94A3B8] sm:h-12 sm:w-12"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        {/* Body: Floating Left Pill Rail (Desktop) + Main Canvas */}
        <div className="flex items-start gap-6">
          {/* Desktop Floating Pill Rail */}
          <aside className="sticky top-6 hidden w-[72px] shrink-0 flex-col items-center justify-between gap-6 rounded-full bg-[#FFFFFF] py-3.5 shadow-sm dark:border dark:border-[#242832] dark:bg-[#131519] md:flex">
            <nav className="flex flex-col items-center gap-2.5" aria-label="Owner Rail">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    onClick={() => setActiveTab(item.id)}
                    className={`tactile-btn flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                      active
                        ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]'
                        : 'text-[#64748B] hover:bg-[#EFEFE9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1C1F26] dark:hover:text-[#F8FAFC]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                );
              })}
            </nav>

            <div className="flex flex-col items-center border-t border-[#E5E5DF] pt-3 dark:border-[#242832]">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-full font-display text-[13px] font-extrabold text-[#09090B]"
                style={{ backgroundColor: hubConfig.brandColor || '#B8FF00' }}
              >
                {hubConfig.logoInitials}
              </div>
            </div>
          </aside>

          {/* Main Workspace */}
          <main className="min-w-0 flex-1">
            {activeTab === 'overview' && (
              <div className="space-y-5 md:space-y-6">
                {/* Top 4 Stat Cards */}
                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-4">
                  <Card className="rounded-3xl border-0 p-4 shadow-sm dark:border sm:p-5">
                    <p className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8] sm:text-[14px]">
                      Available Dishes
                    </p>
                    <p className="mt-1.5 font-display text-2xl font-extrabold tabular-nums sm:text-3xl">
                      {availableCount}
                    </p>
                  </Card>

                  <Card className="rounded-3xl border-0 p-4 shadow-sm dark:border sm:p-5">
                    <p className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8] sm:text-[14px]">
                      Sold Out
                    </p>
                    <p className="mt-1.5 font-display text-2xl font-extrabold tabular-nums sm:text-3xl">
                      {soldOutCount}
                    </p>
                  </Card>

                  <Card className="rounded-3xl border-0 p-4 shadow-sm dark:border sm:p-5">
                    <p className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8] sm:text-[14px]">
                      Loyalty Cards
                    </p>
                    <p className="mt-1.5 font-display text-2xl font-extrabold tabular-nums sm:text-3xl">
                      {loyaltyProfiles.length}
                    </p>
                  </Card>

                  <button
                    type="button"
                    onClick={() => {
                      updateHubConfig({ isOpen: !hubConfig.isOpen });
                      toast.success(
                        hubConfig.isOpen ? 'Outlet marked Closed' : 'Outlet marked Open'
                      );
                    }}
                    className="tactile-btn rounded-3xl bg-[#09090B] p-4 text-left text-[#FFFFFF] shadow-sm dark:border dark:border-[#242832] sm:p-5"
                  >
                    <p className="text-[13px] font-medium text-[#94A3B8] sm:text-[14px]">
                      Outlet Status
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: hubConfig.isOpen
                            ? hubConfig.brandColor || '#B8FF00'
                            : '#F43F5E',
                        }}
                      />
                      <span className="truncate font-display text-xl font-extrabold sm:text-2xl">
                        {hubConfig.isOpen ? 'Open Now' : 'Closed'}
                      </span>
                    </div>
                  </button>
                </div>

                {/* Middle Bento */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
                  {/* Left 2 cols: Quick Stock & Menu */}
                  <Card className="rounded-3xl border-0 p-5 shadow-sm dark:border sm:p-6 lg:col-span-2">
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-display text-lg font-bold sm:text-xl">
                          Quick Stock &amp; Menu
                        </h2>
                        <p className="hidden text-[14px] text-[#64748B] dark:text-[#94A3B8] sm:block">
                          Flip availability or jump to edit prices
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0 rounded-full"
                        onClick={() => setActiveTab('menu')}
                      >
                        Manage →
                      </Button>
                    </div>

                    <div className="space-y-2.5">
                      {menuItems.slice(0, 5).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 rounded-2xl bg-[#EFEFE9]/65 px-3.5 py-3 dark:bg-[#0B0C0E] sm:px-4"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="shrink-0 font-mono text-[12px] font-bold text-[#64748B] sm:text-[13px]">
                                {item.code}
                              </span>
                              <p className="truncate font-display text-[15px] font-bold sm:text-[16px]">
                                {item.name}
                              </p>
                            </div>
                            <p className="truncate text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                              ₹{item.portions[0]?.price} • {item.regionalName}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleItemAvailability(item.id)}
                            className={`tactile-btn shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold sm:px-3.5 sm:text-[13px] ${
                              item.available
                                ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                            }`}
                          >
                            {item.available ? 'Available' : 'Sold Out'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </Card>

                  {/* Right col: Stylized Table QR Preview (Hidden on mobile to reduce clutter; accessible in Settings tab) */}
                  <Card className="hidden flex-col justify-between rounded-3xl border-0 p-6 shadow-sm dark:border lg:flex">
                    <div>
                      <div className="flex items-center justify-between">
                        <h2 className="font-display text-xl font-bold">Table 04 QR</h2>
                        <QrCode className="h-5 w-5 text-[#64748B]" />
                      </div>
                      <p className="mt-1 text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                        Style: <span className="font-semibold capitalize">{hubConfig.qrStyle}</span>
                      </p>

                      <div className="mt-4 flex justify-center rounded-2xl bg-[#EFEFE9]/60 p-4 dark:bg-[#0B0C0E]">
                        <StylizedQrCode
                          value={`${
                            typeof window !== 'undefined'
                              ? window.location.origin
                              : 'https://waslo.in'
                          }/menu/${hubConfig.slug}?table=04`}
                          size={152}
                          preset={hubConfig.qrStyle}
                          centerLabel={hubConfig.logoInitials}
                        />
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      className="mt-4 w-full rounded-full"
                      onClick={() => setActiveTab('settings')}
                    >
                      Customize QR Style →
                    </Button>
                  </Card>
                </div>

                {/* Bottom Row: Open Suggestions */}
                <Card className="rounded-3xl border-0 p-5 shadow-sm dark:border sm:p-6">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <MessageSquare className="h-5 w-5 shrink-0 text-[#64748B]" />
                      <h2 className="truncate font-display text-lg font-bold sm:text-xl">
                        Suggestions ({openFeedbackCount} Open)
                      </h2>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0 rounded-full"
                      onClick={() => setActiveTab('loyalty')}
                    >
                      Inbox →
                    </Button>
                  </div>

                  {feedbackEntries.length === 0 ? (
                    <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                      No table feedback yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {feedbackEntries.slice(0, 2).map((fb) => (
                        <div
                          key={fb.id}
                          className="rounded-2xl bg-[#EFEFE9]/65 p-4 dark:bg-[#0B0C0E]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-[#09090B] px-2.5 py-0.5 font-mono text-[12px] font-bold text-[#FFFFFF]">
                              T-{fb.tableNumber}
                            </span>
                            <span className="truncate font-display text-[15px] font-bold">
                              {fb.customerName || 'Guest'}
                            </span>
                            <span className="text-[13px] font-bold text-[#64748B]">
                              {fb.rating}★
                            </span>
                          </div>
                          <p className="mt-2 text-[14px] text-[#0F172A] dark:text-[#F8FAFC]">
                            {fb.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            )}

            {activeTab === 'menu' && <MenuManager />}
            {activeTab === 'stock' && <StockToggleGrid />}
            {activeTab === 'loyalty' && <LoyaltyAndFeedback />}
            {activeTab === 'settings' && <HubSettings />}
            {activeTab === 'desk' && <CommandDeskSection mode="owner" />}
          </main>
        </div>
      </div>

      {/* Mobile 6-Tab Bottom Navigation (<768px) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-[#E5E5DF] bg-[#FFFFFF] px-1 py-1.5 dark:border-[#242832] dark:bg-[#131519] md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-bold ${
                active
                  ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
