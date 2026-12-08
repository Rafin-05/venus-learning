import Link from 'next/link';
import {Award} from 'lucide-react';

/* Congratulations / welcome card from the eCommerce dashboard reference:
   a dark panel, a gold medal medallion, one big real headline value and a
   single action. The value must always be a real Venus number passed in by
   the page — never a shop figure from the reference image. */
type Props = {
  title: string;
  value: string;
  valueLabel: string;
  note: string;
  ctaLabel: string;
  ctaHref: string;
};

export default function DashboardHero({title, value, valueLabel, note, ctaLabel, ctaHref}: Props) {
  return <section className="dash-hero" aria-label={title}>
    <div className="dash-hero-copy">
      <h2>{title}</h2>
      <p className="dash-hero-value"><b>{value}</b><span>{valueLabel}</span></p>
      <p className="muted dash-hero-note">{note}</p>
      <Link className="btn btn-primary dash-hero-cta" href={ctaHref}>{ctaLabel}</Link>
    </div>
    <span className="dash-hero-medal" aria-hidden="true"><Award size={44} /></span>
  </section>;
}
