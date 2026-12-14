import React, { useEffect, useState } from 'react';
import { t } from '../lib/i18n';
import type { AppLanguage } from '../types/workspace';

interface GuidedTourStepDef {
  selector: string;
  titleKey: 'tourStep1Title' | 'tourStep2Title' | 'tourStep3Title' | 'tourStep4Title' | 'tourStep5Title';
  descKey: 'tourStep1Desc' | 'tourStep2Desc' | 'tourStep3Desc' | 'tourStep4Desc' | 'tourStep5Desc';
}

const TOUR_STEPS: GuidedTourStepDef[] = [
  {
    selector: '[data-tour="nav-home"]',
    titleKey: 'tourStep1Title',
    descKey: 'tourStep1Desc',
  },
  {
    selector: '[data-tour="nav-create"]',
    titleKey: 'tourStep2Title',
    descKey: 'tourStep2Desc',
  },
  {
    selector: '[data-tour="nav-friends"]',
    titleKey: 'tourStep3Title',
    descKey: 'tourStep3Desc',
  },
  {
    selector: '[data-tour="nav-profile"]',
    titleKey: 'tourStep4Title',
    descKey: 'tourStep4Desc',
  },
  {
    selector: '[data-tour="sidebar-toggle"]',
    titleKey: 'tourStep5Title',
    descKey: 'tourStep5Desc',
  },
];

interface GuidedTourOverlayProps {
  open: boolean;
  language: AppLanguage;
  onFinish: () => void;
  onSkip: () => void;
}

export const GuidedTourOverlay: React.FC<GuidedTourOverlayProps> = ({
  open,
  language,
  onFinish,
  onSkip,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  const steps = TOUR_STEPS;
  const activeStep = steps[stepIdx] || steps[0];
  const stepTitle = t(language, activeStep.titleKey);
  const stepDesc = t(language, activeStep.descKey);

  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      return;
    }

    let rafId = 0;
    const measure = () => {
      const candidates = Array.from(document.querySelectorAll(activeStep.selector));
      const isCompact = window.innerWidth <= 1024;
      const visibleMatches: Array<{ el: Element; r: DOMRect; priority: number }> = [];

      for (const el of candidates) {
        const st = window.getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) {
          continue;
        }
        const r = el.getBoundingClientRect();
        if (
          r.width <= 0 ||
          r.height <= 0 ||
          r.right <= 4 ||
          r.left >= window.innerWidth - 4 ||
          r.bottom <= 4 ||
          r.top >= window.innerHeight - 4
        ) {
          continue;
        }
        const inBottomNav = Boolean(el.closest('.mobile-bottom-nav'));
        const inSidebar = Boolean(el.closest('.binder-rail, .binder-sidebar'));
        let priority = 1;
        if (isCompact) {
          priority = inBottomNav ? 0 : inSidebar ? 2 : 1;
        } else {
          priority = inSidebar ? 0 : inBottomNav ? 2 : 1;
        }
        visibleMatches.push({ el, r, priority });
      }

      visibleMatches.sort((a, b) => a.priority - b.priority);
      const matchedRect = visibleMatches[0]?.r ?? null;
      if (!matchedRect) {
        setRect(null);
        return;
      }
      setRect({
        left: Math.max(4, matchedRect.left - 6),
        top: Math.max(4, matchedRect.top - 6),
        width: matchedRect.width + 12,
        height: matchedRect.height + 12,
      });
    };

    measure();
    rafId = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, stepIdx, activeStep.selector]);

  if (!open) return null;

  const isLast = stepIdx >= steps.length - 1;

  const advance = () => {
    if (isLast) {
      onFinish();
    } else {
      setStepIdx((i) => i + 1);
    }
  };

  const tooltipStyle: React.CSSProperties = rect
    ? rect.top > window.innerHeight * 0.52
      ? { bottom: Math.max(16, window.innerHeight - rect.top + 14), top: 'auto' }
      : { top: Math.min(window.innerHeight - 230, rect.top + rect.height + 14), bottom: 'auto' }
    : { top: 120, bottom: 'auto' };

  return (
    <div
      className="tour-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Tur panduan interaktif Jilid"
    >
      <div className="tour-click-shield" aria-hidden="true" />

      {rect && (
        <button
          type="button"
          className="tour-spotlight-box"
          style={{
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          }}
          aria-label={stepTitle}
          onClick={advance}
        />
      )}

      <div key={stepIdx} className="tour-tooltip-card" style={tooltipStyle}>
        <div className="tour-tooltip-meta">
          <span>
            {stepIdx + 1} / {steps.length}
          </span>
          <button
            type="button"
            className="tour-close-x"
            onClick={onSkip}
            aria-label={t(language, 'skipTour')}
            title={t(language, 'skipTour')}
          >
            &times;
          </button>
        </div>
        <h3>{stepTitle}</h3>
        <p>{stepDesc}</p>
        <div className="tour-tooltip-actions">
          <button type="button" className="btn btn-sm" onClick={onSkip}>
            {t(language, 'skipTour')}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={advance}>
            {isLast ? t(language, 'finishTour') : t(language, 'nextStep')}
          </button>
        </div>
      </div>
    </div>
  );
};
