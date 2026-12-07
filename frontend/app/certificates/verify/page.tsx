'use client';
import VenusLoading from '../../../components/VenusLoading';
import {Suspense, useCallback, useEffect, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {api, type CertificateVerification} from '../../../lib/api';

function VerifyCertificateContent() {
  const searchParams = useSearchParams();
  const [number, setNumber] = useState('');
  const [result, setResult] = useState<CertificateVerification | null>(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const verify = useCallback(async (value: string) => {
    const no = value.trim();
    if (!no) {
      setError('Enter a certificate number.');
      return;
    }
    setChecking(true);
    setError('');
    setResult(null);
    try {
      setResult(await api<CertificateVerification>(`/certificates/verify/?no=${encodeURIComponent(no)}`));
    } catch {
      // A 404 from the lookup means the number matches no certificate.
      setResult({valid: false});
    } finally {
      setChecking(false);
    }
  }, []);

  // Deep link from a printed certificate: ?no=<uuid> verifies immediately.
  useEffect(() => {
    const no = searchParams.get('no');
    if (no) {
      setNumber(no);
      void verify(no);
    }
  }, [searchParams, verify]);

  return <main className="auth-wrap"><div className="auth">
    <div className="eyebrow">Venus Learning</div>
    <h1>Verify a certificate</h1>
    <p className="muted">Enter the certificate number printed on the certificate to check that it is genuine.</p>
    <form onSubmit={event => { event.preventDefault(); void verify(number); }}>
      <div className="field">
        <label htmlFor="certificate-no">Certificate number</label>
        <input id="certificate-no" value={number} onChange={event => setNumber(event.target.value)} placeholder="e.g. 7f3a9c2e-4b1d-4e8a-9c5f-2d6b8e1a3c4d" autoComplete="off" />
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={checking}>{checking ? 'Checking…' : 'Verify certificate'}</button>
    </form>
    {result && result.valid && <div className="verify-result valid">
      <p className="success">✓ This certificate is verified.</p>
      <dl>
        <div><dt>Learner</dt><dd>{result.learner_name}</dd></div>
        <div><dt>Course</dt><dd>{result.course_title}</dd></div>
        <div><dt>Instructor</dt><dd>{result.instructor_name}</dd></div>
        <div><dt>Issued</dt><dd>{result.issued_at ? new Date(result.issued_at).toLocaleDateString() : ''}</dd></div>
        <div><dt>Certificate number</dt><dd>{result.certificate_no}</dd></div>
      </dl>
    </div>}
    {result && !result.valid && <div className="verify-result invalid">
      <p className="form-error">No certificate matches this number.</p>
      <p className="muted">Check the number on the certificate and try again — it must match exactly.</p>
    </div>}
    <p className="muted"><Link className="text-link" href="/">Back to Venus Learning</Link></p>
  </div></main>;
}

export default function VerifyCertificate() {
  return <Suspense fallback={<VenusLoading label="Loading…"/>}>
    <VerifyCertificateContent />
  </Suspense>;
}
