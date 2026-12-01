import type {ReactNode} from 'react';

// Eye-catchy success banner: a prominent checkmark in a filled circle plus
// bold message text, in the site's green success colours. Use it after every
// successful operation so the confirmation is impossible to miss — the
// message text itself should say what just happened.
export default function SuccessMessage({children}: {children: ReactNode}) {
  return <p className="success-banner" role="status"><span className="success-check" aria-hidden="true">✓</span><span>{children}</span></p>;
}
