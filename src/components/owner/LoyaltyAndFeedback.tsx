import React, { useState } from 'react';
import { Award, CheckCircle2, Gift, QrCode, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useWasloStore } from '../../store/useWasloStore';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Input } from '../ui/input';
import { QrScannerModal } from './QrScannerModal';

export const LoyaltyAndFeedback: React.FC = () => {
  const restaurant = useWasloStore((s) => s.getActiveRestaurant());
  const hubConfig = restaurant.hubConfig;
  const loyaltyProfiles = restaurant.loyaltyProfiles;
  const feedbackEntries = restaurant.feedbackEntries;
  const awardLoyaltyStamp = useWasloStore((s) => s.awardLoyaltyStamp);
  const redeemLoyaltyReward = useWasloStore((s) => s.redeemLoyaltyReward);
  const toggleFeedbackResolved = useWasloStore((s) => s.toggleFeedbackResolved);

  const [lookupId, setLookupId] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  const matchedProfile = loyaltyProfiles.find(
    (p) => p.customerId.toUpperCase() === lookupId.trim().toUpperCase()
  );

  const handleStamp = async (id: string) => {
    const res = await awardLoyaltyStamp(id);
    if (!res.success || !res.profile) {
      toast.error(res.error || 'Customer ID not found');
      return;
    }
    toast.success(
      `+1 Stamp for ${res.profile.name} (${res.profile.stamps}/${hubConfig.loyaltyGoal})`
    );
  };

  const handleRedeem = async (id: string) => {
    const res = await redeemLoyaltyReward(id);
    if (!res.success || !res.profile) {
      toast.error(res.error || 'Could not redeem reward');
      return;
    }
    toast.success(`Reward redeemed for ${res.profile.name}! Card reset to 0.`);
  };

  const unresolvedCount = feedbackEntries.filter((f) => !f.resolved).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">
          Loyalty &amp; Private Feedback
        </h1>
        <p className="text-[16px] text-[#475569] dark:text-[#94A3B8]">
          Stamp repeat guests at the counter and resolve table suggestions privately.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Stamp Customer Card */}
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#B8FF00] text-[#09090B]">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">Stamp Customer Card</h2>
              <p className="text-[14px] text-[#475569] dark:text-[#94A3B8]">
                Goal: {hubConfig.loyaltyGoal} stamps = {hubConfig.loyaltyRewardText}
              </p>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
              <Input
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value.toUpperCase())}
                placeholder="Enter Customer ID (e.g. WSL-1042)"
                className="pl-10 font-mono font-bold uppercase"
              />
            </div>
            <Button variant="outline" onClick={() => setScannerOpen(true)}>
              <QrCode className="h-4 w-4" />
              Scan QR
            </Button>
          </div>

          {matchedProfile && (
            <div className="mt-4 rounded-xl border-1.5 border-[#09090B]/20 bg-[#FAF8F5] p-4 dark:border-[#B8FF00]/30 dark:bg-[#0B0C0E]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-bold">
                    {matchedProfile.name}
                  </p>
                  <p className="font-mono text-[14px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                    {matchedProfile.customerId} • Redeemed {matchedProfile.redeemedCount}×
                  </p>
                </div>
                <span className="rounded-lg bg-[#B8FF00] px-3 py-1 font-display text-lg font-extrabold text-[#09090B]">
                  {matchedProfile.stamps}/{hubConfig.loyaltyGoal}
                </span>
              </div>
              <div className="mt-3 flex gap-2.5">
                <Button
                  variant="lime"
                  className="flex-1"
                  disabled={matchedProfile.stamps >= hubConfig.loyaltyGoal}
                  onClick={() => handleStamp(matchedProfile.customerId)}
                >
                  +1 Stamp
                </Button>
                {matchedProfile.stamps >= hubConfig.loyaltyGoal && (
                  <Button
                    variant="default"
                    className="flex-1"
                    onClick={() => handleRedeem(matchedProfile.customerId)}
                  >
                    <Gift className="h-4 w-4" />
                    Redeem Reward
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Active Guest Cards List */}
          <div className="mt-5">
            <p className="mb-2.5 text-[14px] font-bold text-[#475569] dark:text-[#94A3B8]">
              Recent Loyalty Guests ({loyaltyProfiles.length})
            </p>
            <div className="space-y-2.5">
              {loyaltyProfiles.map((profile) => {
                const isFull = profile.stamps >= hubConfig.loyaltyGoal;
                return (
                  <div
                    key={profile.customerId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-1.5 border-[#E2E4E9] bg-[#FAF8F5] p-3 dark:border-[#242832] dark:bg-[#0B0C0E]"
                  >
                    <div>
                      <p className="font-display text-[16px] font-bold">
                        {profile.name}
                      </p>
                      <p className="font-mono text-[13px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                        {profile.customerId} • {profile.stamps}/{hubConfig.loyaltyGoal} stamps
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isFull ? (
                        <Button
                          variant="lime"
                          size="sm"
                          onClick={() => handleRedeem(profile.customerId)}
                        >
                          <Gift className="h-4 w-4" />
                          Redeem Freebie
                        </Button>
                      ) : (
                        <Button
                          variant="lime"
                          size="sm"
                          onClick={() => handleStamp(profile.customerId)}
                        >
                          +1 Stamp
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        {/* Private Suggestion Inbox */}
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold">
                Private Suggestion Inbox
              </h2>
              <p className="text-[14px] text-[#475569] dark:text-[#94A3B8]">
                Direct table notes kept off public Google reviews.
              </p>
            </div>
            <span className="rounded-lg bg-[#09090B] px-3 py-1 text-[14px] font-bold text-[#F8FAFC] dark:bg-[#B8FF00] dark:text-[#09090B]">
              {unresolvedCount} Open
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {feedbackEntries.length === 0 ? (
              <p className="py-8 text-center text-[15px] text-[#475569] dark:text-[#94A3B8]">
                No table suggestions yet.
              </p>
            ) : (
              feedbackEntries.map((fb) => (
                <div
                  key={fb.id}
                  className={`rounded-xl border-1.5 p-4 ${
                    fb.resolved
                      ? 'border-[#E2E4E9] bg-[#FAF8F5] opacity-75 dark:border-[#242832] dark:bg-[#0B0C0E]'
                      : 'border-[#E2E4E9] bg-[#FFFFFF] dark:border-[#242832] dark:bg-[#131519]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#09090B] px-2 py-0.5 font-mono text-[13px] font-bold text-[#B8FF00]">
                        T-{fb.tableNumber}
                      </span>
                      <span className="font-display text-[16px] font-bold">
                        {fb.customerName || 'Guest'}
                      </span>
                      <span className="rounded bg-[#FAF8F5] px-2 py-0.5 text-[13px] font-bold dark:bg-[#0B0C0E]">
                        {fb.rating}★
                      </span>
                    </div>
                    <Button
                      variant={fb.resolved ? 'outline' : 'lime'}
                      size="sm"
                      onClick={() => {
                        toggleFeedbackResolved(fb.id);
                        toast.success(
                          fb.resolved ? 'Reopened suggestion' : 'Marked as resolved'
                        );
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {fb.resolved ? 'Resolved' : 'Mark Resolved'}
                    </Button>
                  </div>
                  <p className="mt-2.5 text-[16px] leading-relaxed">{fb.message}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <QrScannerModal
        open={scannerOpen}
        onOpenChange={setScannerOpen}
        onDetected={(scanned) => {
          setLookupId(scanned.toUpperCase());
          toast.success(`Scanned ${scanned.toUpperCase()}`);
        }}
      />
    </div>
  );
};
