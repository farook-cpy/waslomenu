import React from 'react';
import { Globe, Instagram, MessageCircle } from 'lucide-react';
import { SocialLinks } from '../types/waslo';

interface SocialIconsRowProps {
  links?: SocialLinks;
  className?: string;
}

function normalizeUrl(raw: string | undefined, platform: 'instagram' | 'whatsapp' | 'facebook' | 'website'): string | null {
  if (!raw || !raw.trim()) return null;
  const val = raw.trim();
  if (val.startsWith('http://') || val.startsWith('https://')) return val;
  if (platform === 'instagram') {
    return `https://instagram.com/${val.replace(/^@/, '')}`;
  }
  if (platform === 'whatsapp') {
    const digits = val.replace(/\D/g, '');
    return digits ? `https://wa.me/${digits}` : null;
  }
  if (platform === 'facebook') {
    return `https://facebook.com/${val.replace(/^@/, '')}`;
  }
  return `https://${val}`;
}

export const SocialIconsRow: React.FC<SocialIconsRowProps> = ({
  links,
  className = '',
}) => {
  if (!links) return null;

  const items = [
    {
      label: 'Instagram',
      href: normalizeUrl(links.instagram, 'instagram'),
      icon: <Instagram className="h-4 w-4" />,
    },
    {
      label: 'WhatsApp',
      href: normalizeUrl(links.whatsapp, 'whatsapp'),
      icon: <MessageCircle className="h-4 w-4" />,
    },
    {
      label: 'Facebook',
      href: normalizeUrl(links.facebook, 'facebook'),
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5H16.7V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2V11H7.5v3h2.7v8h3.3z" />
        </svg>
      ),
    },
    {
      label: 'Website',
      href: normalizeUrl(links.website, 'website'),
      icon: <Globe className="h-4 w-4" />,
    },
  ].filter((item): item is { label: string; href: string; icon: JSX.Element } =>
    Boolean(item.href)
  );

  if (items.length === 0) return null;

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {items.map((item) => (
        <a
          key={item.label}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.label}
          title={item.label}
          className="tactile-btn inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F2F2F7] text-[#0F172A] hover:bg-[#E5E5EA] dark:bg-[#0B0C0E] dark:text-[#F8FAFC] dark:hover:bg-[#1C1F26]"
        >
          {item.icon}
        </a>
      ))}
    </div>
  );
};
