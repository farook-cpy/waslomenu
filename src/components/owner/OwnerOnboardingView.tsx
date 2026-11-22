import React, { useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { toast } from 'sonner';
import { useWasloStore } from '../../store/useWasloStore';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

export const OwnerOnboardingView: React.FC = () => {
  const restaurant = useWasloStore((s) => s.getActiveRestaurant());
  const updateHubConfig = useWasloStore((s) => s.updateHubConfig);
  const updateRestaurantCredentials = useWasloStore(
    (s) => s.updateRestaurantCredentials
  );

  const { hubConfig } = restaurant;

  const [step, setStep] = useState(0);
  const [shopName, setShopName] = useState(hubConfig.restaurantName);
  const [tagline, setTagline] = useState(hubConfig.tagline);
  const [ownerName, setOwnerName] = useState(restaurant.ownerName);
  const [city, setCity] = useState(hubConfig.city);
  const [hasWifi, setHasWifi] = useState<boolean>(true);
  const [wifiSsid, setWifiSsid] = useState(hubConfig.wifiSsid);
  const [wifiPassword, setWifiPassword] = useState(hubConfig.wifiPassword);
  const [instagram, setInstagram] = useState(hubConfig.socialLinks?.instagram ?? '');
  const [googleReviewUrl, setGoogleReviewUrl] = useState(hubConfig.googleReviewUrl);

  const totalSteps = 5;

  const handleFinish = () => {
    const finalShop = shopName.trim() || hubConfig.restaurantName;
    const finalOwner = ownerName.trim() || restaurant.ownerName;

    updateRestaurantCredentials(restaurant.id, {
      restaurantName: finalShop,
      slug: hubConfig.slug,
      city: city.trim(),
      ownerName: finalOwner,
      ownerUsername: restaurant.ownerUsername,
      ownerPassword: restaurant.ownerPassword,
      tagline: tagline.trim(),
    });

    updateHubConfig({
      restaurantName: finalShop,
      city: city.trim(),
      tagline: tagline.trim(),
      wifiSsid: hasWifi ? wifiSsid.trim() : '',
      wifiPassword: hasWifi ? wifiPassword.trim() : '',
      googleReviewUrl: googleReviewUrl.trim(),
      socialLinks: {
        ...hubConfig.socialLinks,
        instagram: instagram.trim() || undefined,
      },
      enabledActions: {
        ...hubConfig.enabledActions,
        wifi: hasWifi,
      },
      onboardingCompleted: true,
    });

    toast.success('Your shop is ready!');
  };

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 0 && !shopName.trim()) {
      toast.error('Please enter your shop name');
      return;
    }
    if (step === 1 && !ownerName.trim()) {
      toast.error('Please enter your name');
      return;
    }
    if (step < totalSteps - 1) {
      setStep((s) => s + 1);
    } else {
      handleFinish();
    }
  };

  const stepLabels = [
    'Shop Identity',
    'Owner',
    'Location',
    'Guest Wi-Fi',
    'Social & Reviews',
  ];

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F2F2F7] px-4 py-8 text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]">
      <form
        onSubmit={handleContinue}
        className="flex min-h-[540px] w-full max-w-[400px] flex-col justify-between rounded-[32px] bg-[#FFFFFF] p-6 shadow-sm dark:border dark:border-[#242832] dark:bg-[#131519] sm:p-7"
      >
        {/* Top Step Label + Back */}
        <div>
          <div className="relative flex items-center justify-center">
            {step > 0 && (
              <button
                type="button"
                aria-label="Previous step"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="absolute left-0 rounded-full p-2 text-[#64748B] hover:bg-[#F2F2F7] hover:text-[#0F172A] dark:hover:bg-[#0B0C0E]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <span className="text-[13px] font-bold text-[#64748B] dark:text-[#94A3B8]">
              {stepLabels[step]} • {step + 1}/{totalSteps}
            </span>
          </div>

          {/* Step 0: Shop Name & Tagline */}
          {step === 0 && (
            <div className="mt-10 space-y-6">
              <h1 className="text-center font-display text-2xl font-extrabold leading-snug tracking-tight">
                What&apos;s the name of your shop or café?
              </h1>
              <div className="space-y-3">
                <Input
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Malabar Spice & Kaapi"
                  className="h-12 rounded-2xl text-center font-semibold"
                  autoFocus
                  required
                />
                <Input
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Short tagline (optional)"
                  className="h-12 rounded-2xl text-center"
                />
              </div>
            </div>
          )}

          {/* Step 1: Owner Name */}
          {step === 1 && (
            <div className="mt-10 space-y-6">
              <h1 className="text-center font-display text-2xl font-extrabold leading-snug tracking-tight">
                Who is managing this outlet?
              </h1>
              <Input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Your full name"
                className="h-12 rounded-2xl text-center font-semibold"
                autoFocus
                required
              />
            </div>
          )}

          {/* Step 2: City / Location */}
          {step === 2 && (
            <div className="mt-10 space-y-6">
              <h1 className="text-center font-display text-2xl font-extrabold leading-snug tracking-tight">
                Where is {shopName || 'your shop'} located?
              </h1>
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Kozhikode, Kerala"
                className="h-12 rounded-2xl text-center font-semibold"
                autoFocus
              />
            </div>
          )}

          {/* Step 3: Guest Wi-Fi */}
          {step === 3 && (
            <div className="mt-10 space-y-5">
              <h1 className="text-center font-display text-2xl font-extrabold leading-snug tracking-tight">
                Would you like to share guest Wi-Fi with tables?
              </h1>

              <div className="space-y-2.5">
                {[
                  { label: 'Yes, share guest Wi-Fi', value: true },
                  { label: 'No, skip for now', value: false },
                ].map((opt) => {
                  const selected = hasWifi === opt.value;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setHasWifi(opt.value)}
                      className={`tactile-btn flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left text-[15px] font-semibold ${
                        selected
                          ? 'border-[#09090B] bg-[#F2F2F7] text-[#09090B] dark:border-[#B8FF00] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]'
                          : 'border-[#E5E5EA] bg-[#FFFFFF] text-[#64748B] dark:border-[#242832] dark:bg-[#131519]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#09090B] text-[#B8FF00]">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {hasWifi && (
                <div className="space-y-2.5 pt-1">
                  <Input
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    placeholder="Wi-Fi Network Name"
                    className="h-11 rounded-2xl"
                  />
                  <Input
                    value={wifiPassword}
                    onChange={(e) => setWifiPassword(e.target.value)}
                    placeholder="Wi-Fi Password"
                    className="h-11 rounded-2xl"
                  />
                </div>
              )}
            </div>
          )}

          {/* Step 4: Social & Google Review */}
          {step === 4 && (
            <div className="mt-10 space-y-6">
              <h1 className="text-center font-display text-2xl font-extrabold leading-snug tracking-tight">
                Add your Instagram &amp; Google Review link
              </h1>
              <div className="space-y-3">
                <Input
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="Instagram handle (e.g. @yourcafe)"
                  className="h-12 rounded-2xl"
                />
                <Input
                  value={googleReviewUrl}
                  onChange={(e) => setGoogleReviewUrl(e.target.value)}
                  placeholder="Google Review link (optional)"
                  className="h-12 rounded-2xl"
                />
              </div>
            </div>
          )}
        </div>

        {/* Bottom Continue Button */}
        <Button
          type="submit"
          variant="lime"
          size="lg"
          className="mt-8 w-full rounded-2xl"
        >
          {step < totalSteps - 1 ? 'Continue' : 'Finish Setup'}
        </Button>
      </form>
    </div>
  );
};
