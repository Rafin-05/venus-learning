'use client';

import Script from 'next/script';
import {usePathname} from 'next/navigation';
import {useEffect} from 'react';

/**
 * Jotform AI Agent ("Venus") embed, agent 01a254ea3588700082dfe963411351386a1e.
 *
 * Rendered site-wide from the root layout, after the page becomes
 * interactive. The script is NOT loaded on a monitored/proctored exam page
 * (/exams/<id>/proctored): a floating support chat there is a distraction,
 * could be used to ask the agent exam questions, and risks tripping the
 * proctoring monitor (tab-switch / looking-away / fullscreen-exit events).
 *
 * Limitation, stated honestly: the root layout persists across client-side
 * navigation, so if the widget already loaded on an earlier page, only
 * returning null here would leave its iframe in the DOM. The effect below
 * therefore also hides any Jotform agent iframe while on a proctored exam
 * route and restores it when the learner leaves. A direct visit (or refresh)
 * of a proctored exam URL never loads the script at all.
 */
const JOTFORM_AGENT_ID = '01a254ea3588700082dfe963411351386a1e';
const PROCTORED_EXAM_RE = /^\/exams\/[^/]+\/proctored\/?$/;

function hideAgentIframes(): Array<{el: HTMLElement; display: string}> {
  const hidden: Array<{el: HTMLElement; display: string}> = [];
  document
    .querySelectorAll('iframe[src*="jotform.com/agent"], iframe[src*="cdn.jotfor.ms"]')
    .forEach((iframe) => {
      const target = (iframe.parentElement ?? iframe) as HTMLElement;
      hidden.push({el: target, display: target.style.display});
      target.style.display = 'none';
    });
  return hidden;
}

export default function JotformAgent() {
  const pathname = usePathname();
  const isProctoredExam = pathname != null && PROCTORED_EXAM_RE.test(pathname);

  useEffect(() => {
    if (!isProctoredExam) return;
    const hidden = hideAgentIframes();
    return () => {
      hidden.forEach(({el, display}) => {
        el.style.display = display;
      });
    };
  }, [isProctoredExam]);

  if (isProctoredExam) return null;
  return (
    <Script
      src={`https://cdn.jotfor.ms/agent/embedjs/${JOTFORM_AGENT_ID}/embed.js`}
      strategy="afterInteractive"
    />
  );
}
