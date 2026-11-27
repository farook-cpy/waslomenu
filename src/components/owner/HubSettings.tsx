import React, { useRef, useState } from 'react';
import { Copy, Download, ExternalLink, Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { escapeCsvCell } from '../../lib/url';
import { useWasloStore } from '../../store/useWasloStore';
import { QR_PRESET_META, StylizedQrCode } from '../StylizedQrCode';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';

export const HubSettings: React.FC = () => {
  const restaurant = useWasloStore((s) => s.getActiveRestaurant());
  const hubConfig = restaurant.hubConfig;
  const auditLogs = restaurant.auditLogs;
  const setTheme = useWasloStore((s) => s.setTheme);
  const updateHubConfig = useWasloStore((s) => s.updateHubConfig);

  const [selectedTable, setSelectedTable] = useState('04');
  const qrContainerRef = useRef<HTMLDivElement>(null);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://waslo.in';
  const publishedMenuUrl = `${origin}/menu/${hubConfig.slug}?table=${selectedTable}`;

  const handleCopyTableUrl = async () => {
    try {
      await navigator.clipboard.writeText(publishedMenuUrl);
      toast.success(`Copied Table ${selectedTable} published menu link`);
    } catch {
      toast.error('Could not copy link');
    }
  };

  const handleDownloadQrSvg = () => {
    const svgEl = qrContainerRef.current?.querySelector('svg');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgBlob = new Blob([serializer.serializeToString(svgEl)], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(svgBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `waslo-table-${selectedTable}-${hubConfig.qrStyle}.svg`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${hubConfig.qrStyle} QR for Table ${selectedTable}`);
  };

  const handleExportCsvReport = async () => {
    const rows = [
      ['Timestamp', 'Action', 'Summary'],
      ...auditLogs.map((l) => [
        escapeCsvCell(l.timestamp),
        escapeCsvCell(l.action),
        escapeCsvCell(l.summary),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `waslo-daily-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    const telegramSummary = `*Waslo Daily Report — ${hubConfig.restaurantName}*\n${auditLogs
      .slice(0, 5)
      .map((l) => `• ${l.summary}`)
      .join('\n')}`;
    try {
      await navigator.clipboard.writeText(telegramSummary);
      toast.success('CSV exported & Telegram summary copied!');
    } catch {
      toast.success('CSV report exported!');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">
          Table Hub, QR Style &amp; Settings
        </h1>
        <p className="text-[16px] text-[#64748B] dark:text-[#94A3B8]">
          Configure your café details, choose a stylized QR design, and export logs.
        </p>
      </div>

      {/* Display Theme */}
      <Card className="rounded-3xl border-0 p-6 shadow-sm dark:border">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold">Display Theme</h2>
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
              Switch between Warm Stone (Light) and Deep Obsidian (Dark).
            </p>
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 font-semibold ${
                hubConfig.theme === 'light'
                  ? 'bg-[#09090B] text-[#FFFFFF]'
                  : 'bg-[#EFEFE9] text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]'
              }`}
            >
              <Sun className="h-4 w-4" />
              Warm Stone
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 font-semibold ${
                hubConfig.theme === 'dark'
                  ? 'bg-[#09090B] text-[#FFFFFF] dark:bg-[#F8FAFC] dark:text-[#09090B]'
                  : 'bg-[#EFEFE9] text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]'
              }`}
            >
              <Moon className="h-4 w-4" />
              Deep Obsidian
            </button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Hub Configuration */}
        <Card className="space-y-4 rounded-3xl border-0 p-6 shadow-sm dark:border">
          <h2 className="font-display text-xl font-bold">Hub Configuration</h2>

          <div>
            <label className="mb-1 block text-[14px] font-semibold">
              Restaurant / Café Name
            </label>
            <Input
              value={hubConfig.restaurantName}
              onChange={(e) => updateHubConfig({ restaurantName: e.target.value })}
            />
          </div>

          <div>
            <label className="mb-1 block text-[14px] font-semibold">Tagline</label>
            <Input
              value={hubConfig.tagline}
              onChange={(e) => updateHubConfig({ tagline: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[14px] font-semibold">Wi-Fi SSID</label>
              <Input
                value={hubConfig.wifiSsid}
                onChange={(e) => updateHubConfig({ wifiSsid: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-[14px] font-semibold">
                Wi-Fi Password
              </label>
              <Input
                value={hubConfig.wifiPassword}
                onChange={(e) => updateHubConfig({ wifiPassword: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[14px] font-semibold">
              Google Maps Review URL
            </label>
            <Input
              value={hubConfig.googleReviewUrl}
              onChange={(e) => updateHubConfig({ googleReviewUrl: e.target.value })}
            />
          </div>

          <div className="border-t border-[#E5E5DF] pt-4 dark:border-[#242832]">
            <p className="mb-3 font-display text-[16px] font-bold">
              Social Media Links
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[13px] font-semibold">
                  Instagram Handle or URL
                </label>
                <Input
                  value={hubConfig.socialLinks?.instagram ?? ''}
                  onChange={(e) =>
                    updateHubConfig({
                      socialLinks: {
                        ...hubConfig.socialLinks,
                        instagram: e.target.value,
                      },
                    })
                  }
                  placeholder="@malabarspicekaapi"
                />
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-semibold">
                  WhatsApp Number or Link
                </label>
                <Input
                  value={hubConfig.socialLinks?.whatsapp ?? ''}
                  onChange={(e) =>
                    updateHubConfig({
                      socialLinks: {
                        ...hubConfig.socialLinks,
                        whatsapp: e.target.value,
                      },
                    })
                  }
                  placeholder="919876543210"
                />
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-semibold">
                  Facebook Page
                </label>
                <Input
                  value={hubConfig.socialLinks?.facebook ?? ''}
                  onChange={(e) =>
                    updateHubConfig({
                      socialLinks: {
                        ...hubConfig.socialLinks,
                        facebook: e.target.value,
                      },
                    })
                  }
                  placeholder="facebook.com/yourcafe"
                />
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-semibold">
                  Website
                </label>
                <Input
                  value={hubConfig.socialLinks?.website ?? ''}
                  onChange={(e) =>
                    updateHubConfig({
                      socialLinks: {
                        ...hubConfig.socialLinks,
                        website: e.target.value,
                      },
                    })
                  }
                  placeholder="yourcafe.in"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[14px] font-semibold">
                Stamp Goal
              </label>
              <Input
                type="number"
                min={2}
                max={12}
                value={hubConfig.loyaltyGoal}
                onChange={(e) =>
                  updateHubConfig({
                    loyaltyGoal: Math.max(2, Math.min(12, Number(e.target.value) || 6)),
                  })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[14px] font-semibold">
                Loyalty Reward Text
              </label>
              <Input
                value={hubConfig.loyaltyRewardText}
                onChange={(e) => updateHubConfig({ loyaltyRewardText: e.target.value })}
              />
            </div>
          </div>

          <div className="border-t border-[#E5E5DF] pt-4 dark:border-[#242832]">
            <p className="mb-3 font-display text-[16px] font-bold">
              Visible Table Hub Buttons
            </p>
            <div className="space-y-3">
              {(
                [
                  ['menu', 'View Menu'],
                  ['loyalty', 'Your Loyalty Card'],
                  ['games', 'Play While You Wait (Games)'],
                  ['wifi', 'Café Wi-Fi'],
                  ['review', 'Leave a Google Review'],
                  ['feedback', 'Share Private Feedback'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between">
                  <span className="text-[15px] font-medium">{label}</span>
                  <Switch
                    checked={hubConfig.enabledActions[key]}
                    onCheckedChange={(checked) =>
                      updateHubConfig({
                        enabledActions: {
                          ...hubConfig.enabledActions,
                          [key]: checked,
                        },
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Stylized Table QR & NFC Link Generator */}
        <Card className="flex flex-col justify-between rounded-3xl border-0 p-6 shadow-sm dark:border">
          <div>
            <h2 className="font-display text-xl font-bold">
              Stylized Table QR &amp; NFC Generator
            </h2>
            <p className="mt-1 text-[15px] text-[#64748B] dark:text-[#94A3B8]">
              Pick a curvy or classic QR style for your table standees, Wi-Fi, and loyalty cards.
            </p>

            {/* QR Style Preset Picker */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {QR_PRESET_META.map((preset) => {
                const selected = hubConfig.qrStyle === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => updateHubConfig({ qrStyle: preset.id })}
                    className={`tactile-btn rounded-2xl border p-3 text-left ${
                      selected
                        ? 'border-[#09090B] bg-[#09090B] text-[#FFFFFF] dark:border-[#B8FF00] dark:bg-[#F8FAFC] dark:text-[#09090B]'
                        : 'border-[#E5E5DF] bg-[#EFEFE9]/60 text-[#0F172A] dark:border-[#242832] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]'
                    }`}
                  >
                    <p className="font-display text-[15px] font-bold">{preset.name}</p>
                    <p
                      className={`text-[12px] ${
                        selected ? 'opacity-75' : 'text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {preset.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-[14px] font-semibold">
                Select Table Number
              </label>
              <select
                value={selectedTable}
                onChange={(e) => setSelectedTable(e.target.value)}
                className="flex min-h-[44px] w-full rounded-xl border border-[#E5E5DF] bg-[#FFFFFF] px-3.5 font-mono text-[16px] font-bold dark:border-[#242832] dark:bg-[#0B0C0E]"
              >
                {Array.from({ length: 25 }).map((_, i) => {
                  const num = String(i + 1).padStart(2, '0');
                  return (
                    <option key={num} value={num}>
                      Table {num} (T-{num})
                    </option>
                  );
                })}
              </select>
            </div>

            <div
              ref={qrContainerRef}
              className="mt-5 flex flex-col items-center rounded-2xl border border-[#E5E5DF] bg-[#FFFFFF] p-5 dark:border-[#242832]"
            >
              <StylizedQrCode
                value={publishedMenuUrl}
                size={176}
                preset={hubConfig.qrStyle}
                centerLabel={hubConfig.logoInitials}
              />
              <span className="mt-3 rounded-full bg-[#09090B] px-3.5 py-1 font-mono text-[13px] font-bold text-[#FFFFFF]">
                T-{selectedTable} • {hubConfig.restaurantName}
              </span>
            </div>

            <div className="mt-4">
              <p className="mb-1 text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                Published Menu Link
              </p>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#EFEFE9] px-3.5 py-2.5 dark:bg-[#0B0C0E]">
                <span className="truncate font-mono text-[13px]">
                  {publishedMenuUrl}
                </span>
                <a
                  href={publishedMenuUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-[13px] font-bold text-[#0F172A] underline dark:text-[#B8FF00]"
                >
                  Open
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={handleCopyTableUrl}>
              <Copy className="h-4 w-4" />
              Copy Link
            </Button>
            <Button variant="lime" onClick={handleDownloadQrSvg}>
              <Download className="h-4 w-4" />
              Download QR
            </Button>
          </div>
        </Card>
      </div>

      {/* Recent Activity & Daily Report */}
      <Card className="rounded-3xl border-0 p-6 shadow-sm dark:border">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold">
              Recent Activity &amp; Daily Report
            </h2>
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
              Recent price edits, stock updates, and loyalty stamps.
            </p>
          </div>
          <Button variant="default" onClick={handleExportCsvReport}>
            <Download className="h-4 w-4" />
            Export CSV / Daily Report
          </Button>
        </div>

        <div className="mt-4 divide-y divide-[#E5E5DF] dark:divide-[#242832]">
          {auditLogs.slice(0, 12).map((log) => (
            <div
              key={log.id}
              className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="text-[15px] font-medium">{log.summary}</span>
              <span className="font-mono text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {new Date(log.timestamp).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
