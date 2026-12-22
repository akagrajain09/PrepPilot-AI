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

async function retry(fn, retries = 3) {
    for (let i = 0; i < retries; i++) {
        try {
            return await fn();
        } catch (err) {
            if (err.status !== 503 || i === retries - 1) {
                throw err;
            }

            console.log(`Retry ${i + 1}/${retries}`);

            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }
}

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

async function generatePdfFromHtml(htmlContent) {
    const puppeteer = require("puppeteer-core");
    const chromium = require("@sparticuz/chromium");

    const browser = await puppeteer.launch({
        args: chromium.args,
        executablePath: await chromium.executablePath(),
        headless: chromium.headless,
    });

    const page = await browser.newPage();

    await page.setContent(htmlContent, {
        waitUntil: "networkidle0",
    });

    const pdfBuffer = await page.pdf({
        format: "A4",
        printBackground: true,
        margin: {
            top: "20mm",
            bottom: "20mm",
            left: "15mm",
            right: "15mm",
        },
    });

    await browser.close();

    return pdfBuffer;
}

async function generateResumePdf({
    resume,
    selfDescription,
    jobDescription
}) {

    const prompt = `
You are an expert ATS Resume Writer.

Candidate Resume:
${resume || "Not Provided"}

Candidate Self Description:
${selfDescription || "Not Provided"}

Target Job Description:
${jobDescription}

Generate a professional ATS-friendly resume.

Return ONLY valid JSON.

The JSON format MUST be:

{
  "html":"<html>Complete HTML Resume</html>"
}

Rules:

- Return ONLY one key named "html".
- The value should contain COMPLETE HTML.
- Include CSS inside the HTML.
- Make it look modern and professional.
- Use sections:
  - Name
  - Summary
  - Skills
  - Experience
  - Projects
  - Education
- Optimize the resume according to the Job Description.
- ATS Friendly.
- Do NOT return markdown.
- Do NOT return explanations.
- Do NOT return anything except JSON.
`;

    const response = await retry(() =>
        ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                temperature: 0.3,
                responseMimeType: "application/json"
            }
        })
    );

    console.log("========= RESUME RAW =========");
    console.log(response.text);

    const json = JSON.parse(response.text);

    console.log("========= RESUME JSON =========");
    console.log(json);

    console.log(json.html);

    return await generatePdfFromHtml(json.html);
}

module.exports = {
    generateInterviewReport,
    generateResumePdf
};
