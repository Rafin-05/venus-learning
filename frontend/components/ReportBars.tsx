/* Vertical bar chart in the Revenue Report language of the eCommerce
   dashboard reference: one bar per real Venus value, month/category label
   under each bar, value on top. Bars are pure CSS (no chart library); the
   list underneath keeps every value readable without hovering. When every
   value is 0 the chart says so honestly instead of drawing fake height. */
export type ReportBar = {label: string; value: number; tone?: string};

type Props = {
  title: string;
  subtitle: string;
  bars: ReportBar[];
  totalLabel: string;
  totalValue: string;
  footer?: string;
  legend?: {label: string; detail: string}[];
};

export default function ReportBars({title, subtitle, bars, totalLabel, totalValue, footer, legend}: Props) {
  const max = Math.max(0, ...bars.map(b => b.value));
  const total = bars.reduce((sum, b) => sum + b.value, 0);
  return <section className="panel portal-panel report-bars-panel">
    <div className="panel-head">
      <div><h2>{title}</h2><p className="muted">{subtitle}</p></div>
      <div className="report-bars-total"><b>{totalValue}</b><small>{totalLabel}</small></div>
    </div>
    {max === 0 ? <p className="muted">No data to chart yet — values will appear here once there is activity.</p> : <>
      <div className="report-bars" role="img" aria-label={`${title}: ${bars.map(b => `${b.label} ${b.value}`).join(', ')}. Total ${total}.`}>
        {bars.map(bar => <div className="report-bar" key={bar.label} title={`${bar.label}: ${bar.value}`}>
          <b>{bar.value}</b>
          <span className="report-bar-track"><i className={bar.tone || 'is-violet'} style={{height: `${Math.max(bar.value > 0 ? 6 : 0, bar.value * 100 / max)}%`}} /></span>
          <small>{bar.label}</small>
        </div>)}
      </div>
      {legend && <ul className="report-bars-legend">{legend.map((item, i) => <li key={i}><b>{i + 1}</b><span>{item.label}</span><small>{item.detail}</small></li>)}</ul>}
    </>}
    {footer && <p className="muted report-bars-footer">{footer}</p>}
  </section>;
}
