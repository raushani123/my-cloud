import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Lazy initialization of GoogleGenAI client to keep server startup robust if API keys are missing.
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is missing.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "5mb" }));

  // API Route: Cloud Architect Review (via Gemini)
  app.post("/api/architect/audit", async (req, res) => {
    try {
      const { nodes, links, activeProvider } = req.body;

      if (!nodes || !Array.isArray(nodes)) {
        return res.status(400).json({ error: "Invalid nodes list in request body." });
      }

      const client = getGeminiClient();

      const topologyText = JSON.stringify({ nodes, links, activeProvider }, null, 2);

      const prompt = `You are an elite, senior Cloud Solutions Architect. Analyze the following user-designed cloud networking and computing topology:
Topology Info:
${topologyText}

Perform a rigorous evaluation across Security, Reliability, Cost Efficiency, and Performance. 
Generate:
1. Architecture scores (0-100) for Security, Cost, Reliability, Performance, and Overall.
2. An insightful summary (Markdown) describing the strengths, purpose, and visual structure.
3. Detections (alerts) showing Critical vulnerabilities, warnings, or structural optimizations.
4. Future architectural recommendations (e.g., suggestions to add Redis, CDN, or multi-region routing if appropriate).
5. Exquisite, working Terraform (.tf) code blocks that match the active nodes (e.g. aws_instance, aws_db_instance, google_compute_instance, google_sql_database_instance, etc.) depending on the provider, utilizing standard terraform variable configurations and clean naming conventions. Keep the Terraform concise, professional, and matching the types of nodes perfectly.

Return the response exactly conforming to the required JSON schema output. No wrapping text outside the JSON output.`;

      const response = await client.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            required: ["score", "summary", "detections", "recommendations", "terraform"],
            properties: {
              score: {
                type: Type.OBJECT,
                required: ["reliability", "costEfficiency", "security", "performance", "overall"],
                properties: {
                  reliability: { type: Type.INTEGER, description: "Reliability rating 0-100" },
                  costEfficiency: { type: Type.INTEGER, description: "Cost efficiency rating 0-100" },
                  security: { type: Type.INTEGER, description: "Security rating 0-100" },
                  performance: { type: Type.INTEGER, description: "Performance rating 0-100" },
                  overall: { type: Type.INTEGER, description: "Overall rating 0-100" },
                },
              },
              summary: { type: Type.STRING, description: "Markdown audit assessment summary" },
              detections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ["severity", "category", "title", "description", "remedy"],
                  properties: {
                    severity: { type: Type.STRING, description: "critical, warning, or info" },
                    category: { type: Type.STRING, description: "Security, Reliability, Cost, or Performance" },
                    title: { type: Type.STRING, description: "Review point title" },
                    description: { type: Type.STRING, description: "Deep tech explanation of the issue" },
                    remedy: { type: Type.STRING, description: "Step-by-step how to resolve this in the canvas config" },
                  },
                },
              },
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              terraform: { type: Type.STRING, description: "Complete, formatted, gorgeous Terraform .tf block mapping to these services." },
            },
          },
        },
      });

      const auditResult = JSON.parse(response.text || "{}");
      res.json(auditResult);
    } catch (error: any) {
      console.error("Gemini Architect Audit Error:", error);
      res.status(500).json({
        error: "Failed to build architecture review.",
        details: error.message || error,
      });
    }
  });

  // Vite middleware for development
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
    console.log(`Cloud Simulator Studio backend running on port ${PORT}`);
  });
}

startServer();
