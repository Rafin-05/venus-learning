'use client';
import {useCallback, useEffect, useRef, useState} from 'react';
import {post} from '../lib/api';
import {
  LOOKING_AWAY_SUSTAINED_MS,
  LookingAwayTracker,
  analyseGaze,
  type Landmark,
} from '../lib/lookingAway';

/**
 * Exam monitoring (AI proctoring v1) — camera only during the exam.
 *
 * What it does: after the learner gives explicit consent, it opens the
 * camera (small preview), watches for face presence (0, 1, or 2+ faces),
 * sustained looking-away (>5 s), tab/window switches, fullscreen exit, and
 * copy/cut/paste attempts, and reports short alert EVENTS to
 * /api/proctoring/<id>/events/. Only those events are saved.
 *
 * Face presence + gaze tracking both run on-device via MediaPipe
 * FaceLandmarker (numFaces: 3, loaded on demand from pinned jsDelivr WASM +
 * Google model storage), with optional fallback to window.FaceDetector if
 * MediaPipe cannot load. No video, audio, or facial landmarks ever leave the
 * learner's browser.
 */

type FaceDetectorCtor = new (opts?: {fastMode?: boolean; maxDetectedFaces?: number}) => {
  detect(input: HTMLVideoElement): Promise<{boundingBox: unknown}[]>;
};
declare global {
  interface Window {
    FaceDetector?: FaceDetectorCtor;
  }
}

type FaceLandmarkerLike = {
  detectForVideo(video: HTMLVideoElement, timestampMs: number): {
    faceLandmarks?: Landmark[][];
  };
  close(): void;
};
type TasksVisionModule = {
  FilesetResolver: {
    forVisionTasks(wasmUrl: string): Promise<unknown>;
  };
  FaceLandmarker: {
    createFromOptions(
      vision: unknown,
      options: {
        baseOptions: {modelAssetPath: string; delegate: string};
        runningMode: string;
        numFaces: number;
      },
    ): Promise<FaceLandmarkerLike>;
  };
};

type Session = {id: number; risk_score: number; risk_band: string; status: string};
export type RiskReason = {event_type: string; label: string; count: number; points_each: number; points: number};
export type MonitoringResult = {
  session?: number; risk_score: number; risk_band: string; threshold: number;
  result_accepted: boolean; reasons: RiskReason[];
  chances_used: number; chances_remaining: number; max_chances: number;
};
const RISK_CRITERIA: Array<[string, number]> = [
  ['No face visible in the camera', 15],
  ['More than one face visible', 20],
  ['Looking away from the screen for more than 5 seconds', 5],
  ['Exam/contest tab hidden or window lost focus', 10],
  ['Left fullscreen during the exam/contest', 10],
  ['Camera unavailable or permission denied', 15],
  ['Copy, cut, or paste attempted', 10],
];

export function RiskResultPopup({result, onClose}: {result: MonitoringResult; onClose: () => void}) {
  return <div className="kpi-info-backdrop monitoring-popup-backdrop" role="presentation">
    <div className="kpi-info-modal monitoring-popup" role="dialog" aria-modal="true" aria-labelledby="risk-result-title">
      <h2 id="risk-result-title">{result.result_accepted ? 'Result accepted' : 'Result not accepted'}</h2>
      <p>Your AI monitoring risk score is <b>{result.risk_score} / 100</b> ({result.risk_band}).</p>
      <div className="monitoring-risk-bands" aria-label="Risk score bands">
        <span><b>0–29</b>Low</span><span><b>30–59</b>Medium</span><span><b>60–100</b>High — not accepted</span>
      </div>
      <h3>Reasons</h3>
      {result.reasons.length ? <table><thead><tr><th>Alert</th><th>Times</th><th>Points</th></tr></thead><tbody>
        {result.reasons.map(reason => <tr key={reason.event_type}><td>{reason.label}</td><td>{reason.count} × {reason.points_each}</td><td>{reason.points}</td></tr>)}
      </tbody></table> : <p>No monitoring alerts were recorded.</p>}
      <p>{result.result_accepted
        ? 'Your result counts normally.'
        : 'Because the score is 60 or higher, this result does not count.'}</p>
      <p><b>Chances:</b> {result.chances_used} of {result.max_chances} used · {result.chances_remaining} remaining.</p>
      <button className="btn btn-primary" type="button" onClick={onClose}>Close</button>
    </div>
  </div>;
}


