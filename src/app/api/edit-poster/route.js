import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export const runtime = "nodejs";

function extractJsonObject(raw = "") {
  const cleaned = String(raw)
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned || "{}");
}

function formatGeminiError(err, fallback) {
  const msg = String(err?.message || "");
  if (err?.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) {
    return "Gemini API quota exceeded (429). Check your Google AI Studio quota/billing or claim your Google AI Pro monthly API credits.";
  }
  if (err?.status === 404 || /NOT_FOUND/i.test(msg)) {
    return "The configured Gemini model is unavailable for this API key. Check GEMINI_TEXT_MODEL in .env.local (recommended: gemini-3.5-flash-lite).";
  }
  if (err?.status === 503 || /UNAVAILABLE|high demand/i.test(msg)) {
    return "Gemini is temporarily busy. Please try again in a few seconds.";
  }
  return err?.message || fallback;
}

export async function POST(request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured yet. Add it to .env.local (from Google AI Studio) and restart npm run dev.",
        missingKey: true,
      },
      { status: 503 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const systemPrompt = typeof body.systemPrompt === "string" ? body.systemPrompt : "";
  const userMessage = typeof body.userMessage === "string" ? body.userMessage : "";

  if (!userMessage.trim()) {
    return NextResponse.json({ error: "Prompt cannot be empty." }, { status: 400 });
  }

  if (systemPrompt.length > 16000 || userMessage.length > 4000) {
    return NextResponse.json({ error: "Prompt is too long." }, { status: 400 });
  }

  const primaryModel = process.env.GEMINI_TEXT_MODEL?.trim() || "gemini-3.5-flash-lite";
  const fallbackModels = [
    ...new Set([
      primaryModel,
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-3.6-flash",
      "gemini-3.5-flash",
    ]),
  ];

  const ai = new GoogleGenAI({ apiKey });
  let lastErr = null;

  for (const model of fallbackModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: userMessage,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      });

      const patch = extractJsonObject(response.text);

      return NextResponse.json({
        patch,
        model,
        usage: response.usageMetadata || null,
      });
    } catch (err) {
      lastErr = err;
      const isRetryable = err?.status === 503 || err?.status === 404;
      if (!isRetryable) break;
      console.warn(`[api/edit-poster] ${model} failed (${err?.status}), trying fallback...`);
      await new Promise((resolve) => setTimeout(resolve, 450));
    }
  }

  console.error("[api/edit-poster] Error:", lastErr?.status, lastErr?.message);
  const status = lastErr?.status === 429 ? 429 : lastErr?.status === 503 ? 503 : 500;
  return NextResponse.json(
    { error: formatGeminiError(lastErr, "Failed to generate poster edits with Gemini.") },
    { status }
  );
}
