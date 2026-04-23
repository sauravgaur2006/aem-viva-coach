import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import BackgroundCanvas from '@/components/BackgroundCanvas';

const Auth = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [regNo, setRegNo] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate('/dashboard');
    });
  }, [navigate]);

  const validateEmail = (e: string) => /^[\w.+-]+@vit\.edu$/i.test(e.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateEmail(email)) {
      toast.error('Only @vit.edu email addresses are allowed');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`,
            data: { full_name: fullName, reg_no: regNo },
          },
        });
        if (error) throw error;
        toast.success('Account created! Logging you in…');
        navigate('/dashboard');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        toast.success('Welcome back!');
        navigate('/dashboard');
      }
    } catch (err: any) {
      toast.error(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 relative" style={{ background: 'var(--bg-primary)' }}>
      <BackgroundCanvas />
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="glass-card rounded-3xl p-8 md:p-10 border border-white/[0.08] w-full max-w-[460px] relative z-10"
      >
        <Link to="/" className="flex items-center gap-2 mb-7 no-underline justify-center">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-blue to-accent-violet flex items-center justify-center font-grotesk font-bold text-white">AE</div>
          <span className="font-grotesk font-bold text-[1.15rem] text-foreground tracking-[3px]">AEM VIVA</span>
        </Link>

        <h1 className="font-grotesk text-2xl font-bold text-foreground mb-2 text-center">
          {mode === 'login' ? 'Welcome Back' : 'Create Account'}
        </h1>
        <p className="text-text-secondary text-[0.88rem] text-center mb-7">
          {mode === 'login' ? 'Sign in with your VIT email' : 'Sign up using your @vit.edu email'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <label className="text-text-secondary text-[0.78rem] font-medium block mb-1.5">Full Name</label>
                <input value={fullName} onChange={e => setFullName(e.target.value)} required
                  className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-foreground text-[0.92rem] outline-none focus:border-accent-blue/50 transition-colors" />
              </div>
              <div>
                <label className="text-text-secondary text-[0.78rem] font-medium block mb-1.5">Registration No.</label>
                <input value={regNo} onChange={e => setRegNo(e.target.value)} required placeholder="22BCE1234"
                  className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-foreground text-[0.92rem] outline-none focus:border-accent-blue/50 transition-colors placeholder:text-text-secondary/50" />
              </div>
            </>
          )}
          <div>
            <label className="text-text-secondary text-[0.78rem] font-medium block mb-1.5">VIT Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="yourname@vit.edu"
              className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-foreground text-[0.92rem] outline-none focus:border-accent-blue/50 transition-colors placeholder:text-text-secondary/50" />
          </div>
          <div>
            <label className="text-text-secondary text-[0.78rem] font-medium block mb-1.5">Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} placeholder="••••••••"
              className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-foreground text-[0.92rem] outline-none focus:border-accent-blue/50 transition-colors placeholder:text-text-secondary/50" />
          </div>
          <button type="submit" disabled={loading}
            className="w-full py-3.5 rounded-xl bg-gradient-to-br from-accent-blue to-accent-violet text-white font-semibold text-[0.95rem] transition-all hover:-translate-y-[1px] hover:shadow-[0_8px_25px_rgba(59,130,246,0.35)] disabled:opacity-60 disabled:cursor-not-allowed">
            {loading ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <p className="text-text-secondary text-[0.85rem] text-center mt-6">
          {mode === 'login' ? "Don't have an account? " : 'Already have one? '}
          <button onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} className="text-accent-blue font-semibold hover:underline">
            {mode === 'login' ? 'Sign Up' : 'Sign In'}
          </button>
        </p>
        <p className="text-text-secondary/60 text-[0.72rem] text-center mt-3">Restricted to @vit.edu addresses only</p>
      </motion.div>
    </div>
  );
};

export default Auth;
