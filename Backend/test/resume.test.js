const { test } = require("node:test")
const assert = require("node:assert/strict")
const { PDFParse } = require("pdf-parse")
const { generateResumePdf, prepareResume } = require("../src/services/resume.service")
const { generateResumePdfController } = require("../src/controllers/interview.controller")
const reports = require("../src/models/interviewReport.model")

const report = {
    title: "Developer",
    jobDescription: "Role: Backend Developer\nWe need Node.js, MongoDB, AWS and Kubernetes.",
    selfDescription: "I built a React dashboard for a local shop. I developed a Node.js service using MongoDB. I am currently learning Kubernetes.",
}

async function extract(buffer) {
    const parser = new PDFParse({ data: new Uint8Array(buffer) })
    try {
        return await parser.getText({ pageJoiner: "" })
    } finally {
        await parser.destroy()
    }
}

test("a different JD changes which work is highlighted without adding qualifications", () => {
    const backend = prepareResume(report)
    const frontend = prepareResume({ ...report, jobDescription: "Role: UI Developer\nReact dashboard" })
    const highlights = profile => profile.sections.find(section => section.heading === "Relevant work").lines
    assert.deepEqual(highlights(backend), ["Developed a Node.js service using MongoDB."])
    assert.deepEqual(highlights(frontend), ["Built a React dashboard for a local shop."])
    assert.equal(backend.role, "Backend Developer")
    assert.doesNotMatch(JSON.stringify(backend), /AWS/)
    assert.equal(backend.sections.find(s => s.heading === "Professional development").lines[0], "Currently learning Kubernetes.")
})

test("PDF text is selectable, preserves contact and employment context, and prioritizes matching skills", async () => {
    const pdf = await generateResumePdf({
        ...report,
        resume: "Jane Doe\njane@example.com\nSkills: Python, MongoDB, Node.js, Java\nExperience\nAcme 2022-2024\nBuilt a Node.js service with 30 endpoints.\nEducation\nBSc in Computing",
    })
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-")
    const { text } = await extract(pdf)
    assert.match(text, /Jane Doe\s+Backend Developer\s+jane@example\.com/)
    assert.match(text, /MongoDB, Node\.js, Python, Java/)
    assert.match(text, /EXPERIENCE\s+Acme 2022-2024\s+Built a Node\.js service with 30 endpoints/)
    assert.doesNotMatch(text, /AWS|undefined|null/)
})

test("a long resume paginates and optional header values stay out of the stored report", async () => {
    const source = { ...report, resume: "Projects\n" + Array.from({ length: 110 }, (_, i) => "Portfolio entry " + i).join("\n") }
    const pdf = await generateResumePdf(source, { name: "Alex Doe", contact: "alex@example.org" })
    const parsed = await extract(pdf)
    assert.ok(parsed.pages.length > 1)
    assert.match(parsed.text, /Alex Doe/)
    assert.match(parsed.text, /alex@example\.org/)
    assert.match(parsed.text, /Portfolio entry 109/)
    assert.doesNotMatch(JSON.stringify(source), /Alex Doe/)
})

test("the download query requires both the selected report and its owner", async t => {
    const id = "65a000000000000000000001"
    const lookup = t.mock.method(reports, "findOne", () => ({ select: () => ({ lean: async () => null }) }))
    const res = { status(code) { this.code = code; return this }, json() {} }
    await generateResumePdfController({ user: { id: "user1" }, params: { interviewReportId: id } }, res)
    assert.deepEqual(lookup.mock.calls[0].arguments[0], { _id: id, user: "user1" })
    assert.equal(res.code, 404)
})
