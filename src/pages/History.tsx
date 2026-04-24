import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, Clock, AlertTriangle, ChevronRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import BackgroundCanvas from '@/components/BackgroundCanvas';
import Navbar from '@/components/Navbar';

const UNIT_TITLES: Record<number, string> = {
  1: 'Unit 1',
  2: 'Unit 2',
  3: 'Unit 3',
  4: 'Unit 4',
  5: 'Unit 5',
  6: 'Unit 6',
};

const History = () => {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [unitMap, setUnitMap] = useState<Record<number, string>>({});

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate('/auth'); return; }
      const [{ data }, { data: units }] = await Promise.all([
        supabase.from('viva_sessions')
        .select('*')
        .eq('user_id', session.user.id)
        .order('started_at', { ascending: false }),
        supabase.from('units').select('id, title').order('id'),
      ]);
      setUnitMap(Object.fromEntries((units || []).map((unit) => [unit.id, unit.title])));
      setSessions(data || []);
      setLoading(false);
    };
    init();
  }, [navigate]);

  return (
    <div className="min-h-screen relative">
      <BackgroundCanvas />
      <Navbar />
      <main className="max-w-[1100px] mx-auto px-6 lg:px-10 pt-[120px] pb-16 relative z-10">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <h1 className="font-grotesk text-4xl md:text-5xl font-bold mb-2 text-white">
            Your <span className="text-gradient">Records</span>
          </h1>
          <p className="text-text-secondary text-lg">Every viva attempt — saved permanently.</p>
        </motion.div>

        {loading ? (
          <p className="text-text-secondary">Loading…</p>
        ) : sessions.length === 0 ? (
          <div className="glass-card rounded-2xl p-10 text-center border border-white/10">
            <p className="text-text-secondary mb-5">No attempts yet. Take your first viva!</p>
            <Link to="/units" className="inline-block px-6 py-3 rounded-xl bg-gradient-to-br from-accent-blue to-accent-violet text-white font-semibold no-underline hover:-translate-y-0.5 transition-transform">
              Start a Viva
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((s, i) => {
              const pct = s.max_score ? Math.round((s.total_score / s.max_score) * 100) : 0;
              const color = pct >= 70 ? 'accent-cyan' : pct >= 40 ? 'accent-amber' : 'accent-rose';
              return (
                <motion.div key={s.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                  <Link to={`/result/${s.id}`} className="group flex items-center justify-between gap-4 p-5 rounded-2xl glass-card border border-white/[0.08] hover:border-white/15 hover:-translate-y-0.5 transition-all no-underline">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className={`w-12 h-12 rounded-xl bg-${color}/10 border border-${color}/20 flex items-center justify-center text-${color} shrink-0`}>
                        {s.status === 'terminated' ? <AlertTriangle className="w-5 h-5" /> : <Trophy className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-grotesk font-bold text-white text-base truncate">
                          {s.mode === 'full' ? 'Full Syllabus' : unitMap[s.unit_id] || UNIT_TITLES[s.unit_id] || `Unit ${s.unit_id}`}
                        </h3>
                        <p className="text-text-secondary text-xs flex items-center gap-2 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {new Date(s.started_at).toLocaleString()}
                          {s.status === 'terminated' && <span className="text-accent-rose font-semibold">• {s.termination_reason}</span>}
                          {s.status === 'in_progress' && <span className="text-accent-amber font-semibold">• In progress</span>}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`font-grotesk text-2xl font-black text-${color}`}>{s.total_score}<span className="text-text-secondary text-base font-medium">/{s.max_score}</span></div>
                      <div className="text-text-secondary text-xs">{pct}%</div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-text-secondary group-hover:text-white group-hover:translate-x-1 transition-all shrink-0" />
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default History;
