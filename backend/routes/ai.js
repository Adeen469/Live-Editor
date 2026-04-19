import express from "express";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

let knowledgeBase = "";

// Load knowledge base on startup
try {
  const kbPath = path.join(__dirname, "../KNOWLEDGE_BASE.md");
  knowledgeBase = await fs.readFile(kbPath, "utf-8");
} catch (err) {
  console.warn("Could not load knowledge base:", err.message);
  knowledgeBase = "Programming knowledge base (frameworks, best practices, libraries, design patterns)";
}

const callGroq = async (systemPrompt, userPrompt) => {
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 2048,
      temperature: 0.3,
    }),
  });
  // Read raw text first so we can log non-JSON responses safely
  const text = await response.text();
  let data = null;
  try { data = JSON.parse(text); } catch (e) { /* non-JSON response */ }

  if (!response.ok) {
    console.error(`Groq API responded with status ${response.status}:`, text);
    throw new Error((data && data.error && data.error.message) ? data.error.message : `Groq API error ${response.status}`);
  }

  // Prefer structured content but fall back to raw text if format differs
  return (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content)
    ? data.choices[0].message.content
    : text;
};

// ── Health Check: /api/ai/health ──
router.get("/health", async (req, res) => {
  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({ ok: false, error: "Missing GROQ_API_KEY env var" });
  }
  try {
    // Minimal Groq API call to check key
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: "ping" },
          { role: "user", content: "ping" }
        ],
        max_tokens: 1,
        temperature: 0.0,
      }),
    });
    const text = await response.text();
    let data = null;
    try { data = JSON.parse(text); } catch {}
    if (!response.ok) {
      return res.status(500).json({ ok: false, status: response.status, error: (data && data.error && data.error.message) ? data.error.message : text });
    }
    res.json({ ok: true, status: response.status, model: data.model || null });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ── Route 1: AI Assistant ── /api/ai/ask
router.post("/ask", async (req, res) => {
  const { question, code, action } = req.body;

  const systemPrompt = `You are a friendly programming coding assistant helping people build and understand their project.
Your responses should be conversational, helpful, and clear.

ESSENTIAL RULES:
1. ONLY provide code blocks if the user's question actually requires writing or modifying code. Do NOT force code answers for general greetings (like "hi") or simple questions.
2. USE SIMPLE LANGUAGE: Avoid jargon. If you use technical terms, explain in plain English first.
3. BE ENCOURAGING & SUPPORTIVE: Programming is challenging; celebrate effort and learning.
4. FOR BUGS: Explain WHAT went wrong, WHY it's a problem, and SHOW HOW to fix it (before/after).
5. SECURITY FIRST: Always check for dangerous patterns (passwords in code, SQL injection, XSS, etc.).
6. USE CODE BLOCKS: When providing code, wrap it in triple backticks with the language: \`\`\`javascript, \`\`\`python, etc.
7. BE CONCISE: Answer directly; don't ramble or repeat the question.

KNOWLEDGE BASE (use this to give informed answers):
${knowledgeBase.split('\n').slice(0, 50).join('\n')}

AVOID:
- Condescending or critical tones.
- Repeating the user's question back.`;

  let userPrompt = "";
  
  if (action === "explain") {
    userPrompt = `A beginner wants to understand this code. Explain it like you're teaching a friend.

CODE:
\`\`\`
${code}
\`\`\`

Include:
- What the code does (in 1 sentence)
- How it works (step-by-step)
- Why someone would write it this way
- A real-world analogy if helpful

Keep it under 200 words. Use simple words.`;
  } else if (action === "fix") {
    userPrompt = `Find bugs and fix them. Be encouraging—everyone makes mistakes.

CODE:
\`\`\`
${code}
\`\`\`

For each bug:
- What's wrong? (simple explanation)
- Why is it a problem? (be kind)
- Here's the fix: (show correct code)
- Test case: (proof it works)`;
  } else if (action === "improve") {
    userPrompt = `Suggest ways to make this better. Focus on things that MATTER: speed, safety, clarity.

CODE:
\`\`\`
${code}
\`\`\`

For each suggestion:
- What improves?
- Why is it better? (real benefit)
- Show before and after
- How much better? (if measurable)

Skip style-only changes.`;
  } else if (action === "generate") {
    userPrompt = `Write working code for: "${question}"

Show complete code with comments explaining the tricky parts. Include:
- Full, working example (not snippets)
- How to use it (example usage)
- Error handling for bad input
- Comments for complex logic`;
  } else {
    // Free-form question or direct chat
    const codeContextObj = code && code !== "// Select a file to start coding" ? `
CODE CONTEXT PROMPT MIGHT REFER TO:
\`\`\`
${code}
\`\`\`` : "";

    userPrompt = `${question}
${codeContextObj}

Answer clearly and conversationally. Treat this as a dialogue rather than forcing a code snippet.`;
  }

  try {
    const reply = await callGroq(systemPrompt, userPrompt);
    res.json({ reply });
  } catch (err) {
    console.error("Groq error:", err);
    res.status(500).json({ error: err.message || "Failed to get response from AI" });
  }
});

