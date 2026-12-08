'use client';
import { ReactNode, useEffect } from 'react';
import { X } from 'lucide-react';

// Centred modal popup in the middle of the screen, reusing the KPI
// info-popup backdrop and box (.kpi-info-backdrop / .kpi-info-modal)
// so it matches the site in dark and light themes. Closes with the
// × button, the Escape key, or a click on the backdrop, and locks
// the page scroll while it is open.
export default function VenusModal({ open, title, onClose, children }: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="kpi-info-backdrop" onClick={onClose}>
      <div className="kpi-info-modal" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()} style={{ width: 'min(680px, 100%)', maxHeight: 'calc(100vh - 48px)', overflow: 'auto' }}>
        <button type="button" className="kpi-info-close" aria-label="Close" onClick={onClose}><X aria-hidden="true" size={18} /></button>
        {children}
      </div>
    </div>
  );
}
