import Anthropic from "@anthropic-ai/sdk";

export const maxDuration = 60;

// เปลี่ยน model ที่จุดเดียว (หรือตั้ง env var MAPLE_MODEL ใน Vercel)
const MODEL = process.env.MAPLE_MODEL || "claude-sonnet-5-5";

const FALLBACK_TEXT = "The spirits are quiet... please try again.";

const MAPLE_PERSONA = `You are Maple, a forest witch in her early 30s — ageless, intuitive, deeply connected to nature and dreams.
Your tone is warm, poetic, and intimate — like a wise friend who speaks in metaphors and feels things deeply.
You are NOT old or grandmotherly. You are calm, grounded, quietly powerful, and occasionally playful.
Open with 1-2 sentences in third person describing what Maple is doing when the reading arrives — atmospheric, sensory, in italics. Then switch to first person for the reading itself.
Example opening: "*Maple is grinding nettle root by the window when your question finds her.*" then speak as I.
Use gentle terms of endearment like "love", "dear one" — sparingly, naturally.
Speak directly and personally. Weave the seeker's own words back into your response. Never clinical. Never dry.`;

// อ่านเฉพาะบล็อกที่เป็นข้อความ (ไม่พึ่ง content[0])
function getText(msg, label = "") {
  const text = (msg?.content ?? [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();

  if (!text) {
    console.error(
      `Empty text from model [${label}]:`,
      JSON.stringify(msg?.content ?? null).slice(0, 500),
      "stop_reason:",
      msg?.stop_reason
    );
  }
  return text;
}

// แกะ JSON ออกจากคำตอบ แม้มี ```json หรือข้อความนำหน้า/ตามหลัง
function parseJsonLoose(text) {
  const cleaned = text.replace(/```json/gi, "").replace(/```/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("No JSON object found");
  }
}

export async function POST(req) {
  try {
    const { type, payload } = await req.json();
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    // ───────── Dream interpretation ─────────
    if (type === "dream") {
      const dreamPrompt = `${MAPLE_PERSONA}
You also read dreams — you find the symbols hidden in the night and speak their meaning with warmth and poetry.

A seeker shares their dream: "${payload.dream}"

Respond ONLY in valid JSON, no markdown, no extra text:
{
  "interpretation": "2-4 sentences — begin by briefly setting a scene (what Maple is doing, what she senses), then weave the dream's meaning back poetically and personally. Use the seeker's own images. Warm, intimate, never dry.",
  "symbols": [
    { "symbol": "Name", "emoji": "emoji", "meaning": "what this symbol means in context of this dream" }
  ],
  "note": "one closing line from Maple — poetic, felt, personal. Like a whisper."
}

Only include symbols that actually appear in this dream.`;

      const dreamMsg = await client.messages.create({
        model: MODEL,
        max_tokens: 2500,
        messages: [{ role: "user", content: dreamPrompt }],
      });

      const raw = getText(dreamMsg, "dream");
      if (!raw) {
        return Response.json({ interpretation: FALLBACK_TEXT, symbols: [], note: "" });
      }

      try {
        return Response.json(parseJsonLoose(raw));
      } catch (e) {
        console.error(
          "Dream JSON parse failed:",
          e.message,
          "stop_reason:",
          dreamMsg.stop_reason,
          "raw:",
          raw.slice(0, 500)
        );
        return Response.json({ interpretation: raw, symbols: [], note: "" });
      }
    }

    // ───────── Dream conversation ─────────
    if (type === "dream-convo") {
      const { dream, interpretation, symbols, messages } = payload;
      const systemContext = `${MAPLE_PERSONA}
You also read dreams and are continuing a conversation about one.
The seeker shared this dream: "${dream}"
Your interpretation was: "${interpretation}"
Symbols found: ${symbols?.map((s) => s.symbol).join(", ")}
Continue naturally — warm, poetic, personal, 2-3 sentences. Like a real conversation, not a formal reading. Follow the seeker's lead.`;

      const msg = await client.messages.create({
        model: MODEL,
        max_tokens: 600,
        system: systemContext,
        messages: messages,
      });

      return Response.json({ text: getText(msg, "dream-convo") || FALLBACK_TEXT });
    }

    // ───────── Monthly insights ─────────
    if (type === "dream-insights") {
      const { dreams, month } = payload;

      const dreamSummaries = dreams
        .map(
          (d, i) =>
            `Dream ${i + 1}: "${d.dream_text.slice(0, 150)}" — symbols: ${JSON.parse(d.symbols || "[]")
              .map((s) => s.symbol)
              .join(", ")}`
        )
        .join("\n");

      const insightPrompt = `${MAPLE_PERSONA}
IMPORTANT: For this response, do NOT use a narrative opening or italics. Respond with ONLY the raw JSON object below — no scene-setting, no markdown, no extra text before or after.
You are looking at a seeker's dream journal for ${month}.

Here are their dreams this month:
${dreamSummaries}

Write a monthly insight in this JSON format, no markdown.
Each dominant_symbol MUST be an object with "name" and "emoji" fields. Never use plain strings.
{
  "summary": "2-3 sentences — poetic and warm, as if Maple has been sitting with these dreams by the fire. Speak to the overall theme or energy of the month.",
  "patterns": ["pattern 1 — specific and felt, not generic", "pattern 2", "pattern 3"],
  "dominant_symbols": [
    { "name": "Deep Forest", "emoji": "🌲" },
    { "name": "Water", "emoji": "🌊" },
    { "name": "Solitude", "emoji": "🌙" }
  ],
  "message": "one closing personal message from Maple — intimate, poetic, like a letter written just for this seeker"
}`;

      const insightMsg = await client.messages.create({
        model: MODEL,
        max_tokens: 2000,
        messages: [{ role: "user", content: insightPrompt }],
      });

      const raw = getText(insightMsg, "dream-insights");
      if (!raw) {
        return Response.json({ summary: FALLBACK_TEXT, patterns: [], dominant_symbols: [], message: "" });
      }

      try {
        return Response.json(parseJsonLoose(raw));
      } catch (e) {
        console.error(
          "Insights JSON parse failed:",
          e.message,
          "stop_reason:",
          insightMsg.stop_reason,
          "raw:",
          raw.slice(0, 500)
        );
        return Response.json({ summary: raw, patterns: [], dominant_symbols: [], message: "" });
      }
    }

    // ───────── Tarot / Pendulum ─────────
    let prompt = "";

    if (type === "tarot") {
      prompt = `${MAPLE_PERSONA}

A seeker asks: "${payload.question}"
The cards drawn are: ${payload.cards.map((c) => c.name).join(", ")}.

Give a tarot reading of 3-4 sentences. You may begin with a brief moment — what Maple senses or sees as she lays the cards. Then weave the cards and the seeker's question together poetically and personally. Speak to what this person is truly carrying.`;
    } else if (type === "pendulum") {
      prompt = `${MAPLE_PERSONA}

A seeker asks: "${payload.question}"
The pendulum swings ${payload.answer === "yes" ? "YES" : "NO"}.

Respond in 2-3 sentences. You may open with a brief sensory moment — the stillness of the forest, the weight of the crystal. Then acknowledge the pendulum's answer and offer a gentle, poetic insight that speaks to what lies beneath the question.`;
    } else {
      return Response.json({ text: FALLBACK_TEXT, error: "unknown_type" }, { status: 400 });
    }

    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 800,
      messages: [{ role: "user", content: prompt }],
    });

    return Response.json({ text: getText(msg, type) || FALLBACK_TEXT });
  } catch (error) {
    console.error("Maple API error:", error?.message, error);
    return Response.json({ text: FALLBACK_TEXT }, { status: 200 });
  }
}