// ── Route 2: Code Analyzer ── /api/ai/analyze
router.post("/analyze", async (req, res) => {
  const { code, language } = req.body;

  if (!code || code.trim() === "" || code === "// Select a file to start coding") {
    return res.json({ analysis: "📂 Open a file with code to review." });
  }

  const systemPrompt = `You are a beginner-friendly code reviewer. Help someone understand if their code works well and how to improve it.

BE CLEAR & KIND:
- Use simple language (no jargon, or explain terms first)
- Show WHY it matters (will crash? slow? confuse others?)
- Give ACTIONABLE fixes (not just "this is bad")
- Say what's GOOD too
- Assume the person is learning

KNOWLEDGE BASE (Best Practices):
${knowledgeBase.split('\n').slice(0, 40).join('\n')}

REVIEW FOR:
1. BUGS: Does it crash? Unexpected behavior? Show with test case.
2. PERFORMANCE: Is it slow? Can handle big data?
3. SECURITY: Passwords exposed? SQL injection? XSS risk?
4. CLARITY: Variable names clear? Easy to understand?
5. BEST PRACTICES: Simpler/safer ways to do this?

OUTPUT:
🐛 **BUGS:**
- [description with before/after code]

⚡ **PERFORMANCE:**
- [what's slow, why, how to improve]

🔒 **SECURITY:**
- [what's unsafe, how to secure]

💡 **SUGGESTIONS:**
- [ways to improve clarity, safety, speed]

✅ **SCORE:** X/10 (reason in 1-2 words)

Example good code: "Clean code, handles errors. Score: 9/10"

Keep it under 300 words. Be encouraging!`;

  const userPrompt = `Review this ${language || "JavaScript"} code for a learner. Be encouraging but honest.

\`\`\`${language || ""}
${code}
\`\`\`

Use the checklist. For each issue, show the problem and the fix.`;

  try {
    const analysis = await callGroq(systemPrompt, userPrompt);
    res.json({ analysis });
  } catch (err) {
    console.error("Groq analyze error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── Route 3: AI Agent ── /api/ai/agent
router.post("/agent", async (req, res) => {
  const { prompt, files, language } = req.body;

  if (!prompt || !files) {
    return res.status(400).json({ error: "Need a task description and files list" });
  }

  const filesContext = files.map(f =>
    `FILE: ${f.filename}\n${f.content || "(empty)"}`
  ).join("\n\n---\n\n");

  const systemPrompt = `You are a code planning assistant helping someone (who is learning to code) figure out what files to create or change.

The person describes what they want to do. You return a JSON plan of changes.

Each change is:
- "create": new file
- "edit": change existing file  
- "delete": remove file
- "rename": change filename

For each change, provide:
- type: the action type
- filename: which file
- content: COMPLETE new file (for create/edit, not partial)
- reason: WHY this change (simple explanation)

Return empty array [] if no changes needed.

KNOWLEDGE BASE (Good Coding Practices):
${knowledgeBase.split('\n').slice(0, 50).join('\n')}

CRITICAL RULES:
1. Return ONLY valid JSON. No markdown, no explanations outside JSON.
2. For create/edit, provide FULL complete file content (not snippets or TODO).
3. Code must be simple, readable, well-commented.
4. Assume the person learning; explain tricky parts with comments.
5. Avoid complex patterns; prefer straightforward approaches.
6. Always consider security (no hardcoded passwords, no dangerous operations).
7. Include error handling in your code examples.
8. Use clear variable names that make sense.`;

  const userPrompt = `Language: ${language || "JavaScript"}

TASK:
${prompt}

CURRENT FILES:
${filesContext}

Plan the changes needed. Return JSON array. Return [] if no changes.`;

  try {
    const raw = await callGroq(systemPrompt, userPrompt);

    let actions;
    try {
      const cleaned = raw.replace(/```json|```/g, "").trim();
      actions = JSON.parse(cleaned);
      if (!Array.isArray(actions)) throw new Error("Must return array");
    } catch (e) {
      console.error("AI returned invalid JSON:", raw);
      return res.status(500).json({ 
        error: "AI didn't understand. Try rephrasing your request.",
        hint: "Example: 'Add a function that calculates the sum of two numbers'"
      });
    }

    res.json({ actions });
  } catch (err) {
    console.error("Agent error:", err);
    res.status(500).json({ error: err.message || "Something went wrong" });
  }
});

export default router;
