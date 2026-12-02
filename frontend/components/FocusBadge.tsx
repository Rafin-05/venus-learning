import type {FocusBadge as FocusBadgeType} from '../lib/api';

// Deep Focus badge art, locked in by Rafin: the 30-minute badge is a gold
// faceted-diamond circle and the 60-minute badge is the same circle in icy
// transparent diamond. The image is shown circularly so the dark square
// corners of the crop never show. The earned count is shown in the collected
// message beside/under the badge, not on the badge itself. Badges live on the
// website only — they never appear on a printed certificate.
export default function FocusBadge({badge}: {badge: FocusBadgeType}) {
  const src = badge.target_minutes === 30 ? '/badges/deep-focus-30.png' : '/badges/deep-focus-60.png';
  return <span className="focus-badge">
    <img src={src} alt={`${badge.target_minutes}-minute Deep Focus badge`} />
  </span>;
}
