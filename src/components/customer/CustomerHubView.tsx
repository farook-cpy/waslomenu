import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronRight,
  Copy,
  Gamepad2,
  LogOut,
  MessageSquare,
  Star,
  UtensilsCrossed,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import { sanitizeExternalUrl } from '../../lib/url';
import { useWasloStore } from '../../store/useWasloStore';
import { SocialIconsRow } from '../SocialIconsRow';
import { StylizedQrCode } from '../StylizedQrCode';
import { Button } from '../ui/button';
import { Drawer, DrawerContent, DrawerTitle } from '../ui/drawer';
import { Input } from '../ui/input';
import { CustomerMenuSheet } from './CustomerMenuSheet';
import { TableGamesSheet } from './TableGamesSheet';

interface CustomerHubViewProps {
  tableNumber: string;
  showOwnerBackButton?: boolean;
  onBackToOwner?: () => void;
}

export const CustomerHubView: React.FC<CustomerHubViewProps> = ({
  tableNumber,
  showOwnerBackButton = false,
  onBackToOwner,
}) => {
  const restaurant = useWasloStore((s) => s.getActiveRestaurant());
  const activeCustomerId = useWasloStore((s) => s.activeCustomerId);
  const registerCustomerLoyalty = useWasloStore((s) => s.registerCustomerLoyalty);
  const loginCustomerLoyalty = useWasloStore((s) => s.loginCustomerLoyalty);
  const logoutCustomerLoyalty = useWasloStore((s) => s.logoutCustomerLoyalty);
  const submitFeedback = useWasloStore((s) => s.submitFeedback);

  const hubConfig = restaurant.hubConfig;
  const loyaltyProfiles = restaurant.loyaltyProfiles;

  const [showSplash, setShowSplash] = useState(true);
  const [viewMode, setViewMode] = useState<'hub' | 'menu'>('hub');
  const [loyaltyOpen, setLoyaltyOpen] = useState(false);
  const [wifiOpen, setWifiOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);

  // Loyalty Auth state (Sign In vs New Card)
  const [loyaltyAuthTab, setLoyaltyAuthTab] = useState<'signin' | 'signup'>('signup');
  const [loyaltyName, setLoyaltyName] = useState('');
  const [loyaltyEmail, setLoyaltyEmail] = useState('');
  const [loyaltyPasscode, setLoyaltyPasscode] = useState('');
  const [loyaltyError, setLoyaltyError] = useState('');

  const [wifiCopied, setWifiCopied] = useState(false);
  const [rating, setRating] = useState(4);
  const [feedbackName, setFeedbackName] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), 380);
    return () => window.clearTimeout(timer);
  }, []);

  const activeProfile =
    loyaltyProfiles.find((p) => p.customerId === activeCustomerId) ?? null;

  if (showSplash) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col items-center justify-center bg-[#F2F2F7] px-6 text-center text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]">
        {hubConfig.logoUrl ? (
          <img
            src={hubConfig.logoUrl}
            alt={hubConfig.restaurantName}
            className="h-20 w-20 rounded-full border-2 border-[#09090B] object-cover shadow-sm"
          />
        ) : (
          <div
            className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#09090B] font-display text-2xl font-extrabold text-[#09090B] shadow-sm"
            style={{ backgroundColor: hubConfig.brandColor || '#B8FF00' }}
          >
            {hubConfig.logoInitials}
          </div>
        )}
        <h1 className="mt-4 font-display text-xl font-extrabold tracking-tight">
          {hubConfig.restaurantName}
        </h1>
        <p className="mt-1 font-mono text-[13px] font-semibold text-[#64748B]">
          Table {tableNumber}
        </p>
      </div>
    );
  }

  if (viewMode === 'menu') {
    return (
      <CustomerMenuSheet
        tableNumber={tableNumber}
        onBackToHub={() => setViewMode('hub')}
      />
    );
  }

  const handleCopyWifi = async () => {
    try {
      await navigator.clipboard.writeText(hubConfig.wifiPassword);
      setWifiCopied(true);
      toast.success('Wi-Fi password copied');
      setTimeout(() => setWifiCopied(false), 2500);
    } catch {
      toast.error('Please copy the password manually');
    }
  };

  const handleLoyaltySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoyaltyError('');

    if (loyaltyAuthTab === 'signup') {
      const res = await registerCustomerLoyalty({
        name: loyaltyName,
        email: loyaltyEmail,
        passcode: loyaltyPasscode,
      });
      if (!res.success || !res.profile) {
        setLoyaltyError(res.error || 'Could not create card.');
        return;
      }
      setLoyaltyName('');
      setLoyaltyEmail('');
      setLoyaltyPasscode('');
      toast.success(`Welcome, ${res.profile.name}! Stamp 1 added.`);
    } else {
      const res = await loginCustomerLoyalty({
        email: loyaltyEmail,
        passcode: loyaltyPasscode,
      });
      if (!res.success || !res.profile) {
        setLoyaltyError(res.error || 'Invalid email or passcode.');
        return;
      }
      setLoyaltyEmail('');
      setLoyaltyPasscode('');
      toast.success(`Welcome back, ${res.profile.name}!`);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackMessage.trim()) return;
    const res = await submitFeedback({
      tableNumber,
      customerName: feedbackName.trim() || undefined,
      rating,
      message: feedbackMessage.trim(),
    });
    if (!res.success) {
      toast.error(res.error || 'Could not submit feedback.');
      return;
    }
    setFeedbackSent(true);
    setFeedbackMessage('');
    toast.success('Thank you! Your note was sent to the owner.');
  };

  const wifiQrValue = `WIFI:T:WPA;S:${hubConfig.wifiSsid};P:${hubConfig.wifiPassword};;`;

  return (
    <div className="mx-auto min-h-screen w-full max-w-[440px] bg-[#F2F2F7] pb-12 text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]">
      {showOwnerBackButton && onBackToOwner && (
        <div className="flex items-center justify-between border-b border-[#E5E5EA] bg-[#FFFFFF] px-4 py-2.5 dark:border-[#242832] dark:bg-[#131519]">
          <button
            type="button"
            onClick={onBackToOwner}
            className="tactile-btn inline-flex items-center gap-1.5 rounded-full bg-[#F2F2F7] px-3 py-1.5 text-[14px] font-semibold dark:bg-[#0B0C0E]"
          >
            <ArrowLeft className="h-4 w-4" />
            Owner
          </button>
          <span className="font-mono text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            Table {tableNumber}
          </span>
        </div>
      )}

      {/* Header Banner */}
      <div className="relative h-40 w-full overflow-hidden bg-[#131519]">
        {hubConfig.coverImageUrl ? (
          <img
            src={hubConfig.coverImageUrl}
            alt={hubConfig.restaurantName}
            className="h-full w-full object-cover opacity-85"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/70 via-transparent to-transparent" />
        <div className="absolute right-4 top-4">
          <span className="inline-flex items-center rounded-full bg-[#09090B]/90 px-3.5 py-1.5 font-mono text-[13px] font-bold text-[#F8FAFC]">
            Table {tableNumber}
          </span>
        </div>
      </div>

      <div className="px-4">
        {/* Identity Card */}
        <div className="-mt-10 relative rounded-3xl bg-[#FFFFFF] p-5 shadow-sm dark:border dark:border-[#242832] dark:bg-[#131519]">
          <div className="flex items-start gap-3.5">
            {hubConfig.logoUrl ? (
              <img
                src={hubConfig.logoUrl}
                alt={hubConfig.restaurantName}
                className="h-16 w-16 shrink-0 rounded-full border-2 border-[#09090B] object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#09090B] font-display text-xl font-extrabold text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]">
                {hubConfig.logoInitials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-bold ${
                    hubConfig.isOpen
                      ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: hubConfig.isOpen
                        ? hubConfig.brandColor || '#B8FF00'
                        : '#F43F5E',
                    }}
                  />
                  {hubConfig.isOpen ? 'Open Now' : 'Closed'}
                </span>
              </div>
              <h1 className="mt-1.5 font-display text-xl font-extrabold tracking-tight">
                {hubConfig.restaurantName}
              </h1>
              <p className="mt-0.5 text-[14px] leading-snug text-[#64748B] dark:text-[#94A3B8]">
                {hubConfig.tagline}
              </p>
              <SocialIconsRow links={hubConfig.socialLinks} className="mt-3" />
            </div>
          </div>
        </div>

        {/* Primary Action: View Menu */}
        {hubConfig.enabledActions.menu && (
          <button
            type="button"
            onClick={() => setViewMode('menu')}
            className="tactile-btn mt-4 flex w-full items-center justify-between rounded-3xl px-5 py-4 text-left text-[#09090B] shadow-sm"
            style={{ backgroundColor: hubConfig.brandColor || '#B8FF00' }}
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#09090B] text-[#FFFFFF]">
                <UtensilsCrossed className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-[18px] font-extrabold tracking-tight">
                  View Menu
                </p>
                <p className="text-[14px] font-semibold text-[#09090B]/75">
                  Browse dishes &amp; live availability
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5" />
          </button>
        )}

        {/* iOS Grouped Table Card: Loyalty + Games */}
        <div className="mt-4 overflow-hidden rounded-3xl bg-[#FFFFFF] shadow-sm divide-y divide-[#E5E5EA] dark:border dark:border-[#242832] dark:bg-[#131519] dark:divide-[#242832]">
          {hubConfig.enabledActions.loyalty && (
            <button
              type="button"
              onClick={() => {
                setLoyaltyError('');
                setLoyaltyOpen(true);
              }}
              className="tactile-btn flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#FAFAFA] dark:hover:bg-[#1A1D24]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F2F2F7] text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]">
                  <Award className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[16px] font-bold">
                    Your Loyalty Card
                  </p>
                  <p className="truncate text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    {activeProfile
                      ? `${activeProfile.name} • ${activeProfile.stamps}/${hubConfig.loyaltyGoal} stamps`
                      : `Collect ${hubConfig.loyaltyGoal} stamps for ${hubConfig.loyaltyRewardText}`}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-[#09090B] px-2.5 py-0.5 font-mono text-[13px] font-bold text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]">
                {activeProfile
                  ? `${activeProfile.stamps}/${hubConfig.loyaltyGoal}`
                  : `Sign in`}
              </span>
            </button>
          )}

          {hubConfig.enabledActions.games && (
            <button
              type="button"
              onClick={() => setGamesOpen(true)}
              className="tactile-btn flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#FAFAFA] dark:hover:bg-[#1A1D24]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F2F2F7] text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]">
                  <Gamepad2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[16px] font-bold">
                    Play While You Wait
                  </p>
                  <p className="truncate text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    Tic-Tac-Toe &amp; Mini Sudoku
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-[#64748B]" />
            </button>
          )}
        </div>

        {/* iOS Grouped Table Card: Wi-Fi, Review, Feedback */}
        <div className="mt-4 overflow-hidden rounded-3xl bg-[#FFFFFF] shadow-sm divide-y divide-[#E5E5EA] dark:border dark:border-[#242832] dark:bg-[#131519] dark:divide-[#242832]">
          {hubConfig.enabledActions.wifi && (
            <button
              type="button"
              onClick={() => setWifiOpen(true)}
              className="tactile-btn flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#FAFAFA] dark:hover:bg-[#1A1D24]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F2F2F7] dark:bg-[#0B0C0E]">
                  <Wifi className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[16px] font-bold">Café Wi-Fi</p>
                  <p className="truncate text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    {hubConfig.wifiSsid}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-[#64748B]" />
            </button>
          )}

          {hubConfig.enabledActions.review && sanitizeExternalUrl(hubConfig.googleReviewUrl) && (
            <a
              href={sanitizeExternalUrl(hubConfig.googleReviewUrl) ?? '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-btn flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#FAFAFA] dark:hover:bg-[#1A1D24]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F2F2F7] dark:bg-[#0B0C0E]">
                  <Star className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[16px] font-bold">
                    Leave a Google Review
                  </p>
                  <p className="truncate text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    Enjoyed your visit? Rate us
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-[#64748B]" />
            </a>
          )}

          {hubConfig.enabledActions.feedback && (
            <button
              type="button"
              onClick={() => {
                setFeedbackSent(false);
                setFeedbackOpen(true);
              }}
              className="tactile-btn flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#FAFAFA] dark:hover:bg-[#1A1D24]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F2F2F7] dark:bg-[#0B0C0E]">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[16px] font-bold">
                    Share Private Feedback
                  </p>
                  <p className="truncate text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    Goes directly to the owner
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-[#64748B]" />
            </button>
          )}
        </div>

        <footer className="mt-8 text-center">
          <span className="inline-flex items-center rounded-full bg-[#FFFFFF] px-3.5 py-1.5 text-[13px] font-semibold text-[#64748B] shadow-sm dark:border dark:border-[#242832] dark:bg-[#131519] dark:text-[#94A3B8]">
            {hubConfig.restaurantName}
          </span>
        </footer>
      </div>

      {/* Loyalty Bottom Sheet (Name + Email + Passcode Login / Sign Up) */}
      <Drawer open={loyaltyOpen} onOpenChange={setLoyaltyOpen}>
        <DrawerContent>
          <DrawerTitle>Your Loyalty Card</DrawerTitle>
          <p className="mt-1 text-[15px] text-[#64748B] dark:text-[#94A3B8]">
            Collect {hubConfig.loyaltyGoal} stamps for {hubConfig.loyaltyRewardText}.
          </p>

          {!activeProfile ? (
            <div className="mt-4 space-y-4">
              {/* iOS Segmented Control */}
              <div className="grid grid-cols-2 rounded-2xl bg-[#F2F2F7] p-1 dark:bg-[#0B0C0E]">
                <button
                  type="button"
                  onClick={() => {
                    setLoyaltyAuthTab('signup');
                    setLoyaltyError('');
                  }}
                  className={`rounded-xl py-2 text-[14px] font-bold ${
                    loyaltyAuthTab === 'signup'
                      ? 'bg-[#FFFFFF] text-[#0F172A] shadow-sm dark:bg-[#131519] dark:text-[#F8FAFC]'
                      : 'text-[#64748B]'
                  }`}
                >
                  New Card
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoyaltyAuthTab('signin');
                    setLoyaltyError('');
                  }}
                  className={`rounded-xl py-2 text-[14px] font-bold ${
                    loyaltyAuthTab === 'signin'
                      ? 'bg-[#FFFFFF] text-[#0F172A] shadow-sm dark:bg-[#131519] dark:text-[#F8FAFC]'
                      : 'text-[#64748B]'
                  }`}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleLoyaltySubmit} className="space-y-3">
                {loyaltyAuthTab === 'signup' && (
                  <Input
                    value={loyaltyName}
                    onChange={(e) => setLoyaltyName(e.target.value)}
                    placeholder="Your Name (e.g. Arjun Menon)"
                    required
                  />
                )}
                <Input
                  type="email"
                  value={loyaltyEmail}
                  onChange={(e) => setLoyaltyEmail(e.target.value)}
                  placeholder="Email address"
                  required
                />
                <Input
                  type="password"
                  inputMode="numeric"
                  minLength={4}
                  maxLength={8}
                  value={loyaltyPasscode}
                  onChange={(e) => setLoyaltyPasscode(e.target.value)}
                  placeholder="4-digit passcode (so you can sign in next visit)"
                  required
                />

                {loyaltyError && (
                  <p className="text-[14px] font-medium text-rose-600">
                    {loyaltyError}
                  </p>
                )}

                <Button type="submit" variant="lime" className="w-full">
                  {loyaltyAuthTab === 'signup'
                    ? 'Create My Stamp Card'
                    : 'Open My Stamp Card'}
                </Button>
              </form>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              <div className="flex items-center justify-between rounded-2xl bg-[#F2F2F7] p-3.5 dark:bg-[#0B0C0E]">
                <div className="min-w-0">
                  <p className="truncate font-display text-[17px] font-bold">
                    {activeProfile.name}
                  </p>
                  <p className="truncate text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    {activeProfile.email} •{' '}
                    <span className="font-mono font-bold">
                      {activeProfile.customerId}
                    </span>
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#09090B] px-3 py-1 font-display text-[15px] font-extrabold text-[#FFFFFF] dark:bg-[#B8FF00] dark:text-[#09090B]">
                  {activeProfile.stamps}/{hubConfig.loyaltyGoal}
                </span>
              </div>

              <div className="grid grid-cols-6 gap-2">
                {Array.from({ length: hubConfig.loyaltyGoal }).map((_, idx) => {
                  const filled = idx < activeProfile.stamps;
                  return (
                    <div
                      key={idx}
                      className={`flex aspect-square items-center justify-center rounded-2xl font-display text-[16px] font-bold ${
                        filled
                          ? 'text-[#09090B]'
                          : 'bg-[#F2F2F7] text-[#64748B] dark:bg-[#0B0C0E] dark:text-[#94A3B8]'
                      }`}
                      style={
                        filled
                          ? { backgroundColor: hubConfig.brandColor || '#B8FF00' }
                          : undefined
                      }
                    >
                      {filled ? <Check className="h-5 w-5 stroke-[3]" /> : idx + 1}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col items-center rounded-2xl border border-[#E5E5EA] bg-[#FFFFFF] p-4 dark:border-[#242832] dark:bg-[#0B0C0E]">
                <StylizedQrCode
                  value={activeProfile.customerId}
                  size={148}
                  preset={hubConfig.qrStyle}
                  centerLabel={hubConfig.logoInitials}
                />
                <p className="mt-2.5 text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Show this at the counter to collect your stamp
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  logoutCustomerLoyalty();
                  toast('Signed out of loyalty card');
                }}
                className="flex w-full items-center justify-center gap-1.5 py-2 text-[14px] font-semibold text-[#64748B] hover:text-[#0F172A]"
              >
                <LogOut className="h-4 w-4" />
                Switch Account
              </button>
            </div>
          )}
        </DrawerContent>
      </Drawer>

      {/* Games Bottom Sheet */}
      <Drawer open={gamesOpen} onOpenChange={setGamesOpen}>
        <DrawerContent>
          <DrawerTitle>Play While You Wait</DrawerTitle>
          <p className="mt-1 text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            Quick games for Table {tableNumber} while your order is prepared.
          </p>
          <TableGamesSheet />
        </DrawerContent>
      </Drawer>

      {/* Wi-Fi Bottom Sheet */}
      <Drawer open={wifiOpen} onOpenChange={setWifiOpen}>
        <DrawerContent>
          <DrawerTitle>Café Wi-Fi</DrawerTitle>
          <p className="mt-1 text-[15px] text-[#64748B] dark:text-[#94A3B8]">
            Scan with your camera or copy the password below.
          </p>

          <div className="mt-5 space-y-4">
            <div className="flex justify-center rounded-2xl border border-[#E5E5EA] bg-white p-4 dark:border-[#242832]">
              <StylizedQrCode
                value={wifiQrValue}
                size={168}
                preset={hubConfig.qrStyle}
                centerLabel={hubConfig.logoInitials}
              />
            </div>

            <div className="rounded-2xl bg-[#F2F2F7] p-3.5 dark:bg-[#0B0C0E]">
              <p className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                Network Name
              </p>
              <p className="font-display text-[17px] font-bold">{hubConfig.wifiSsid}</p>
              <p className="mt-2 text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                Password
              </p>
              <p className="font-display text-[17px] font-bold">
                {hubConfig.wifiPassword}
              </p>
            </div>

            <Button variant="lime" className="w-full" onClick={handleCopyWifi}>
              {wifiCopied ? (
                <>
                  <Check className="h-5 w-5" />
                  Password Copied
                </>
              ) : (
                <>
                  <Copy className="h-5 w-5" />
                  Copy Password
                </>
              )}
            </Button>
          </div>
        </DrawerContent>
      </Drawer>

      {/* Feedback Bottom Sheet */}
      <Drawer open={feedbackOpen} onOpenChange={setFeedbackOpen}>
        <DrawerContent>
          <DrawerTitle>Share Private Feedback</DrawerTitle>
          <p className="mt-1 text-[15px] text-[#64748B] dark:text-[#94A3B8]">
            Your note goes straight to the owner.
          </p>

          {feedbackSent ? (
            <div className="mt-6 rounded-2xl bg-[#09090B] p-5 text-center text-[#FFFFFF]">
              <p className="font-display text-lg font-extrabold text-[#B8FF00]">
                Thank you for telling us!
              </p>
              <p className="mt-1 text-[15px] font-medium">
                Our team at {hubConfig.restaurantName} has received your note.
              </p>
            </div>
          ) : (
            <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-4">
              <div>
                <p className="mb-2 text-[15px] font-semibold">How was your visit?</p>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setRating(num)}
                      className={`tactile-btn flex h-11 flex-1 items-center justify-center rounded-xl font-display text-[16px] font-bold ${
                        rating >= num
                          ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#B8FF00] dark:text-[#09090B]'
                          : 'bg-[#F2F2F7] text-[#64748B] dark:bg-[#0B0C0E] dark:text-[#94A3B8]'
                      }`}
                    >
                      {num}★
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[15px] font-semibold">
                  Your Name (optional)
                </label>
                <Input
                  value={feedbackName}
                  onChange={(e) => setFeedbackName(e.target.value)}
                  placeholder="Optional"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[15px] font-semibold">
                  Message
                </label>
                <textarea
                  rows={3}
                  required
                  value={feedbackMessage}
                  onChange={(e) => setFeedbackMessage(e.target.value)}
                  placeholder="Tell us what we can improve or what you loved..."
                  className="w-full rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] p-3 text-[16px] text-[#0F172A] placeholder:text-[#64748B]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#09090B] dark:border-[#242832] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]"
                />
              </div>

              <Button type="submit" variant="lime" className="w-full">
                Send to Owner
              </Button>
            </form>
          )}
        </DrawerContent>
      </Drawer>
    </div>
  );
};
