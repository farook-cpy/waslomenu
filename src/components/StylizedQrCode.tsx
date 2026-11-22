import React, { useEffect, useRef } from 'react';
import QRCodeStyling, { CornerDotType, CornerSquareType, DotType } from 'qr-code-styling';
import { QrStylePreset } from '../types/waslo';

interface StylizedQrCodeProps {
  value: string;
  size?: number;
  preset?: QrStylePreset;
  centerLabel?: string;
  className?: string;
}

const PRESET_CONFIG: Record<
  QrStylePreset,
  {
    dotsType: DotType;
    cornersSquareType: CornerSquareType;
    cornersDotType: CornerDotType;
  }
> = {
  classic: {
    dotsType: 'square',
    cornersSquareType: 'square',
    cornersDotType: 'square',
  },
  rounded: {
    dotsType: 'rounded',
    cornersSquareType: 'extra-rounded',
    cornersDotType: 'dot',
  },
  dots: {
    dotsType: 'dots',
    cornersSquareType: 'extra-rounded',
    cornersDotType: 'dot',
  },
  fluid: {
    dotsType: 'extra-rounded',
    cornersSquareType: 'extra-rounded',
    cornersDotType: 'dot',
  },
};

export const QR_PRESET_META: { id: QrStylePreset; name: string; subtitle: string }[] = [
  { id: 'fluid', name: 'Curvy Fluid', subtitle: 'Soft organic linked modules' },
  { id: 'rounded', name: 'Rounded Pill', subtitle: 'Smooth rounded corners' },
  { id: 'dots', name: 'Modern Dots', subtitle: 'Circular dot matrix' },
  { id: 'classic', name: 'Classic Crisp', subtitle: 'Sharp high-density squares' },
];

export const StylizedQrCode: React.FC<StylizedQrCodeProps> = ({
  value,
  size = 168,
  preset = 'fluid',
  centerLabel,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<QRCodeStyling | null>(null);

  useEffect(() => {
    const style = PRESET_CONFIG[preset] ?? PRESET_CONFIG.fluid;

    if (!qrRef.current) {
      qrRef.current = new QRCodeStyling({
        width: size,
        height: size,
        type: 'svg',
        data: value,
        margin: 4,
        qrOptions: {
          errorCorrectionLevel: centerLabel ? 'Q' : 'M',
        },
        dotsOptions: {
          color: '#09090B',
          type: style.dotsType,
        },
        cornersSquareOptions: {
          color: '#09090B',
          type: style.cornersSquareType,
        },
        cornersDotOptions: {
          color: '#09090B',
          type: style.cornersDotType,
        },
        backgroundOptions: {
          color: '#FFFFFF',
        },
      });
    } else {
      qrRef.current.update({
        width: size,
        height: size,
        data: value,
        qrOptions: {
          errorCorrectionLevel: centerLabel ? 'Q' : 'M',
        },
        dotsOptions: {
          color: '#09090B',
          type: style.dotsType,
        },
        cornersSquareOptions: {
          color: '#09090B',
          type: style.cornersSquareType,
        },
        cornersDotOptions: {
          color: '#09090B',
          type: style.cornersDotType,
        },
      });
    }

    if (containerRef.current) {
      containerRef.current.innerHTML = '';
      qrRef.current.append(containerRef.current);
    }
  }, [value, size, preset, centerLabel]);

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <div ref={containerRef} className="overflow-hidden rounded-xl bg-white p-2" />
      {centerLabel && (
        <span className="pointer-events-none absolute flex h-8 w-8 items-center justify-center rounded-lg border-2 border-white bg-[#09090B] font-display text-[11px] font-extrabold text-[#B8FF00] shadow-sm">
          {centerLabel}
        </span>
      )}
    </div>
  );
};
