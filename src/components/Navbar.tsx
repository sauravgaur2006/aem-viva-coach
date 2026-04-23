import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User } from '@supabase/supabase-js';

const Navbar = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });
    supabase.auth.getSession().then(({ data: { session } }) => setUser(session?.user ?? null));
    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/auth');
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-[100] px-6 md:px-12 py-4 flex items-center justify-between backdrop-blur-[24px] saturate-[1.8] bg-[#04060e]/65 border-b border-[rgba(255,255,255,0.07)]">
      <Link to="/" className="flex items-center gap-3 no-underline group">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-blue to-accent-violet flex items-center justify-center font-grotesk font-bold text-white shadow-[0_0_15px_rgba(59,130,246,0.35)] group-hover:scale-105 transition-transform">
          AE
        </div>
        <span className="font-grotesk font-bold text-[1.25rem] tracking-[3px] bg-gradient-to-r from-foreground to-foreground/65 bg-clip-text text-transparent">
          AEM VIVA
        </span>
      </Link>
      <ul className="hidden md:flex items-center gap-3 lg:gap-4 list-none">
        {user ? (
          <>
            {[
              { path: '/dashboard', label: 'Dashboard' },
              { path: '/units', label: 'Take Viva' },
              { path: '/history', label: 'History' },
            ].map((link) => (
              <li key={link.path}>
                <Link to={link.path} className="relative px-5 py-2 rounded-xl bg-white/5 border border-white/10 no-underline text-text-primary text-[0.85rem] font-medium tracking-[0.5px] transition-all duration-300 hover:text-white hover:bg-white/10 hover:border-accent-cyan/40 hover:shadow-[0_0_20px_rgba(34,211,238,0.2)] hover:-translate-y-0.5 block">
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <button onClick={handleLogout} className="px-5 py-2 rounded-xl bg-accent-rose/10 border border-accent-rose/20 text-accent-rose text-[0.85rem] font-semibold tracking-[0.5px] transition-all duration-300 hover:bg-accent-rose/20 hover:border-accent-rose/50 hover:shadow-[0_0_20px_rgba(244,63,94,0.3)] hover:-translate-y-0.5 cursor-pointer">
                Logout
              </button>
            </li>
          </>
        ) : (
          <li>
            <Link to="/auth" className="block px-6 py-2.5 rounded-xl bg-gradient-to-br from-accent-blue to-accent-violet text-white font-bold text-[0.85rem] cursor-pointer transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_10px_30px_rgba(59,130,246,0.5)] no-underline tracking-[0.5px] border border-white/20">
              Sign In
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
};

export default Navbar;
