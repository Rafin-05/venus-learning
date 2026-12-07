import type {FocusBadge as FocusBadgeType} from '../lib/api';

// Deep Focus badge cards, approved by Rafin: postcard-style planet artwork
// with the duration as the card title. The white pill is live website text,
// so it always shows the learner's real earned quantity. Badges live on the
// website only — they never appear on a printed certificate.
export default function FocusBadge({badge}: {badge: FocusBadgeType}) {
  const src = badge.target_minutes === 30
    ? '/badges/deep-focus-30-planet.webp'
    : '/badges/deep-focus-60-planet.webp';
  return <article className={`focus-badge-card focus-badge-card-${badge.target_minutes}`}>
    <img src={src} alt="" aria-hidden="true" />
    <div className="focus-badge-card-copy">
      <h3>{badge.target_minutes}-Minute Deep Focus</h3>
      <p>{badge.count} {badge.count === 1 ? 'badge' : 'badges'} earned</p>
    </div>
  </article>;
}
