import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, MinusCircle, ArrowLeft, AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import BackgroundCanvas from '@/components/BackgroundCanvas';
import Navbar from '@/components/Navbar';

const Result = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState<any>(null);
  const [answers, setAnswers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [unitTitle, setUnitTitle] = useState<string | null>(null);

  useEffect(() => {
    const init = async () => {
      const { data: { session: auth } } = await supabase.auth.getSession();
      if (!auth) { navigate('/auth'); return; }
      const [{ data: s, error: sessionError }, { data: a, error: answersError }] = await Promise.all([
        supabase.from('viva_sessions').select('*').eq('id', id).maybeSingle(),
        supabase.from('viva_answers').select('*').eq('session_id', id).order('created_at'),
      ]);

      if (sessionError) console.error('Failed to load result session', sessionError);
      if (answersError) console.error('Failed to load result answers', answersError);

      if (s?.unit_id) {
        const { data: unit } = await supabase.from('units').select('title').eq('id', s.unit_id).maybeSingle();
        setUnitTitle(unit?.title ?? null);
      } else {
        setUnitTitle(null);
      }

      setSession(s);
      setAnswers(a || []);
      setLoading(false);
    };
    init();
  }, [id, navigate]);

  if (loading) return <div className="min-h-screen bg-background text-text-secondary p-10">Loading…</div>;
  if (!session) return <div className="min-h-screen bg-background text-text-secondary p-10">Not found</div>;

  const pct = session.max_score ? Math.round((session.total_score / session.max_score) * 100) : 0;
  const grade = pct >= 80 ? 'Excellent' : pct >= 60 ? 'Good' : pct >= 40 ? 'Fair' : 'Needs work';
  const color = pct >= 70 ? 'accent-cyan' : pct >= 40 ? 'accent-amber' : 'accent-rose';

  return (
    <div className="min-h-screen relative">
      <BackgroundCanvas />
      <Navbar />
      <main className="max-w-[900px] mx-auto px-6 lg:px-10 pt-[120px] pb-16 relative z-10">
        <Link to="/history" className="inline-flex items-center gap-2 text-text-secondary hover:text-white transition-colors mb-6 no-underline text-sm">
          <ArrowLeft className="w-4 h-4" /> Back to history
        </Link>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-3xl p-8 md:p-10 border border-white/[0.08] mb-8 relative overflow-hidden">
          <div className={`absolute -top-20 -right-20 w-60 h-60 rounded-full bg-${color}/10 blur-3xl`} />
          <div className="relative z-10">
            {session.status === 'terminated' && (
              <div className="flex items-center gap-2 text-accent-rose mb-4 px-3 py-2 bg-accent-rose/10 border border-accent-rose/20 rounded-xl text-sm">
                <AlertTriangle className="w-4 h-4" /> Test was auto-submitted: {session.termination_reason}
              </div>
            )}
            <p className="text-text-secondary text-sm uppercase tracking-wider font-bold mb-2">
              {session.mode === 'full' ? 'Full Syllabus Viva' : unitTitle || `Unit ${session.unit_id}`}
            </p>
            <div className="flex items-end gap-4 mb-2">
              <h1 className={`font-grotesk text-7xl md:text-8xl font-black text-${color} leading-none`}>{session.total_score}</h1>
              <span className="text-text-secondary text-3xl font-medium pb-2">/ {session.max_score}</span>
            </div>
            <p className={`text-${color} text-xl font-bold mb-1`}>{pct}% • {grade}</p>
            <p className="text-text-secondary text-sm">Taken on {new Date(session.started_at).toLocaleString()}</p>
          </div>
        </motion.div>

        <h2 className="font-grotesk text-2xl font-bold text-white mb-4">Question Breakdown</h2>
        <div className="space-y-4">
          {answers.map((a, i) => {
            const Icon = a.verdict === 'correct' ? CheckCircle2 : a.verdict === 'partial' ? MinusCircle : XCircle;
            const c = a.verdict === 'correct' ? 'accent-cyan' : a.verdict === 'partial' ? 'accent-amber' : 'accent-rose';
            return (
              <motion.div key={a.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="glass-card rounded-2xl p-6 border border-white/[0.08]">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <Icon className={`w-5 h-5 text-${c} mt-0.5 shrink-0`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-text-secondary text-xs font-bold uppercase tracking-wider mb-1">Q{i + 1}</p>
                      <p className="text-white font-medium leading-relaxed">{a.question_text}</p>
                    </div>
                  </div>
                  <div className={`text-${c} font-grotesk font-black text-2xl shrink-0`}>+{a.score}</div>
                </div>
                <div className="ml-8 mt-4 space-y-3">
                  <div>
                    <p className="text-text-secondary text-xs font-semibold uppercase tracking-wider mb-1">Your Answer</p>
                    <p className="text-text-primary text-sm leading-relaxed bg-white/[0.03] rounded-lg p-3 border border-white/5">{a.transcript || <em className="text-text-secondary">No answer recorded</em>}</p>
                  </div>
                  {a.feedback && (
                    <div>
                      <p className="text-text-secondary text-xs font-semibold uppercase tracking-wider mb-1">Examiner Feedback</p>
                      <p className={`text-${c} text-sm leading-relaxed`}>{a.feedback}</p>
                    </div>
                  )}
                  <details className="group">
                    <summary className="text-accent-blue text-xs font-semibold cursor-pointer hover:underline">Show reference answer</summary>
                    <p className="text-text-secondary text-sm leading-relaxed mt-2 bg-white/[0.02] rounded-lg p-3 border border-white/5">{a.reference_answer}</p>
                  </details>
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className="flex gap-3 mt-8">
          <Link to="/units" className="px-6 py-3 rounded-xl bg-gradient-to-br from-accent-blue to-accent-violet text-white font-semibold no-underline hover:-translate-y-0.5 transition-transform">
            Take another viva
          </Link>
          <Link to="/dashboard" className="px-6 py-3 rounded-xl glass-card border border-white/10 text-white font-semibold no-underline hover:bg-white/5 transition-colors">
            Dashboard
          </Link>
        </div>
      </main>
    </div>
  );
};

export default Result;
