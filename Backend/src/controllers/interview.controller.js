const interviewReportModel = require("../models/interviewReport.model")
const { isObjectIdOrHexString } = require("mongoose")

async function readResume(file) {
    if (/\.docx$/i.test(file.originalname)) {
        const { extractRawText } = require("mammoth")
        return (await extractRawText({ buffer: file.buffer })).value.trim()
    }
    if (!/\.pdf$/i.test(file.originalname)) return ""
    const { PDFParse } = require("pdf-parse")
    const parser = new PDFParse({ data: new Uint8Array(file.buffer) })
    try {
        const result = await parser.getText({ pageJoiner: "" })
        return result.pages.map(page => page.text).join("\n").trim()
    } finally {
        await parser.destroy()
    }
}

/**
 * @description Controller to generate interview report based on user self description, resume and job description.
 */
async function generateInterViewReportController(req, res) {
    try {
        const selfDescription = String(req.body.selfDescription || "").trim()
        const jobDescription = String(req.body.jobDescription || "").trim()
        if (!jobDescription || (!selfDescription && !req.file)) {
            return res.status(400).json({ message: "Enter a job description and add a resume or self-description." })
        }
        const resumeText = req.file ? await readResume(req.file).catch(() => "") : ""
        if (req.file && !resumeText) {
            return res.status(422).json({ message: "Could not read the resume. Upload a text-based PDF or DOCX, or paste your details." })
        }

        const { generateInterviewReport } = require("../services/ai.service")
        const interViewReportByAi = await generateInterviewReport({
            resume: resumeText,
            selfDescription,
            jobDescription
        });
        const interviewReport = await interviewReportModel.create({
            ...interViewReportByAi,
            user: req.user.id,
            resume: resumeText,
            selfDescription,
            jobDescription
        });

        return res.status(201).json({
            message: "Interview report generated successfully.",
            interviewReport
        });

    } catch (err) {
        console.error("Interview generation failed", err.name, err.status);
        return res.status(500).json({
            message: "Could not create the interview plan. Please try again."
        });
    }
}

/**
 * @description Controller to get interview report by interviewId.
 */
async function getInterviewReportByIdController(req, res) {

    const { interviewId } = req.params

    const interviewReport = await interviewReportModel.findOne({ _id: interviewId, user: req.user.id })

    if (!interviewReport) {
        return res.status(404).json({
            message: "Interview report not found."
        })
    }

    res.status(200).json({
        message: "Interview report fetched successfully.",
        interviewReport
    })
}


/** 
 * @description Controller to get all interview reports of logged in user.
 */
async function getAllInterviewReportsController(req, res) {
    const interviewReports = await interviewReportModel.find({ user: req.user.id })
        .sort({ createdAt: -1 })
        .select("title matchScore createdAt updatedAt user")
        .lean()

    res.status(200).json({
        message: "Interview reports fetched successfully.",
        interviewReports
    })
}


/**
 * @description Controller to generate resume PDF based on user self description, resume and job description.
 */
async function generateResumePdfController(req, res) {
    const { interviewReportId } = req.params

    if (!isObjectIdOrHexString(interviewReportId)) {
        return res.status(400).json({ message: "Invalid interview plan." })
    }
    const interviewReport = await interviewReportModel.findOne({
        _id: interviewReportId, user: req.user.id
    }).select("resume selfDescription jobDescription title").lean()

    if (!interviewReport) {
        return res.status(404).json({
            message: "Interview report not found."
        })
    }

    if (!interviewReport.jobDescription?.trim() ||
        !(interviewReport.resume?.trim() || interviewReport.selfDescription?.trim())) {
        return res.status(422).json({ message: "Create a new plan with a job description and your resume or self-description." })
    }
    try {
        const { generateResumePdf } = require("../services/resume.service")
        const field = value => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 160) : ""
        const pdf = await generateResumePdf(interviewReport, {
            name: field(req.body?.name),
            contact: field(req.body?.contact)
        })
        res.set("Cache-Control", "private, no-store")
        return res.attachment(`resume_${interviewReportId}.pdf`).send(pdf)
    } catch (err) {
        console.error("Resume generation failed", err.name)
        return res.status(500).json({ message: "Could not create your PDF. Please try again." })
    }
}

module.exports = { generateInterViewReportController, getInterviewReportByIdController, getAllInterviewReportsController, generateResumePdfController }
