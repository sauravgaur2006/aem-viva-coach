import { useEffect, useRef, useState } from 'react';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import '@tensorflow/tfjs';

interface Props {
  onWarning: (reason: string) => void;
  active: boolean;
}

// Detects: person absence, multiple persons, phone (cell phone), book, laptop
const FORBIDDEN = new Set(['cell phone', 'book', 'laptop', 'remote']);
const WARN_COOLDOWN_MS = 4000;

const CameraProctor = ({ onWarning, active }: Props) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const modelRef = useRef<cocoSsd.ObjectDetection | null>(null);
  const lastWarnRef = useRef(0);
  const [status, setStatus] = useState('Initializing camera…');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let raf = 0;

    const run = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 }, audio: false });
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStatus('Loading detection model…');
        const model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
        if (cancelled) return;
        modelRef.current = model;
        setStatus('Proctoring active');
        setLoading(false);

        const tick = async () => {
          if (cancelled || !active || !videoRef.current || !modelRef.current) {
            raf = requestAnimationFrame(tick);
            return;
          }
          try {
            const preds = await modelRef.current.detect(videoRef.current);
            const persons = preds.filter(p => p.class === 'person');
            const forbidden = preds.find(p => FORBIDDEN.has(p.class) && p.score > 0.55);

            const now = Date.now();
            const canWarn = now - lastWarnRef.current > WARN_COOLDOWN_MS;

            let issue: string | null = null;
            if (persons.length === 0) issue = 'Face not detected — please look at the camera';
            else if (persons.length > 1) issue = 'Multiple people detected in frame';
            else if (forbidden) issue = `Prohibited object detected: ${forbidden.class}`;
            else {
              // gaze-ish: person bbox should be reasonably centered
              const p = persons[0];
              const v = videoRef.current;
              const cx = p.bbox[0] + p.bbox[2] / 2;
              const ratio = cx / v.videoWidth;
              if (ratio < 0.18 || ratio > 0.82) issue = 'Please look directly at the camera';
            }

            if (issue && canWarn) {
              lastWarnRef.current = now;
              onWarning(issue);
            }
            // overlay
            const c = canvasRef.current;
            if (c && videoRef.current) {
              c.width = videoRef.current.videoWidth;
              c.height = videoRef.current.videoHeight;
              const ctx = c.getContext('2d');
              if (ctx) {
                ctx.clearRect(0, 0, c.width, c.height);
                preds.forEach(p => {
                  const isBad = FORBIDDEN.has(p.class) || (p.class === 'person' && persons.length > 1);
                  ctx.strokeStyle = isBad ? '#f43f5e' : p.class === 'person' ? '#06d6a0' : '#3b82f6';
                  ctx.lineWidth = 2;
                  ctx.strokeRect(p.bbox[0], p.bbox[1], p.bbox[2], p.bbox[3]);
                  ctx.fillStyle = ctx.strokeStyle;
                  ctx.font = '12px Inter';
                  ctx.fillText(`${p.class} ${(p.score * 100).toFixed(0)}%`, p.bbox[0] + 4, p.bbox[1] + 14);
                });
              }
            }
          } catch (e) {
            // swallow per-frame errors
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch (err: any) {
        setStatus(`Camera error: ${err.message || err}`);
        setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, [active, onWarning]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-black/40 glass-card">
      <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
      <div className="absolute top-2 left-2 px-2 py-1 rounded-md text-[10px] font-bold tracking-wider bg-black/60 backdrop-blur text-accent-cyan flex items-center gap-1.5">
        <span className={`w-2 h-2 rounded-full ${loading ? 'bg-accent-amber' : 'bg-accent-cyan'} animate-pulse`} />
        {status.toUpperCase()}
      </div>
    </div>
  );
};

export default CameraProctor;
