import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Set body limits high enough to transmit typical base64-encoded PDF files
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Initialize Gemini Client via Official SDK
  const apiKey = process.env.GEMINI_API_KEY;
  const ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  // Endpoints
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.post("/api/generate-subjects", async (req, res) => {
    try {
      const { text, file } = req.body;
      if (!text && !file) {
        return res.status(400).json({ error: "Please provide notes text or a study document." });
      }

      const parts: any[] = [];
      if (file && file.base64 && file.mimeType) {
        parts.push({
          inlineData: {
            mimeType: file.mimeType,
            data: file.base64,
          },
        });
      }

      parts.push({
        text: `Analyze the provided study resource. If a file was uploaded, reference its content. If not, refer to this notes text:\n\n${text || ""}\n\nTask: Divide and categorize the study contents into 3 to 6 distinct major study subjects or units. Also propose a concise overall name for this entire syllabus/set of notes.`
      });

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: parts,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              materialName: { type: Type.STRING, description: "Descriptive general name summarizing these notes or document (e.g., 'Thermodynamics Final', 'Cellular Biology 101')" },
              subjects: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: "Name of the subject area (e.g., 'Krebs Cycle Steps', 'Active Transport')" },
                    description: { type: Type.STRING, description: "One-sentence description explaining what core knowledge this subject entails" },
                    topics: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: "List of 3-5 specific subtopics or essential ideas"
                    }
                  },
                  required: ["name", "description", "topics"]
                }
              }
            },
            required: ["materialName", "subjects"]
          }
        }
      });

      const textOutput = response.text;
      if (!textOutput) {
        throw new Error("No response text gained from Gemini.");
      }

      res.json(JSON.parse(textOutput));
    } catch (error: any) {
      console.error("Error in generate-subjects backend API:", error);
      res.status(500).json({ error: error.message || "Failed to process subject selection." });
    }
  });

  app.post("/api/generate-questions", async (req, res) => {
    try {
      const { text, file, subjectName, subjectDescription, difficulty, topics, count } = req.body;
      if (!subjectName) {
        return res.status(400).json({ error: "A subjectName is required to build targeted quizzes." });
      }

      const targetCount = count && count <= 15 ? count : 5;

      const parts: any[] = [];
      if (file && file.base64 && file.mimeType) {
        parts.push({
          inlineData: {
            mimeType: file.mimeType,
            data: file.base64,
          },
        });
      }

      parts.push({
        text: `Context Area - Subject Name: "${subjectName}"
Subject Summary: "${subjectDescription || ""}"
Aimed Subtopics: ${(topics || []).join(", ") || "General concepts in subject"}
Target Difficulty: ${difficulty || "Medium"}

Refer strictly to the notes contents below or the uploaded document:\n\n${text || ""}\n\n
Task: Generate exactly ${targetCount} multiple-choice study questions targeting these subtopics.
Difficulty mapping guidelines:
- Easy: Checks direct factual recall, definitions, and basic concepts.
- Medium: Checks conceptual connection, application of simple principles, and logical deduction.
- Hard: Checks advanced reasoning, synthesizing multiple ideas, and problem-solving scenarios.

Every question must provide exactly 4 options. Make options realistic, with plausible distractor choices.
Mark the exact correct index (0 to 3).
Provide a clear, detailed, step-by-step intuitive explanation breaking down why the correct option is the right answer and why the others fail to satisfy.`
      });

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: parts,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING, description: "The multiple choice quiz question." },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Exactly 4 options."
                },
                correctIndex: { type: Type.INTEGER, description: "The 0-based index of the single correct answer choice." },
                explanation: { type: Type.STRING, description: "Thorough discussion outlining the underlying concepts and correct/incorrect logic." },
                concept: { type: Type.STRING, description: "The precise micro-concept tested." }
              },
              required: ["question", "options", "correctIndex", "explanation", "concept"]
            }
          }
        }
      });

      const textOutput = response.text;
      if (!textOutput) {
        throw new Error("No response text gained from Gemini.");
      }

      res.json(JSON.parse(textOutput));
    } catch (error: any) {
      console.error("Error in generate-questions backend API:", error);
      res.status(500).json({ error: error.message || "Failed to generate AI multiple-choice quiz." });
    }
  });

  // Load Vite Dev Middleware in local context, otherwise serve client SPA static outputs
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Spaced Repetition Study Suite Server listening on port ${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("Startup crash incident:", error);
});
