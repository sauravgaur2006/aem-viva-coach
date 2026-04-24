import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { Mic, MicOff, AlertTriangle, Clock, Loader2, Camera } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import BackgroundCanvas from '@/components/BackgroundCanvas';
import CameraProctor from '@/components/proctor/CameraProctor';
import { createRecognition, isSpeechSupported, requestMicPermission } from '@/lib/speech';

const QUESTION_SECONDS = 180;
const MAX_WARNINGS = 3;
const QUESTIONS_PER_TEST = 5;

type Stage = 'briefing' | 'running' | 'submitting' | 'done';

const Viva = () => {
  const { mode, unitId } = useParams();
  const navigate = useNavigate();

  const [stage, setStage] = useState<Stage>('briefing');
  const [questions, setQuestions] = useState<any[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUESTION_SECONDS);
  const [warnings, setWarnings] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [results, setResults] = useState<any[]>([]);
  const [grading, setGrading] = useState(false);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [awaitingResumeGesture, setAwaitingResumeGesture] = useState(false);

  const recognitionRef = useRef<any>(null);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const transcriptRef = useRef('');
  const stageRef = useRef<Stage>('briefing');
  const sessionIdRef = useRef<string | null>(null);
  const micGrantedRef = useRef(false);
  const startingRef = useRef(false);
  const runningSinceRef = useRef<number>(0);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { transcriptRef.current = transcript; }, [transcript]);

  // Load questions
  useEffect(() => {
    const load = async () => {
      const { data: { session: auth } } = await supabase.auth.getSession();
      if (!auth) { navigate('/auth'); return; }
      let query = supabase.from('questions').select('*');
      if (mode === 'unit' && unitId) query = query.eq('unit_id', Number(unitId));
      const { data, error } = await query;
      if (error || !data) { toast.error('Failed to load questions'); return; }
      const shuffled = [...data].sort(() => Math.random() - 0.5).slice(0, QUESTIONS_PER_TEST);
      if (shuffled.length < QUESTIONS_PER_TEST) {
        toast.error(`Only ${shuffled.length} questions available`);
      }
      setQuestions(shuffled);
    };
    load();
  }, [mode, unitId, navigate]);

  // Tab visibility / fullscreen exit / blur => terminate
  useEffect(() => {
    if (stage !== 'running') return;
    // Grace period after stage flips to 'running' so that the browser's
    // mic/camera permission prompt (which steals focus) doesn't immediately
    // trigger a blur-based termination.
    const GRACE_MS = 2500;
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        if (Date.now() - runningSinceRef.current < GRACE_MS) return;
        terminateSession('Tab/window switched');
      }
    };
    const onBlur = () => {
      if (Date.now() - runningSinceRef.current < GRACE_MS) return;
      terminateSession('Window lost focus');
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', onBlur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // Block right click / copy during test
  useEffect(() => {
    if (stage !== 'running') return;
    const block = (e: Event) => e.preventDefault();
    document.addEventListener('contextmenu', block);
    document.addEventListener('copy', block);
    return () => {
      document.removeEventListener('contextmenu', block);
      document.removeEventListener('copy', block);
    };
  }, [stage]);

  const primeMicAccess = useCallback(() => {
    if (micGrantedRef.current) return;
    requestMicPermission().then((permission) => {
      if (permission.ok) {
        micGrantedRef.current = true;
        return;
      }
      setMicError(permission.message || 'Microphone permission is required to convert your speech into text.');
      setAwaitingResumeGesture(true);
      stopListening();
      toast.error(permission.message || 'Microphone permission is required to take the viva.');
    });
  }, [stopListening]);

  const startListening = useCallback((fromGesture = false) => {
    if (recognitionRef.current) return true;
    setMicError(null);
    setAwaitingResumeGesture(false);
    if (!isSpeechSupported()) {
      setMicError('Speech recognition is not supported in this browser. Use Chrome or Edge.');
      toast.error('Speech recognition not supported in this browser. Use Chrome or Edge.');
      return false;
    }
    const rec = createRecognition(
      (text, isFinal) => {
        if (isFinal) {
          setTranscript(prev => (prev ? prev + ' ' : '') + text);
          setInterim('');
        } else {
          setInterim(text);
        }
      },
      (e) => {
        if (e.error === 'no-speech') return;
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          setMicError('Microphone blocked. Allow mic access in your browser and click Resume.');
          setAwaitingResumeGesture(true);
          toast.error('Microphone blocked. Allow mic access in your browser and click "Resume".');
          setListening(false);
          recognitionRef.current = null;
          return;
        }
        if (e.error === 'audio-capture') {
          setMicError('No microphone was detected on this device.');
          setAwaitingResumeGesture(true);
          setListening(false);
          recognitionRef.current = null;
          return;
        }
        if (e.error === 'aborted') return;
        setMicError(`Speech recognition error: ${e.error}`);
        setAwaitingResumeGesture(true);
        console.warn('STT error', e);
      }
    );
    if (!rec) return false;
    recognitionRef.current = rec;
    try {
      rec.onend = () => {
        // auto-restart if still in running stage
        if ((stageRef.current === 'running' || startingRef.current) && recognitionRef.current === rec) {
          // small delay so Chrome doesn't throw InvalidStateError
          setTimeout(() => {
            if ((stageRef.current === 'running' || startingRef.current) && recognitionRef.current === rec) {
              try {
                rec.start();
              } catch (err: any) {
                console.warn('restart failed', err);
                setListening(false);
                setAwaitingResumeGesture(true);
                setMicError('Microphone needs a fresh click to continue. Press Resume.');
                recognitionRef.current = null;
              }
            }
          }, 250);
        } else {
          setListening(false);
        }
      };
      rec.start();
      setListening(true);
      return true;
    } catch (e: any) {
      console.error(e);
      recognitionRef.current = null;
      setListening(false);
      setAwaitingResumeGesture(true);
      setMicError(
        fromGesture
          ? 'Microphone could not start. Allow browser access, then tap Resume again.'
          : 'Could not start microphone. Check browser permissions and click Resume.'
      );
      toast.error('Could not start microphone. Check browser permissions.');
      return false;
    }
  }, []);

  const resumeListening = useCallback(() => {
    primeMicAccess();
    startListening(true);
  }, [primeMicAccess, startListening]);

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      rec.onend = null;
      try { rec.stop(); } catch {}
    }
    recognitionRef.current = null;
    setListening(false);
  }, []);

  const beginTest = async () => {
    if (questions.length === 0) { toast.error('No questions loaded'); return; }
    startingRef.current = true;
    stopListening();
    startListening(true);
    primeMicAccess();

    const { data: { session: auth } } = await supabase.auth.getSession();
    if (!auth) {
      startingRef.current = false;
      stopListening();
      navigate('/auth');
      return;
    }
    const { data, error } = await supabase.from('viva_sessions').insert({
      user_id: auth.user.id,
      mode: mode === 'full' ? 'full' : 'unit',
      unit_id: mode === 'unit' && unitId ? Number(unitId) : null,
      max_score: questions.length * 9,
    }).select().single();
    if (error || !data) {
      startingRef.current = false;
      stopListening();
      toast.error('Could not start session');
      return;
    }
    sessionIdRef.current = data.id;
    setSessionId(data.id);
    setStage('running');
    startingRef.current = false;
    runningSinceRef.current = Date.now();
    setCurrentIdx(0);
    setTimeLeft(QUESTION_SECONDS);
    setTranscript('');
    setInterim('');
    startTimeRef.current = Date.now();

    // try fullscreen
    try { await document.documentElement.requestFullscreen?.(); } catch {}
  };

  // Timer
  useEffect(() => {
    if (stage !== 'running') return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          handleNext(true);
          return QUESTION_SECONDS;
        }
        return t - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, currentIdx]);

  const handleProctorWarning = useCallback((reason: string) => {
    if (stageRef.current !== 'running') return;
    setWarningMsg(reason);
    setTimeout(() => setWarningMsg(null), 3500);
    setWarnings(prev => {
      const next = prev + 1;
      if (next >= MAX_WARNINGS) {
        terminateSession(`${MAX_WARNINGS} proctor warnings reached`);
      }
      if (sessionIdRef.current) {
        supabase.from('viva_sessions').update({ warnings: next }).eq('id', sessionIdRef.current).then(() => {});
      }
      return next;
    });
  }, []);

  const gradeAnswer = async (q: any, finalTranscript: string, timeTakenSec: number) => {
    try {
      const { data, error } = await supabase.functions.invoke('grade-answer', {
        body: { question: q.question, reference_answer: q.reference_answer, transcript: finalTranscript },
      });
      if (error) throw error;
      const verdict = data.verdict || 'incorrect';
      const score = data.score ?? 0;
      const feedback = data.feedback || '';
      await supabase.from('viva_answers').insert({
        session_id: sessionIdRef.current,
        question_id: q.id,
        question_text: q.question,
        reference_answer: q.reference_answer,
        transcript: finalTranscript,
        score, verdict, feedback,
        time_taken_sec: timeTakenSec,
      });
      return { score, verdict, feedback };
    } catch (e: any) {
      console.error('grading failed', e);
      toast.error('Grading service unavailable for this question');
      await supabase.from('viva_answers').insert({
        session_id: sessionIdRef.current,
        question_id: q.id,
        question_text: q.question,
        reference_answer: q.reference_answer,
        transcript: finalTranscript,
        score: 0, verdict: 'incorrect', feedback: 'Grading failed',
        time_taken_sec: timeTakenSec,
      });
      return { score: 0, verdict: 'incorrect', feedback: 'Grading failed' };
    }
  };

  const handleNext = async (auto = false) => {
    if (grading) return;
    setGrading(true);
    stopListening();
    const q = questions[currentIdx];
    const finalT = (transcriptRef.current + ' ' + interim).trim();
    const taken = Math.round((Date.now() - startTimeRef.current) / 1000);
    const r = await gradeAnswer(q, finalT, taken);
    const newResults = [...results, r];
    setResults(newResults);
    setGrading(false);

    if (currentIdx + 1 >= questions.length) {
      finalizeSession(newResults);
    } else {
      setCurrentIdx(i => i + 1);
      setTranscript('');
      setInterim('');
      setTimeLeft(QUESTION_SECONDS);
      startTimeRef.current = Date.now();
      setTimeout(startListening, 400);
      if (auto) toast.message('Time up — moving on');
    }
  };

  const finalizeSession = async (allResults: any[]) => {
    const activeSessionId = sessionIdRef.current;
    if (!activeSessionId) {
      toast.error('Result could not be saved because the session was missing.');
      navigate('/dashboard');
      return;
    }
    const total = allResults.reduce((a, r) => a + (r.score || 0), 0);
    await supabase.from('viva_sessions').update({
      status: 'completed', total_score: total, completed_at: new Date().toISOString(),
    }).eq('id', activeSessionId);
    setStage('done');
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    toast.success('Viva completed!');
    navigate(`/result/${activeSessionId}`);
  };

  const terminateSession = async (reason: string) => {
    const activeSessionId = sessionIdRef.current;
    if (stageRef.current !== 'running') return;
    setStage('submitting');
    stopListening();
    if (timerRef.current) clearInterval(timerRef.current);
    // grade current question with whatever we have
    const q = questions[currentIdx];
    if (activeSessionId && q) {
      const finalT = (transcriptRef.current + ' ' + interim).trim();
      await gradeAnswer(q, finalT, Math.round((Date.now() - startTimeRef.current) / 1000));
    }
    if (activeSessionId) {
      const { data: ans } = await supabase.from('viva_answers').select('score').eq('session_id', activeSessionId);
      const total = (ans || []).reduce((a: number, r: any) => a + (r.score || 0), 0);
      await supabase.from('viva_sessions').update({
        status: 'terminated',
        termination_reason: reason,
        total_score: total,
        completed_at: new Date().toISOString(),
      }).eq('id', activeSessionId);
    }
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    toast.error(`Test ended: ${reason}`);
    if (activeSessionId) navigate(`/result/${activeSessionId}`);
    else navigate('/dashboard');
  };

  // Briefing screen
  if (stage === 'briefing') {
    return (
      <div className="min-h-screen relative">
        <BackgroundCanvas />
        <main className="max-w-[800px] mx-auto px-6 pt-24 pb-16 relative z-10">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="glass-card rounded-3xl p-8 md:p-10 border border-white/[0.08]">
            <h1 className="font-grotesk text-3xl md:text-4xl font-bold text-white mb-2">
              Viva <span className="text-gradient">Briefing</span>
            </h1>
            <p className="text-text-secondary mb-6">Read carefully — these rules are strictly enforced.</p>

            <ul className="space-y-3 mb-7">
              {[
                `${QUESTIONS_PER_TEST} questions • 9 marks each • 45 marks total`,
                `${QUESTION_SECONDS / 60} minutes per question — speak your answer into the mic`,
                'Camera must stay on. The AI watches for: looking away, phones, books and other people in frame',
                `${MAX_WARNINGS} proctor warnings = automatic submission`,
                'Switching tabs / minimizing the window = instant submission',
                'Right-click and copy/paste are disabled during the test',
              ].map((t, i) => (
                <li key={i} className="flex items-start gap-3 text-text-primary text-[0.95rem]">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent-cyan mt-2 shrink-0" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-2 text-accent-amber bg-accent-amber/10 border border-accent-amber/20 rounded-xl px-4 py-3 text-sm mb-7">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Use Chrome or Edge for best speech recognition. Allow camera & microphone when prompted.</span>
            </div>

            <button onClick={beginTest} disabled={questions.length === 0}
              className="w-full py-4 rounded-xl bg-gradient-to-br from-accent-blue to-accent-violet text-white font-bold text-base transition-all hover:-translate-y-[1px] hover:shadow-[0_8px_25px_rgba(59,130,246,0.35)] disabled:opacity-50 disabled:cursor-not-allowed">
              {questions.length === 0 ? 'Loading questions…' : `Start Viva (${questions.length} questions)`}
            </button>
            <button onClick={() => navigate(-1)} className="w-full mt-3 py-3 rounded-xl text-text-secondary hover:text-white text-sm transition-colors">
              Cancel
            </button>
          </motion.div>
        </main>
      </div>
    );
  }

  if (stage === 'submitting') {
    return (
      <div className="min-h-screen flex items-center justify-center text-white">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin mx-auto mb-4 text-accent-blue" />
          <p>Submitting…</p>
        </div>
      </div>
    );
  }

  // Running screen
  const q = questions[currentIdx];
  if (!q) return null;
  const mins = String(Math.floor(timeLeft / 60)).padStart(2, '0');
  const secs = String(timeLeft % 60).padStart(2, '0');
  const lowTime = timeLeft <= 30;

  return (
    <div className="min-h-screen relative bg-[#04060e]">
      <BackgroundCanvas />

      {/* Top bar */}
      <div className="fixed top-0 left-0 right-0 z-50 px-6 py-4 flex items-center justify-between backdrop-blur-2xl bg-[#04060e]/75 border-b border-white/[0.07]">
        <div className="flex items-center gap-3">
          <span className="font-grotesk font-bold text-white text-lg tracking-wider">AEM VIVA</span>
          <span className="px-2.5 py-1 rounded-md bg-accent-blue/15 border border-accent-blue/25 text-accent-blue text-xs font-bold">
            Q{currentIdx + 1} / {questions.length}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {[...Array(MAX_WARNINGS)].map((_, i) => (
            <div key={i} className={`w-2.5 h-2.5 rounded-full transition-all ${i < warnings ? 'bg-accent-rose shadow-[0_0_10px_rgba(244,63,94,0.6)]' : 'bg-white/10'}`} />
          ))}
          <span className="text-text-secondary text-xs font-semibold">{warnings}/{MAX_WARNINGS} warnings</span>
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-grotesk font-bold tabular-nums ${lowTime ? 'bg-accent-rose/15 border border-accent-rose/30 text-accent-rose animate-pulse' : 'bg-white/5 border border-white/10 text-white'}`}>
            <Clock className="w-4 h-4" /> {mins}:{secs}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {warningMsg && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-rose/20 backdrop-blur-md border border-accent-rose/40 text-accent-rose font-semibold text-sm shadow-[0_8px_30px_rgba(244,63,94,0.3)]">
            <AlertTriangle className="w-4 h-4" /> {warningMsg}
          </motion.div>
        )}
      </AnimatePresence>

      <main className="max-w-[1280px] mx-auto px-6 pt-[100px] pb-10 relative z-10 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        {/* Question + transcript */}
        <div className="space-y-6">
          <motion.div key={currentIdx} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="glass-card rounded-3xl p-8 border border-white/[0.08]">
            <p className="text-text-secondary text-xs font-bold uppercase tracking-wider mb-3">Question {currentIdx + 1}</p>
            <h2 className="font-grotesk text-2xl md:text-3xl text-white leading-snug font-bold">{q.question}</h2>
          </motion.div>

          <div className="glass-card rounded-3xl p-6 border border-white/[0.08] min-h-[220px]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className={`w-2.5 h-2.5 rounded-full ${listening ? 'bg-accent-cyan animate-pulse shadow-[0_0_10px_rgba(6,214,160,0.6)]' : 'bg-white/30'}`} />
                <span className="text-text-secondary text-xs font-bold uppercase tracking-wider">{listening ? 'Listening…' : 'Mic off'}</span>
              </div>
              <button onClick={listening ? stopListening : resumeListening}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${listening ? 'bg-accent-rose/15 text-accent-rose border border-accent-rose/30 hover:bg-accent-rose/25' : 'bg-accent-cyan/15 text-accent-cyan border border-accent-cyan/30 hover:bg-accent-cyan/25'}`}>
                {listening ? <><MicOff className="w-3.5 h-3.5" /> Pause</> : <><Mic className="w-3.5 h-3.5" /> Resume</>}
              </button>
            </div>
            {micError && (
              <div className="mb-4 rounded-xl border border-accent-rose/30 bg-accent-rose/10 px-4 py-3 text-sm text-accent-rose">
                {micError}
              </div>
            )}
            {awaitingResumeGesture && !listening && (
              <div className="mb-4 rounded-xl border border-accent-amber/30 bg-accent-amber/10 px-4 py-3 text-sm text-accent-amber">
                Tap <strong>Resume</strong> once after allowing microphone access.
              </div>
            )}
            <p className="text-text-primary leading-relaxed text-base">
              {transcript || <span className="text-text-secondary italic">Your spoken answer will appear here…</span>}
              {interim && <span className="text-text-secondary"> {interim}</span>}
            </p>
          </div>

          <button onClick={() => handleNext(false)} disabled={grading}
            className="w-full py-4 rounded-xl bg-gradient-to-br from-accent-blue to-accent-violet text-white font-bold text-base transition-all hover:-translate-y-[1px] hover:shadow-[0_8px_25px_rgba(59,130,246,0.35)] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
            {grading ? <><Loader2 className="w-4 h-4 animate-spin" /> Grading…</> : currentIdx + 1 === questions.length ? 'Submit Viva' : 'Submit & Next Question'}
          </button>
        </div>

        {/* Camera */}
        <div className="space-y-4">
          <div className="aspect-[4/3] w-full">
            <CameraProctor active={stage === 'running'} onWarning={handleProctorWarning} />
          </div>
          <div className="glass-card rounded-2xl p-4 border border-white/[0.08] text-xs text-text-secondary leading-relaxed">
            <div className="flex items-center gap-2 text-white font-bold mb-2 text-[0.78rem] uppercase tracking-wider">
              <Camera className="w-3.5 h-3.5 text-accent-cyan" /> Stay in frame
            </div>
            Look at the camera. Keep phones and books out of view. Don't switch tabs.
          </div>
        </div>
      </main>
    </div>
  );
};

export default Viva;
