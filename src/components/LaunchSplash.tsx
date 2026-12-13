import React, { useEffect, useState } from 'react';
import { playIntroSignatureSound } from '../lib/soundEngine';

interface LaunchSplashProps {
  visible: boolean;
  playSound: boolean;
  onFinish: () => void;
}

export const LaunchSplash: React.FC<LaunchSplashProps> = ({
  visible,
  playSound,
  onFinish,
}) => {
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setClosing(false);

    if (playSound) {
      void playIntroSignatureSound();
    }

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hideTimer = window.setTimeout(() => setClosing(true), reduced ? 160 : 1180);
    const doneTimer = window.setTimeout(onFinish, reduced ? 280 : 1480);

    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(doneTimer);
    };
  }, [visible, playSound, onFinish]);

  if (!visible) return null;

  const handleTap = () => {
    if (playSound) {
      void playIntroSignatureSound();
    }
    setClosing(true);
    window.setTimeout(onFinish, 200);
  };

  return (
    <div
      className={`launch-splash ${closing ? 'is-closing' : ''}`}
      role="status"
      aria-label="Memuat Jilid"
      onClick={handleTap}
    >
      <div className="launch-splash-stage">
        <div className="launch-halo" aria-hidden="true" />
        <svg
          className="launch-logo-svg"
          viewBox="0 0 88 88"
          width="96"
          height="96"
          fill="none"
          aria-hidden="true"
        >
          <rect className="launch-card-bg" x="6" y="6" width="76" height="76" rx="20" />
          <rect className="launch-spine" x="20" y="18" width="10" height="52" rx="3" />
          <path
            className="launch-page"
            d="M32 18H61C63.7614 18 66 20.2386 66 23V65C66 67.7614 63.7614 70 61 70H32V18Z"
          />
          <line className="launch-line launch-line-1" x1="40" y1="32" x2="57" y2="32" />
          <line className="launch-line launch-line-2" x1="40" y1="43" x2="57" y2="43" />
          <line className="launch-line launch-line-3" x1="40" y1="54" x2="51" y2="54" />
        </svg>

        <div className="launch-wordmark">
          <strong>Jilid</strong>
          <span>Catatan, Wiki &amp; Ruang Kerja</span>
        </div>
      </div>
    </div>
  );
};
