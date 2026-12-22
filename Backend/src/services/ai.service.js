const { GoogleGenAI } = require("@google/genai");
const { z } = require("zod");
const { zodToJsonSchema } = require("zod-to-json-schema");

const ai = new GoogleGenAI({
    apiKey: process.env.GOOGLE_GENAI_API_KEY
});

const interviewReportSchema = z.object({
    title: z.string(),

    matchScore: z.number(),

    technicalQuestions: z.array(
        z.object({
            question: z.string(),
            intention: z.string(),
            answer: z.string()
        })
    ),

    behavioralQuestions: z.array(
        z.object({
            question: z.string(),
            intention: z.string(),
            answer: z.string()
        })
    ),

    skillGaps: z.array(
        z.object({
            skill: z.string(),
            severity: z.enum(["low", "medium", "high"])
        })
    ),

    preparationPlan: z.array(
        z.object({
            day: z.number(),
            focus: z.string(),
            tasks: z.array(z.string())
        })
    )
});

async function generateInterviewReport({
    resume,
    selfDescription,
    jobDescription
}) {

    const prompt = `
You are an expert software engineering interviewer.

Candidate Resume:
${resume || "Not Provided"}

Candidate Self Description:
${selfDescription || "Not Provided"}

Target Job Description:
${jobDescription}

Analyze the candidate and return ONLY VALID JSON.

The JSON MUST be EXACTLY in this format:

{
  "title": "Backend Developer",
  "matchScore": 90,
  "technicalQuestions": [
    {
      "question": "Question here",
      "intention": "Why interviewer is asking this",
      "answer": "Ideal answer in 2-3 sentences"
    }
  ],
  "behavioralQuestions": [
    {
      "question": "Question here",
      "intention": "Why interviewer is asking this",
      "answer": "Ideal answer in 2-3 sentences"
    }
  ],
  "skillGaps": [
    {
      "skill": "Docker",
      "severity": "medium"
    }
  ],
  "preparationPlan": [
    {
      "day": 1,
      "focus": "Node.js Fundamentals",
      "tasks": [
        "Revise Event Loop",
        "Solve 5 Node.js interview questions"
      ]
    }
  ]
}

Rules:

1. Extract title from the first line of the Job Description.
2. If title is missing use "Software Developer".
3. matchScore should be between 0 and 100.
4. Generate exactly 5 technicalQuestions.
5. Generate exactly 3 behavioralQuestions.
6. Generate maximum 4 skillGaps.
7. Generate exactly 5 preparationPlan days.
8. severity can ONLY be:
   - low
   - medium
   - high
9. Use camelCase exactly.
10. Do NOT use snake_case.
11. Do NOT add markdown.
12. Do NOT wrap JSON inside \`\`\`.
13. Return ONLY JSON.
`;

    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            temperature: 0.2,
            responseMimeType: "application/json"
        }
    });

    let text = response.text.trim();

    if (text.startsWith("```json")) {
        text = text.replace(/```json/g, "").replace(/```/g, "").trim();
    }

    return JSON.parse(text);
}

module.exports = { generateInterviewReport };
