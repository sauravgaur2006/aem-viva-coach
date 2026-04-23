import { Link } from 'react-router-dom';
import BackgroundCanvas from '@/components/BackgroundCanvas';
import Navbar from '@/components/Navbar';
import { Mic, ShieldCheck, Brain, Camera, Timer, Award } from 'lucide-react';

const features = [
  { icon: Mic, title: 'Voice Viva', desc: 'Speak your answer just like a real viva', color: 'accent-cyan' },
  { icon: Camera, title: 'Smart Proctoring', desc: 'AI camera detects gaze, phone & books', color: 'accent-blue' },
  { icon: Brain, title: 'AI Evaluation', desc: 'Answers graded against PPT content', color: 'accent-violet' },
  { icon: Timer, title: '3-Minute Window', desc: 'Time pressure that mirrors real vivas', color: 'accent-amber' },
  { icon: ShieldCheck, title: 'Anti-Cheat', desc: 'Tab switch = instant submission', color: 'accent-rose' },
  { icon: Award, title: 'Instant Score', desc: '9 / 6 / 0 marks per question, on the spot', color: 'accent-cyan' },
];

const stats = [
  { val: '6', label: 'AEM Units' },
  { val: '5', label: 'Questions / Viva' },
  { val: '45', label: 'Marks Total' },
  { val: '3:00', label: 'Per Question' },
];

const Index = () => (
  <main className="relative min-h-screen">
    <BackgroundCanvas />
    <Navbar />
    <section className="relative z-10 min-h-screen flex flex-col px-6 md:px-12 pt-[140px] lg:pt-[160px] pb-16">
      <div className="max-w-[1100px] w-full mx-auto text-center">
        <div className="inline-flex items-center gap-2 py-[0.35rem] pr-4 pl-2 rounded-full glass-card mb-7 animate-[fadeSlideUp_0.8s_ease_forwards] opacity-0">
          <span className="w-2 h-2 rounded-full bg-accent-cyan shadow-[0_0_10px_rgba(6,214,160,0.35)] animate-[pulseDot_2s_ease-in-out_infinite]" />
          <span className="text-[0.75rem] font-semibold text-text-secondary tracking-[1.2px] uppercase">VIT • Applied Electromechanics</span>
        </div>

        <h1 className="font-grotesk text-[clamp(2.4rem,5vw,4.5rem)] font-bold leading-[1.08] mb-6 animate-[fadeSlideUp_0.8s_ease_0.12s_forwards] opacity-0">
          <span className="block">Practice Viva.</span>
          <span className="block text-gradient">Master the Concepts.</span>
          <span className="block text-gradient">Ace the Exam.</span>
        </h1>

        <p className="text-[1.1rem] leading-[1.8] text-text-secondary max-w-[680px] mb-10 mx-auto animate-[fadeSlideUp_0.8s_ease_0.25s_forwards] opacity-0">
          AEM Viva is an AI-powered viva voce simulator built for VIT students.
          Speak your answers, get proctored in real time, and receive instant grading
          based on the official course material.
        </p>

        <div className="flex items-center flex-col sm:flex-row gap-4 justify-center animate-[fadeSlideUp_0.8s_ease_0.35s_forwards] opacity-0 mb-16">
          <Link to="/auth" className="inline-flex items-center justify-center gap-2 py-[0.95rem] px-10 rounded-[14px] bg-gradient-to-br from-accent-blue to-accent-violet text-white font-semibold text-[1rem] no-underline transition-all duration-200 hover:-translate-y-[2px] hover:shadow-[0_12px_40px_rgba(59,130,246,0.35)] group">
            Start Practising <span className="inline-block transition-transform duration-300 group-hover:translate-x-[4px]">→</span>
          </Link>
          <a href="#features" className="inline-flex items-center justify-center gap-2 py-[0.95rem] px-8 rounded-[14px] glass-card text-text-primary font-medium text-[1rem] hover:bg-[rgba(255,255,255,0.07)] transition-colors no-underline">
            How it works
          </a>
        </div>
      </div>

      {/* Features */}
      <div id="features" className="max-w-[1200px] w-full mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 animate-[fadeSlideUp_0.8s_ease_0.45s_forwards] opacity-0 mb-16">
        {features.map((f, i) => {
          const Icon = f.icon;
          return (
            <div key={i} className="flex flex-col items-start text-left p-6 rounded-2xl glass-card transition-all duration-300 cursor-default border border-white/[0.08] hover:-translate-y-1 hover:border-white/15 hover:bg-white/[0.05] hover:shadow-[0_8px_25px_rgba(59,130,246,0.15)]">
              <div className={`w-12 h-12 rounded-xl bg-${f.color}/10 border border-${f.color}/20 flex items-center justify-center text-${f.color} mb-4 shadow-[0_0_20px_rgba(59,130,246,0.15)]`}>
                <Icon className="w-6 h-6" />
              </div>
              <span className="text-[1rem] font-bold text-text-primary mb-1.5">{f.title}</span>
              <span className="text-[0.85rem] text-text-secondary leading-[1.5]">{f.desc}</span>
            </div>
          );
        })}
      </div>

      <div className="max-w-[1000px] w-full mx-auto grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 animate-[fadeSlideUp_0.8s_ease_0.55s_forwards] opacity-0">
        {stats.map((s, i) => (
          <div key={i} className="glass-card flex flex-col items-center justify-center text-center p-5 rounded-[18px] border border-white/[0.06] bg-gradient-to-br from-white/[0.02] to-transparent relative overflow-hidden group hover:border-white/15 transition-all hover:-translate-y-[2px]">
            <div className="absolute -top-4 -right-4 w-20 h-20 bg-accent-blue/10 blur-[20px] rounded-full group-hover:bg-accent-blue/20 transition-colors" />
            <div className="font-grotesk text-[2rem] font-bold bg-gradient-to-br from-foreground to-foreground/60 bg-clip-text text-transparent leading-none relative z-10">{s.val}</div>
            <div className="text-[0.7rem] text-text-secondary font-semibold tracking-[0.5px] uppercase relative z-10 mt-1">{s.label}</div>
          </div>
        ))}
      </div>
    </section>
  </main>
);

export default Index;
