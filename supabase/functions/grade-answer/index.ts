import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

interface GradeRequest {
  question: string;
  reference_answer: string;
  transcript: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = (await req.json()) as GradeRequest;
    const { question, reference_answer, transcript } = body || {};

    if (!question || !reference_answer) {
      return new Response(JSON.stringify({ error: "Missing question or reference_answer" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // No transcript → skipped / incorrect
    if (!transcript || transcript.trim().length < 3) {
      return new Response(
        JSON.stringify({ verdict: "incorrect", score: 0, feedback: "No spoken answer was captured." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const systemPrompt = `You are a strict but fair viva voce examiner for the subject Applied Electromechanics (AEM) at VIT.
You will receive a question, a reference answer (from the official course material), and the student's spoken answer (transcribed from speech, so spelling/grammar may be imperfect).
Judge how well the student's answer covers the key technical concepts of the reference answer.

Scoring rules — choose exactly ONE verdict:
- "correct": Student covers all/most key concepts correctly. Award 9 marks.
- "partial": Student covers some key concepts but misses important ones, or has minor inaccuracies. Award 6 marks.
- "incorrect": Student's answer is wrong, off-topic, mostly empty, or fails to mention the core concepts. Award 0 marks.

Be lenient about exact wording — focus on technical correctness and concept coverage. Do not require word-for-word matching.`;

    const userPrompt = `QUESTION: ${question}

REFERENCE ANSWER: ${reference_answer}

STUDENT'S SPOKEN ANSWER (transcribed): ${transcript}

Grade the student's answer.`;

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "submit_grade",
              description: "Submit the verdict and feedback for the student's viva answer.",
              parameters: {
                type: "object",
                properties: {
                  verdict: { type: "string", enum: ["correct", "partial", "incorrect"] },
                  feedback: { type: "string", description: "1-2 sentence feedback for the student." },
                },
                required: ["verdict", "feedback"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "submit_grade" } },
      }),
    });

    if (!aiResp.ok) {
      if (aiResp.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited. Try again shortly." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResp.status === 402) {
        return new Response(JSON.stringify({ error: "Lovable AI credits exhausted. Add credits in Settings → Workspace → Usage." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await aiResp.text();
      console.error("AI gateway error", aiResp.status, t);
      return new Response(JSON.stringify({ error: "AI grading failed" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await aiResp.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    let verdict = "incorrect";
    let feedback = "Could not parse grading response.";
    if (toolCall?.function?.arguments) {
      try {
        const args = JSON.parse(toolCall.function.arguments);
        verdict = args.verdict || "incorrect";
        feedback = args.feedback || feedback;
      } catch (e) {
        console.error("Parse tool args failed", e);
      }
    }
    const score = verdict === "correct" ? 9 : verdict === "partial" ? 6 : 0;

    return new Response(JSON.stringify({ verdict, score, feedback }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("grade-answer error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
