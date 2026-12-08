'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export type ResultPopupResult = {
  kind: 'success' | 'error';
  title: string;
  message?: string;
};

// Small centred result popup: shows the real outcome of a save —
// "Lesson added successfully" or "Failed to add lesson" plus the real
// server error — then disappears on its own after 3 seconds, so the
// instructor never has to scroll to check whether it uploaded. The ×
// button (or a click on the backdrop) dismisses it early. It reuses
// the KPI info-popup backdrop and box (.kpi-info-backdrop /
// .kpi-info-modal), so it matches the site in dark and light themes,
// and it sits above the add-form popup (z-index 80 vs 60) so it can
// replace that popup on success.
//
// Rendered through a React portal to document.body, like VenusModal:
// it is also rendered inside CourseExamPanel's .panel, whose
// backdrop-filter would otherwise trap its fixed backdrop at the
// bottom of the page instead of the viewport centre.
export default function ResultPopup({ result, onClose }: {
  result: ResultPopupResult | null;
  onClose: () => void;
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => onCloseRef.current(), 3000);
    return () => clearTimeout(timer);
  }, [result]);
  if (!result || !mounted) return null;
  const isSuccess = result.kind === 'success';
  return createPortal(
    <div className="kpi-info-backdrop result-popup-backdrop" onClick={onClose}>
      <div
        className={`kpi-info-modal result-popup result-popup--${result.kind}`}
        role={isSuccess ? 'status' : 'alert'}
        aria-live="polite"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="kpi-info-close" aria-label="Dismiss" onClick={onClose}><X aria-hidden="true" size={18} /></button>
        <span className="result-popup-icon" aria-hidden="true">{isSuccess ? '✓' : '✕'}</span>
        <div className="result-popup-body">
          <h3>{result.title}</h3>
          {result.message && <p>{result.message}</p>}
          <small className="muted">Closes automatically in a few seconds.</small>
        </div>
      </div>
    </div>,
    document.body,
  );
}
