import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export const runtime = "nodejs";

function formatImageError(err) {
  const msg = String(err?.message || "");
  if (err?.status === 429 || /RESOURCE_EXHAUSTED|quota|limit: 0/i.test(msg)) {
    return "Image generation quota is 0 on Free Tier. To enable image generation, link billing or claim your Google AI Pro monthly API credits in Google AI Studio (https://aistudio.google.com/apikey). Text-based 'Edit Poster' still works right now!";
  }
  if (err?.status === 404 || /NOT_FOUND/i.test(msg)) {
    return "The configured Gemini image model is unavailable. Check GEMINI_IMAGE_MODEL in .env.local (recommended: gemini-3.1-flash-lite-image).";
  }
  if (err?.status === 503 || /UNAVAILABLE|high demand/i.test(msg)) {
    return "Gemini image model is temporarily busy. Please try again in a few seconds.";
  }
  return err?.message || "Failed to generate image with Gemini.";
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

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const target = body.target === "object" ? "object" : "photo";
  const referenceImage = body.referenceImage || null; // optional { mimeType, base64 }

  if (!prompt) {
    return NextResponse.json({ error: "Image prompt cannot be empty." }, { status: 400 });
  }

  if (prompt.length > 2000) {
    return NextResponse.json({ error: "Image prompt is too long." }, { status: 400 });
  }

  const aspectRatio = target === "object" ? "1:1" : "3:4";
  const hasRef = Boolean(referenceImage?.base64 && referenceImage?.mimeType);
  const model = hasRef
    ? process.env.GEMINI_IMAGE_EDIT_MODEL?.trim() || "gemini-3.1-flash-lite-image"
    : process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3.1-flash-lite-image";

  try {
    const ai = new GoogleGenAI({ apiKey });

    // Use native generateContent() for both text-to-image and single-reference generation
    // (ai.models.generateImages is deprecated / Vertex AI only).
    const contents = hasRef
      ? [
          { text: prompt },
          {
            inlineData: {
              mimeType: referenceImage.mimeType,
              data: referenceImage.base64,
            },
          },
        ]
      : prompt;

    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        responseModalities: ["IMAGE"],
        imageConfig: { aspectRatio },
      },
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find((p) => p.inlineData?.data);
    if (!imgPart) {
      return NextResponse.json(
        { error: "The model did not return an image. Try rephrasing your prompt." },
        { status: 502 }
      );
    }

    const mimeType = imgPart.inlineData.mimeType || "image/png";
    return NextResponse.json({
      dataUrl: `data:${mimeType};base64,${imgPart.inlineData.data}`,
      mimeType,
      model,
    });
  } catch (err) {
    console.error("[api/generate-image] Error:", err?.status, err?.message);
    const status = err?.status === 429 ? 429 : err?.status === 503 ? 503 : 500;
    return NextResponse.json({ error: formatImageError(err) }, { status });
  }
}
