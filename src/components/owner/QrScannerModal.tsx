import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { CameraOff } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';

interface QrScannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDetected: (value: string) => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  open,
  onOpenChange,
  onDetected,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    let stream: MediaStream | null = null;
    let rafId = 0;
    let cancelled = false;

    const stopCamera = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };

    const scanFrame = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        const width = video.videoWidth;
        const height = video.videoHeight;
        if (width > 0 && height > 0) {
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, width, height);
            const imageData = ctx.getImageData(0, 0, width, height);
            const code = jsQR(imageData.data, width, height, {
              inversionAttempts: 'dontInvert',
            });
            if (code && code.data) {
              stopCamera();
              onDetected(code.data.trim());
              onOpenChange(false);
              return;
            }
          }
        }
      }
      rafId = requestAnimationFrame(scanFrame);
    };

    const startCamera = async () => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is not supported in this browser.');
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stopCamera();
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          rafId = requestAnimationFrame(scanFrame);
        }
      } catch {
        setCameraError(
          'Camera permission denied or unavailable. Please allow camera access or enter the Customer ID manually.'
        );
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, onDetected, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Scan Customer Loyalty QR</DialogTitle>
        <p className="mt-1 text-[14px] text-[#64748B] dark:text-[#94A3B8]">
          Point your camera at the customer&apos;s loyalty QR code.
        </p>

        <div className="mt-4 overflow-hidden rounded-2xl bg-[#09090B]">
          {cameraError ? (
            <div className="flex flex-col items-center justify-center p-8 text-center text-[#F8FAFC]">
              <CameraOff className="h-8 w-8 text-[#94A3B8]" />
              <p className="mt-3 text-[14px] text-[#94A3B8]">{cameraError}</p>
            </div>
          ) : (
            <div className="relative aspect-square w-full overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-10 rounded-2xl border-2 border-[#B8FF00]" />
            </div>
          )}
        </div>
        <canvas ref={canvasRef} className="hidden" />
      </DialogContent>
    </Dialog>
  );
};
