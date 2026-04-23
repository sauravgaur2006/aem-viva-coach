import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mic, BookOpen, Trophy, Clock, Target, ChevronRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import BackgroundCanvas from '@/components/BackgroundCanvas';
import Navbar from '@/components/Navbar';

const Dashboard = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [stats, setStats] = useState({ taken: 0, avg: 0, best: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate('/auth'); return; }
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
      setProfile(prof);
      const { data: sessions } = await supabase.from('viva_sessions')
        .select('total_score,max_score,status')
        .eq('user_id', session.user.id)
        .eq('status', 'completed');
      if (sessions && sessions.length) {
        const taken = sessions.length;
        const avg = Math.round(sessions.reduce((a, s) => a + (s.total_score / s.max_score) * 100, 0) / taken);
        const best = Math.max(...sessions.map(s => Math.round((s.total_score / s.max_score) * 100)));
        setStats({ taken, avg, best });
      }
      setLoading(false);
    };
    init();
  }, [navigate]);

  return (
    <div className="min-h-screen relative overflow-hidden">
      <BackgroundCanvas />
      <Navbar />

      <main className="max-w-[1280px] mx-auto px-6 lg:px-10 pt-[120px] pb-16 relative z-10">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
          <h1 className="font-grotesk text-4xl md:text-5xl font-bold mb-2 text-white">
            Hello, <span className="text-gradient">{profile?.full_name?.split(' ')[0] || 'Scholar'}</span>
          </h1>
          <p className="text-text-secondary text-lg">Ready to test your AEM knowledge?</p>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
          {[
            { label: 'Vivas Taken', value: stats.taken, icon: Clock, color: 'accent-blue' },
            { label: 'Average Score', value: `${stats.avg}%`, icon: Target, color: 'accent-cyan' },
            { label: 'Best Score', value: `${stats.best}%`, icon: Trophy, color: 'accent-amber' },
          ].map((s, i) => {
            const Icon = s.icon;
            return (
              <motion.div key={i} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
                className="relative group rounded-3xl p-6 overflow-hidden">
                <div className="absolute inset-0 bg-[#0a0d1c]/80 backdrop-blur-2xl border border-white/[0.06] rounded-3xl group-hover:border-white/15 transition-all" />
                <div className="relative z-10 flex items-center justify-between">
                  <div>
                    <p className="text-text-secondary text-xs font-bold uppercase tracking-wider mb-2">{s.label}</p>
                    <h3 className="font-grotesk text-4xl font-black text-white">{loading ? '—' : s.value}</h3>
                  </div>
                  <div className={`w-12 h-12 rounded-xl bg-${s.color}/10 border border-${s.color}/20 flex items-center justify-center text-${s.color}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Action cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Link to="/units" className="group relative rounded-3xl p-8 overflow-hidden no-underline block">
            <div className="absolute inset-0 bg-gradient-to-br from-accent-blue/20 via-accent-violet/10 to-transparent border border-white/10 rounded-3xl group-hover:border-accent-blue/40 transition-all" />
            <div className="relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-accent-blue/20 border border-accent-blue/30 flex items-center justify-center mb-5">
                <BookOpen className="w-7 h-7 text-accent-blue" />
              </div>
              <h3 className="font-grotesk text-2xl font-bold text-white mb-2">Chapter-wise Viva</h3>
              <p className="text-text-secondary mb-5">Pick any of the 6 AEM units and get 5 random questions on it.</p>
              <span className="inline-flex items-center gap-1 text-accent-blue font-semibold text-sm group-hover:gap-2 transition-all">
                Choose unit <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </Link>

          <button onClick={() => navigate('/viva/full')} className="group relative rounded-3xl p-8 overflow-hidden text-left">
            <div className="absolute inset-0 bg-gradient-to-br from-accent-cyan/20 via-accent-blue/10 to-transparent border border-white/10 rounded-3xl group-hover:border-accent-cyan/40 transition-all" />
            <div className="relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-accent-cyan/20 border border-accent-cyan/30 flex items-center justify-center mb-5">
                <Mic className="w-7 h-7 text-accent-cyan" />
              </div>
              <h3 className="font-grotesk text-2xl font-bold text-white mb-2">Full Syllabus Viva</h3>
              <p className="text-text-secondary mb-5">5 questions sampled across all 6 units. The real exam experience.</p>
              <span className="inline-flex items-center gap-1 text-accent-cyan font-semibold text-sm group-hover:gap-2 transition-all">
                Start now <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </button>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
