
-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  reg_no TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own_profile_select" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "own_profile_update" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "own_profile_insert" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Auto profile + restrict to @vit.edu
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email NOT ILIKE '%@vit.edu' THEN
    RAISE EXCEPTION 'Only @vit.edu email addresses are allowed';
  END IF;
  INSERT INTO public.profiles (id, email, full_name, reg_no)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'reg_no');
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Units
CREATE TABLE public.units (
  id INT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT
);
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
CREATE POLICY "units_read_all" ON public.units FOR SELECT TO authenticated USING (true);

-- Questions (seeded; reference_answer used for AI grading)
CREATE TABLE public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id INT NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  reference_answer TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'medium',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_questions_unit ON public.questions(unit_id);
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "questions_read_auth" ON public.questions FOR SELECT TO authenticated USING (true);

-- Viva sessions
CREATE TABLE public.viva_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL, -- 'unit' | 'full'
  unit_id INT,
  total_score INT NOT NULL DEFAULT 0,
  max_score INT NOT NULL DEFAULT 45,
  status TEXT NOT NULL DEFAULT 'in_progress', -- in_progress|completed|terminated
  termination_reason TEXT,
  warnings INT NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);
CREATE INDEX idx_sessions_user ON public.viva_sessions(user_id);
ALTER TABLE public.viva_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessions_select_own" ON public.viva_sessions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "sessions_insert_own" ON public.viva_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "sessions_update_own" ON public.viva_sessions FOR UPDATE USING (auth.uid() = user_id);

-- Viva answers
CREATE TABLE public.viva_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.viva_sessions(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id),
  question_text TEXT NOT NULL,
  reference_answer TEXT NOT NULL,
  transcript TEXT,
  score INT NOT NULL DEFAULT 0,
  verdict TEXT, -- correct|partial|incorrect|skipped
  feedback TEXT,
  time_taken_sec INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_answers_session ON public.viva_answers(session_id);
ALTER TABLE public.viva_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "answers_select_own" ON public.viva_answers FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.viva_sessions s WHERE s.id = session_id AND s.user_id = auth.uid())
);
CREATE POLICY "answers_insert_own" ON public.viva_answers FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.viva_sessions s WHERE s.id = session_id AND s.user_id = auth.uid())
);

-- Seed units
INSERT INTO public.units (id, title, description) VALUES
  (1, 'Unit 1: Magnetic Circuits', 'MMF, flux, reluctance, B-H curve, hysteresis & eddy current losses'),
  (2, 'Unit 2: Electromagnetic Induction & Transformers', 'Faraday''s law, self/mutual inductance, single-phase transformers'),
  (3, 'Unit 3: DC Machines', 'DC generators & motors: construction, EMF equation, torque, characteristics'),
  (4, 'Unit 4: AC Machines - Induction Motors', '3-phase induction motors, slip, torque-slip, starting methods'),
  (5, 'Unit 5: Synchronous Machines', 'Alternators, synchronous motors, EMF equation, voltage regulation'),
  (6, 'Unit 6: Special Machines & Drives', 'Stepper, BLDC, servo motors, basics of electric drives');
