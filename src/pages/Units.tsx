import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import BackgroundCanvas from '@/components/BackgroundCanvas';
import Navbar from '@/components/Navbar';

const Units = () => {
  const navigate = useNavigate();
  const [units, setUnits] = useState<any[]>([]);

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate('/auth'); return; }
      const { data } = await supabase.from('units').select('*').order('id');
      setUnits(data || []);
    };
    init();
  }, [navigate]);

  const colors = ['accent-blue', 'accent-cyan', 'accent-violet', 'accent-amber', 'accent-rose', 'accent-blue'];

  return (
    <div className="min-h-screen relative">
      <BackgroundCanvas />
      <Navbar />
      <main className="max-w-[1200px] mx-auto px-6 lg:px-10 pt-[120px] pb-16 relative z-10">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <h1 className="font-grotesk text-4xl md:text-5xl font-bold mb-2 text-white">
            Choose a <span className="text-gradient">Unit</span>
          </h1>
          <p className="text-text-secondary text-lg">5 random questions from your selected chapter • 3 minutes each • 45 marks total</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {units.map((u, i) => (
            <motion.div key={u.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Link to={`/viva/unit/${u.id}`} className={`group relative block p-6 rounded-2xl glass-card border border-white/[0.08] hover:-translate-y-1 hover:border-${colors[i]}/40 hover:shadow-[0_8px_25px_rgba(59,130,246,0.15)] transition-all no-underline`}>
                <div className="flex items-start justify-between mb-3">
                  <span className={`text-[0.7rem] font-bold uppercase tracking-wider text-${colors[i]} bg-${colors[i]}/10 border border-${colors[i]}/20 px-2.5 py-1 rounded-md`}>
                    Unit {u.id}
                  </span>
                  <ChevronRight className={`w-5 h-5 text-${colors[i]} opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all`} />
                </div>
                <h3 className="font-grotesk text-xl font-bold text-white mb-2 leading-tight">{u.title.replace(/^Unit \d+:\s*/, '')}</h3>
                <p className="text-text-secondary text-sm leading-relaxed">{u.description}</p>
              </Link>
            </motion.div>
          ))}
        </div>
      </main>
    </div>
  );
};

export default Units;