type Props = {
  /** Whether the instructor configured fullscreen requirement for this exam. */
  requireFullscreen?: boolean;
  /** Parent sets this true (e.g. after submission) to stop monitoring. */
  stopped: boolean;
  onSessionChange: (session: Session | null) => void;
  /** (monitoringActive, cameraBlocked) — the exam page locks the questions while blocked. */
  onMonitoringChange: (active: boolean, blocked: boolean) => void;
} & (
  | {quizId: number; contestId?: never}
  | {contestId: number; quizId?: never}
);

type Stage = 'consent' | 'starting' | 'active' | 'blocked' | 'ended';

const SEND_GAP_MS = 5000; // at most one event of each type per 5 seconds
const FACE_CHECK_MS = 2000;
const MEDIAPIPE_VERSION = '0.10.14';
const MEDIAPIPE_CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}`;
const FACE_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export default function ProctorMonitor({quizId, contestId, requireFullscreen = false, stopped, onSessionChange, onMonitoringChange}: Props) {
  const [stage, setStage] = useState<Stage>('consent');
  const [session, setSession] = useState<Session | null>(null);
  const [faceCheck, setFaceCheck] = useState<'checking' | 'on' | 'unavailable'>('checking');
  const [gazeCheck, setGazeCheck] = useState<'checking' | 'on' | 'unavailable'>('checking');
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<{detect(input: HTMLVideoElement): Promise<{boundingBox: unknown}[]>} | null>(null);
  const landmarkerRef = useRef<FaceLandmarkerLike | null>(null);
  const landmarkerLoadingRef = useRef(false);
  const lastVideoTsRef = useRef(0);
  const gazeTrackerRef = useRef(new LookingAwayTracker());
  const lastSentRef = useRef<Record<string, number>>({});
  const sessionRef = useRef<Session | null>(null);
  const endedRef = useRef(false);

  const attachVideoElement = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node;
    if (node && streamRef.current && node.srcObject !== streamRef.current) {
      node.srcObject = streamRef.current;
      node.play().catch(() => undefined);
    }
  }, []);

  function stopCamera() {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }

  function closeLandmarker() {
    try {
      landmarkerRef.current?.close();
    } catch { /* Already closed. */ }
    landmarkerRef.current = null;
    lastVideoTsRef.current = 0;
    gazeTrackerRef.current.reset();
  }

  /**
   * Load MediaPipe FaceLandmarker in the browser (CDN library + WASM +
   * model) with numFaces: 3 so it powers BOTH face-count checks (0, 1, or
   * multiple faces) AND gaze / looking-away detection in all modern browsers
   * without needing Chrome's experimental FaceDetector flag.
   */
  async function startVisionModels(hasNativeFallback: boolean): Promise<void> {
    if (landmarkerRef.current) {
      setFaceCheck('on');
      setGazeCheck('on');
      return;
    }
    if (landmarkerLoadingRef.current) return;
    landmarkerLoadingRef.current = true;
    if (!hasNativeFallback) setFaceCheck('checking');
    setGazeCheck('checking');
    try {
      const visionUrl = MEDIAPIPE_CDN;
      const vision = (await import(/* webpackIgnore: true */ visionUrl)) as unknown as TasksVisionModule;
      const fileset = await vision.FilesetResolver.forVisionTasks(`${MEDIAPIPE_CDN}/wasm`);
      const options = {
        baseOptions: {modelAssetPath: FACE_LANDMARKER_MODEL_URL, delegate: 'GPU'},
        runningMode: 'VIDEO',
        numFaces: 3,
      };
      try {
        landmarkerRef.current = await vision.FaceLandmarker.createFromOptions(fileset, options);
      } catch {
        // GPU delegate is not available everywhere; fall back to CPU.
        landmarkerRef.current = await vision.FaceLandmarker.createFromOptions(fileset, {
          ...options,
          baseOptions: {...options.baseOptions, delegate: 'CPU'},
        });
      }
      setFaceCheck('on');
      setGazeCheck('on');
    } catch {
      landmarkerRef.current = null;
      setGazeCheck('unavailable');
      if (!hasNativeFallback) {
        setFaceCheck('unavailable');
      }
    } finally {
      landmarkerLoadingRef.current = false;
    }
  }

  async function sendEvent(eventType: string, detail: Record<string, unknown> = {}) {
    const current = sessionRef.current;
    if (!current) return;
    const now = Date.now();
    if (now - (lastSentRef.current[eventType] || 0) < SEND_GAP_MS) return;
    lastSentRef.current[eventType] = now;
    try {
      const updated = await post<Session>(`/proctoring/${current.id}/events/`, {
        events: [{event_type: eventType, detail}],
      });
      setSession(updated);
      sessionRef.current = updated;
    } catch {
      setNotice('Monitoring events could not be sent. Check your connection — the exam continues.');
    }
  }

  async function startCamera(): Promise<boolean> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {width: {ideal: 640}, height: {ideal: 480}, facingMode: 'user'},
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => undefined);
      }
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          if (endedRef.current) return;
          void sendEvent('CAMERA_BLOCKED', {reason: 'camera-track-ended'});
          setStage('blocked');
          onMonitoringChange(false, true);
        };
      }
      return true;
    } catch {
      return false;
    }
  }

  async function enterFullscreen() {
    if (typeof document === 'undefined' || document.fullscreenElement) {
      setIsFullscreen(true);
      return;
    }
    try {
      await document.documentElement.requestFullscreen?.();
      setIsFullscreen(Boolean(document.fullscreenElement));
    } catch {
      setIsFullscreen(false);
    }
  }

  function initNativeDetector(): boolean {
    if (typeof window !== 'undefined' && window.FaceDetector) {
      try {
        detectorRef.current = new window.FaceDetector({fastMode: true, maxDetectedFaces: 3});
        setFaceCheck('on');
        return true;
      } catch {
        detectorRef.current = null;
      }
    }
    return false;
  }

  async function startMonitoring() {
    setError('');
    setStage('starting');
    let created: Session;
    try {
      created = await post<Session>('/proctoring/', contestId ? {contest: contestId, consent_given: true} : {quiz: quizId, consent_given: true});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the monitored session.');
      setStage('consent');
      return;
    }
    setSession(created);
    sessionRef.current = created;
    onSessionChange(created);
    const cameraOk = await startCamera();
    if (!cameraOk) {
      await sendEvent('CAMERA_BLOCKED', {reason: 'permission-denied-or-unavailable'});
      setStage('blocked');
      onMonitoringChange(false, true);
      return;
    }
    // Request fullscreen AFTER camera permission resolves so the browser's
    // camera prompt does not kick the window out of fullscreen.
    if (requireFullscreen) {
      await enterFullscreen();
    }
    const hasNative = initNativeDetector();
    void startVisionModels(hasNative);
    setStage('active');
    onMonitoringChange(true, false);
  }

  async function retryCamera() {
    setError('');
    const cameraOk = await startCamera();
    if (!cameraOk) {
      setError('The camera is still unavailable. Allow camera access for this site, then try again.');
      return;
    }
    if (requireFullscreen) {
      await enterFullscreen();
    }
    const hasNative = detectorRef.current !== null || initNativeDetector();
    void startVisionModels(hasNative);
    setStage('active');
    onMonitoringChange(true, false);
  }

  // Ensure the stream is bound whenever the active <video> mounts.
  useEffect(() => {
    if (stage === 'active' && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      videoRef.current.play().catch(() => undefined);
    }
  }, [stage]);

  // Stop monitoring when the parent asks (e.g. quiz submitted).
  useEffect(() => {
    if (!stopped || endedRef.current || !sessionRef.current) return;
    endedRef.current = true;
    const current = sessionRef.current;
    stopCamera();
    closeLandmarker();
    post<Session>(`/proctoring/${current.id}/end/`, {}).catch(() => undefined);
    setStage('ended');
    onMonitoringChange(false, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopped]);

  // Signal checks while monitoring is active.
  useEffect(() => {
    if (stage !== 'active') return;
    const onVisibility = () => {
      if (document.hidden) void sendEvent('TAB_SWITCH', {reason: 'tab-hidden'});
    };
    const onBlur = () => void sendEvent('TAB_SWITCH', {reason: 'window-blur'});
    const onCopy = (event: Event) => {
      event.preventDefault();
      void sendEvent('COPY_ATTEMPT', {kind: event.type});
    };
    const onFullscreen = () => {
      const activeFs = Boolean(document.fullscreenElement);
      setIsFullscreen(activeFs);
      if (!activeFs) void sendEvent('FULLSCREEN_EXIT', {});
    };
    setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('copy', onCopy);
    document.addEventListener('cut', onCopy);
    document.addEventListener('paste', onCopy);
    document.addEventListener('fullscreenchange', onFullscreen);
    const faceTimer = window.setInterval(async () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0) return;

      const landmarker = landmarkerRef.current;
      if (landmarker) {
        try {
          // MediaPipe VIDEO mode requires strictly increasing timestamps.
          const rawTs = Math.floor(performance.now());
          const ts = rawTs > lastVideoTsRef.current ? rawTs : lastVideoTsRef.current + 1;
          lastVideoTsRef.current = ts;
          const result = landmarker.detectForVideo(video, ts);
          const allFaces = result.faceLandmarks || [];
          if (allFaces.length === 0) {
            gazeTrackerRef.current.observe(false, Date.now());
            await sendEvent('NO_FACE', {faces: 0});
            return;
          }
          if (allFaces.length > 1) {
            gazeTrackerRef.current.observe(false, Date.now());
            await sendEvent('MULTIPLE_FACES', {faces: allFaces.length});
            return;
          }
          const gaze = analyseGaze(allFaces[0]);
          if (!gaze) {
            gazeTrackerRef.current.observe(false, Date.now());
            return;
          }
          if (gazeTrackerRef.current.observe(gaze.lookingAway, Date.now())) {
            await sendEvent('LOOKING_AWAY', {
              reason: gaze.reason,
              horizontal_offset: Number(gaze.horizontalOffset.toFixed(2)),
              vertical_offset: Number(gaze.verticalOffset.toFixed(2)),
              head_yaw: Number(gaze.headYaw.toFixed(2)),
              sustained_ms: LOOKING_AWAY_SUSTAINED_MS,
            });
          }
          return;
        } catch {
          /* Fall through to native detector if one frame fails. */
        }
      }

      // Optional fallback when MediaPipe has not loaded yet and native FaceDetector exists.
      const detector = detectorRef.current;
      if (detector) {
        try {
          const faces = await detector.detect(video);
          if (faces.length === 0) await sendEvent('NO_FACE', {faces: 0});
          else if (faces.length > 1) await sendEvent('MULTIPLE_FACES', {faces: faces.length});
        } catch { /* One failed frame is not an event. */ }
      }
    }, FACE_CHECK_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('cut', onCopy);
      document.removeEventListener('paste', onCopy);
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.clearInterval(faceTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // Always release the camera when this component leaves the page.
  useEffect(() => () => {
    stopCamera();
    closeLandmarker();
  }, []);

  if (stage === 'ended') {
    return (
      <div className="panel" role="status">
        <h2>Monitoring ended</h2>
        <p className="muted">The camera is off. Your automatic risk result is shown in the result popup.</p>
      </div>
    );
  }

  if (stage === 'blocked') {
    return (
      <div className="panel" role="alert">
        <h2>Camera blocked — exam paused</h2>
        <p>
          This is a monitored exam, so it cannot continue without a camera. Your
          camera is blocked or permission was denied. No video is recorded — the
          camera is only used to check that one face is visible during the exam.
        </p>
        <p className="muted">Allow camera access for this site in your browser, then try again. If you cannot, contact your instructor or an administrator.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary" type="button" onClick={() => void retryCamera()}>Try camera again</button>
      </div>
    );
  }

  if (stage === 'consent' || stage === 'starting') {
    return (
      <div className="kpi-info-backdrop monitoring-popup-backdrop" role="presentation">
        <div className="kpi-info-modal monitoring-popup" role="dialog" aria-modal="true" aria-labelledby="monitoring-criteria-title">
          <h2 id="monitoring-criteria-title">AI camera monitoring criteria</h2>
          <p>Please read and acknowledge this before the questions unlock. Your camera turns on only during this exam/contest. <b>No video or audio is recorded or stored</b> — only the short alert events below are saved.</p>
          <table>
            <thead><tr><th>Alert</th><th>Risk points each time</th></tr></thead>
            <tbody>{RISK_CRITERIA.map(([label, points]) => <tr key={label}><td>{label}</td><td>{points}</td></tr>)}</tbody>
          </table>
          <div className="monitoring-risk-bands" aria-label="Risk score bands">
            <span><b>0–29</b>Low</span><span><b>30–59</b>Medium</span><span><b>60–100</b>High</span>
          </div>
          <p><b>Automatic decision:</b> if your final risk score is <b>60 or higher, your result will not be accepted</b>. You have a maximum of <b>3 monitored chances</b> in total. Afterward, you will see your final risk score and the reasons behind it.</p>
          <p className="muted">Keep one face visible, look at the screen, stay on this tab, and do not copy or paste.</p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn btn-primary" type="button" disabled={stage === 'starting'} onClick={() => void startMonitoring()}>
            {stage === 'starting' ? 'Starting…' : 'I understand — turn on my camera and start'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="panel" aria-live="polite">
      <div className="panel-head">
        <div>
          <h2>Monitoring is on</h2>
          <p className="muted">
            Camera is on for this exam only. No video is recorded — only short alerts are saved.
            {faceCheck === 'checking' ? ' Loading on-device face & gaze detection…' : ''}
            {faceCheck === 'on' && gazeCheck === 'on' ? ' Face presence and gaze checks are active.' : ''}
            {faceCheck === 'unavailable' ? ' Face check is unavailable in this browser; tab, camera, and copy checks still run.' : ''}
            {faceCheck !== 'unavailable' && gazeCheck === 'unavailable' ? ' Looking-away check is unavailable (MediaPipe could not load); face, tab, camera, and copy checks still run.' : ''}
          </p>
        </div>
        <span className="muted">Risk score: {session?.risk_score ?? 0} ({session?.risk_band ?? 'low'})</span>
      </div>
      <video
        ref={attachVideoElement}
        autoPlay
        muted
        playsInline
        aria-label="Camera preview for exam monitoring"
        style={{width: 200, height: 150, borderRadius: 12, background: '#111', objectFit: 'cover', transform: 'scaleX(-1)'}}
      />
      {requireFullscreen && !isFullscreen && (
        <p className="form-error" role="alert" style={{marginTop: 10}}>
          Fullscreen mode is required for this exam.{' '}
          <button type="button" className="btn btn-soft" onClick={() => void enterFullscreen()}>
            Re-enter fullscreen
          </button>
        </p>
      )}
      {notice && <p className="form-error" role="alert">{notice}</p>}
    </div>
  );
}
