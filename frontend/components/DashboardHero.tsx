'use client';
import {useState} from 'react';
import Link from 'next/link';
import {Award} from 'lucide-react';
import {avatarSource, nameInitials} from '../lib/avatar';

/* Congratulations / welcome card from the eCommerce dashboard reference:
   a dark panel, a gold medal medallion, one big real headline value and a
   single action. The value must always be a real Venus number passed in by
   the page — never a shop figure from the reference image. The action
   (ctaLabel/ctaHref) is optional: a hero may show details only, with no
   link. Likewise an avatar with href: null renders as a plain picture
   with no link (instructor hero); href omitted still links to /profile. */
export type DashboardHeroAvatar = {src?: string | null; name: string; href?: string | null};

type Props = {
  title: string;
  value: string;
  valueLabel: string;
  note: string;
  ctaLabel?: string;
  ctaHref?: string;
  // When given, the gold medal medallion is replaced by the person's
  // profile picture (learner dashboard hero). Other dashboards omit it
  // and keep the medal.
  avatar?: DashboardHeroAvatar;
};

export default function DashboardHero({title, value, valueLabel, note, ctaLabel, ctaHref, avatar}: Props) {
  const [imageFailed, setImageFailed] = useState(false);
  const src = avatar ? avatarSource(avatar.src) : '';
  const avatarStyle = {flex: '0 0 auto', display: 'grid', placeItems: 'center', width: 96, height: 96, borderRadius: '50%', overflow: 'hidden', boxShadow: '0 14px 30px rgba(0,0,0,.35), inset 0 0 0 5px rgba(255,255,255,.25)'} as const;
  const avatarInner = avatar ? (src && !imageFailed
    ? <img src={src} alt="" onError={() => setImageFailed(true)} style={{width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%'}} />
    : <span className="avatar" aria-hidden="true" style={{width: 96, height: 96, fontSize: 26}}>{nameInitials(avatar.name)}</span>) : null;
  return <section className="dash-hero" aria-label={title}>
    <div className="dash-hero-copy">
      <h2>{title}</h2>
      <p className="dash-hero-value"><b>{value}</b><span>{valueLabel}</span></p>
      <p className="muted dash-hero-note">{note}</p>
      {ctaLabel && ctaHref ? <Link className="btn btn-primary dash-hero-cta" href={ctaHref}>{ctaLabel}</Link> : null}
    </div>
    {avatar ? (
      avatar.href === null ? (
        <span className="dash-hero-avatar" title="Your profile picture" aria-label="Your profile picture" style={avatarStyle}>{avatarInner}</span>
      ) : (
        <Link href={avatar.href ?? '/profile'} className="dash-hero-avatar" title="Change your profile picture" aria-label="View your profile — change your profile picture" style={avatarStyle}>{avatarInner}</Link>
      )
    ) : (
      <span className="dash-hero-medal" aria-hidden="true"><Award size={44} /></span>
    )}
  </section>;
}
