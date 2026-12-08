'use client';
import VenusLoading from '../../components/VenusLoading';
import {Suspense, useCallback, useEffect, useRef, useState} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import PortalShell from '../../components/PortalShell';
import FocusBadge from '../../components/FocusBadge';
import {all, api, post, getFocusBadges} from '../../lib/api';

function CertificatesContent() {
  const searchParams = useSearchParams();
  const [rows, setRows] = useState<any[]>([]);
  const [badges, setBadges] = useState<any[]>([]);
  const [eligible, setEligible] = useState<any[]>([]);
  const [statusByCourse, setStatusByCourse] = useState<Record<number, any>>({});
  const [selected, setSelected] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [origin, setOrigin] = useState('');
  const downloadTriggered = useRef(false);

  // The verify line on the certificate prints the site's own address, so it
  // stays correct wherever the site is deployed. Read it after mount to
  // avoid a server/client hydration mismatch.
  useEffect(() => { setOrigin(window.location.origin); }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [certificates, enrollments, focusBadges] = await Promise.all([all('/certificates/'), all('/enrollments/'), getFocusBadges()]);
      setRows(certificates);
      setBadges(focusBadges);
      // Deep link from the profile page: ?view=<id> opens that certificate,
      // ?download=<id> prints it. Otherwise the list starts with no
      // certificate opened.
      const target = Number(searchParams.get('view') || searchParams.get('download'));
      setSelected(certificates.some((certificate: any) => certificate.id === target) ? target : null);
      const eligibleRows = enrollments.filter((row: any) => row.progress_percent === 100);
      setEligible(eligibleRows);
      const statuses: Record<number, any> = {};
      await Promise.all(eligibleRows.map(async (row: any) => {
        try {
          statuses[row.course.id] = await api(`/courses/${row.course.id}/certificate-status/`);
        } catch {
          /* Leave the checklist blank; the button still reports the error. */
        }
      }));
      setStatusByCourse(statuses);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load certificates.');
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => { void load(); }, [load]);

  async function generate(id: number) {
    setBusy(id);
    setError('');
    try {
      await post(`/courses/${id}/certificate/`, {});
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not issue certificate.');
    } finally {
      setBusy(null);
    }
  }

  function print(id: number) {
    setSelected(id);
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  }

  // Deep link from the profile page: ?download=<id> prints that certificate
  // once it has loaded.
  useEffect(() => {
    const downloadId = Number(searchParams.get('download'));
    if (!loading && !downloadTriggered.current && downloadId && rows.some(certificate => certificate.id === downloadId)) {
      downloadTriggered.current = true;
      print(downloadId);
    }
  }, [loading, rows, searchParams]);

  const selectedCertificate = rows.find(certificate => certificate.id === selected) ?? null;

  return <PortalShell title="Your certificates & badges">
    {error && <p className="form-error non-certificate" role="alert">{error}</p>}
    {loading ? <VenusLoading label="Loading certificates…"/> : <>
      <div className="certificate-list non-certificate">
        {rows.map(certificate => <article className="panel certificate-row" key={certificate.id}>
          <Link className="certificate-course-thumb" href={`/learning/${certificate.course.id}`} aria-label={`Open ${certificate.course.title}`} style={{backgroundImage: `url(${certificate.course.thumbnail || '/course-placeholder.png'})`}} />
          <div className="certificate-row-info">
            <b><Link href={`/learning/${certificate.course.id}`}>{certificate.course.title}</Link></b>
            <span className="muted">Issued {new Date(certificate.issued_at).toLocaleDateString()} · Certificate {certificate.certificate_no}</span>
          </div>
          <div className="certificate-row-tools">
            <button className="btn btn-soft" onClick={() => setSelected(selected === certificate.id ? null : certificate.id)}>{selected === certificate.id ? 'Hide certificate' : 'View certificate'}</button>
            <button className="btn btn-primary" onClick={() => print(certificate.id)}>Download</button>
          </div>
        </article>)}
      </div>
      {!rows.length && <p className="non-certificate">No certificates yet. Complete every lesson, pass the final exam (or every quiz when there is no final), and finish every required assignment to qualify.</p>}
      {selectedCertificate && <><article className="panel certificate selected">
        <div className="certificate-meta">
          <span>ID: {selectedCertificate.certificate_no}</span>
          <span>Date Issued: {new Date(selectedCertificate.issued_at).toLocaleDateString()}</span>
        </div>
        <img className="certificate-wordmark" src="/venus-wordmark.png" alt="Venus Learning" />
        <p className="certificate-title">Certificate of Completion</p>
        <p className="certificate-certify">This is to certify that</p>
        <div className="recipient">{selectedCertificate.learner_name}</div>
        <p className="certificate-certify">has successfully completed the</p>
        <h2>{selectedCertificate.course.title}</h2>
        <p className="certificate-instructor">Instructor: {selectedCertificate.course.instructor_name}</p>
        <div className="certificate-bottom">
          <div className="certificate-signature">
            <div className="certificate-signature-script">Rafin</div>
            <div className="certificate-signature-rule" aria-hidden="true" />
            <div className="certificate-signature-name">Imam Hasan Rafin</div>
            <div className="certificate-signature-title">CEO, Venus Learning</div>
          </div>
          <div className="certificate-seal" aria-hidden="true">
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="57" fill="none" stroke="#1f7a5c" strokeWidth="1.5" strokeDasharray="0.5 4.5" strokeLinecap="round" />
              <circle cx="60" cy="60" r="52" fill="none" stroke="#1f7a5c" strokeWidth="1" />
              <circle cx="60" cy="60" r="32" fill="none" stroke="#1f7a5c" strokeWidth="1" />
              <defs><path id="seal-arc" d="M60,60 m-40,0 a40,40 0 1,1 80,0 a40,40 0 1,1 -80,0" fill="none" /></defs>
              <text fill="#1f7a5c" fontSize="11.5" fontWeight="700" letterSpacing="2">
                <textPath href="#seal-arc" textLength="250">• VENUS • LEARNING</textPath>
              </text>
              <text x="60" y="70" textAnchor="middle" fill="#1f7a5c" fontSize="22" fontWeight="700">SEAL</text>
            </svg>
          </div>
        </div>
        {origin && <p className="certificate-verify">Verify this certificate at {origin}/certificates/verify?no={selectedCertificate.certificate_no} using ID {selectedCertificate.certificate_no}</p>}
      </article>
      <div className="certificate-tools">
        <button className="btn btn-primary" onClick={() => print(selectedCertificate.id)}>Download PDF / Print</button>
        <p className="muted">In the print dialog, choose “Save as PDF” to download it.</p>
      </div></>}
      {badges.length > 0 && <section className="non-certificate">
        <h2>Deep Focus badges</h2>
        <p className="muted">Badges live on this website only — they never appear on a printed certificate.</p>
        <div className="focus-badge-list">
          {badges.map(badge => <div className="focus-badge-item" key={badge.target_minutes}>
            <FocusBadge badge={badge} />
          </div>)}
        </div>
      </section>}
      <section className="non-certificate">
        {eligible.filter(enrollment => !rows.some(certificate => certificate.course.id === enrollment.course.id)).map(enrollment => {
          const status = statusByCourse[enrollment.course.id];
          const canGenerate = status?.eligible === true;
          return <article className="panel certificate-course" key={enrollment.course.id}>
            <div className="certificate-course-head">
              <Link className="certificate-course-thumb" href={`/learning/${enrollment.course.id}`} aria-label={`Open ${enrollment.course.title}`} style={{backgroundImage: `url(${enrollment.course.thumbnail || '/course-placeholder.png'})`}} />
              <div>
                <h3><Link href={`/learning/${enrollment.course.id}`}>{enrollment.course.title}</Link></h3>
                <Link className="text-link" href={`/learning/${enrollment.course.id}`}>Open course →</Link>
              </div>
            </div>
            {status ? <>
              <ul>
                <li>{status.lessons.done === status.lessons.total ? '✓' : '✗'} Lessons — {status.lessons.done} of {status.lessons.total} complete</li>
                {status.final.exists
                  ? <li>{status.final.passed ? '✓' : '✗'} Final exam — {status.final.title}{status.final.passed ? ' — passed' : ' — not passed yet'}</li>
                  : <li>{status.quizzes.done === status.quizzes.total ? '✓' : '✗'} Quizzes — {status.quizzes.done} of {status.quizzes.total} passed</li>}
                <li>{status.assignments.done === status.assignments.total ? '✓' : '✗'} Required assignments — {status.assignments.done} of {status.assignments.total} graded</li>
              </ul>
              {!canGenerate && status.reasons?.length > 0 && <p className="muted">{status.reasons.join(' ')}</p>}
            </> : <p>All lessons are complete. Checking the remaining requirements…</p>}
            <button className="btn btn-primary" disabled={busy === enrollment.course.id || !canGenerate} onClick={() => generate(enrollment.course.id)}>{busy === enrollment.course.id ? 'Issuing…' : canGenerate ? 'Generate certificate' : 'Complete the checklist above first'}</button>
          </article>;
        })}
      </section>
    </>}
  </PortalShell>;
}

export default function Certificates() {
  return <Suspense fallback={<VenusLoading label="Loading certificates…"/>}>
    <CertificatesContent />
  </Suspense>;
}
