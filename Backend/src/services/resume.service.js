const PDFDocument = require("pdfkit")

const sections = {
    Profile: /^(?:(?:professional|career|personal) )?(?:profile|summary|objective|about me)$/i,
    Skills: /^(?:technical |core |key |professional )?(skills|competencies|technologies|tech stack)$/i,
    Experience: /^(?:(?:employment|work|professional|relevant) )?(?:experience|history|internships?)$/i,
    Projects: /^(?:selected |personal |academic |key )?projects?$/i,
    Education: /^(education|academic qualifications|academics)$/i,
    Certifications: /^(?:certificates|certifications|courses)$/i,
    "Additional information": /^(?:languages|awards|achievements|interests|activities|volunteering|additional information)$/i,
}

function targetRole(jobDescription, title) {
    const lines = jobDescription.split(/\r?\n/).map(line => line.replace(/^#+\s*|\*/g, "").trim()).filter(Boolean)
    const labeled = lines.find(line => /^(?:job title|role|position|job role|title)\s*[:\-]/i.test(line))
    if (labeled) return labeled.replace(/^[^:\-]+[:\-]\s*/, "").slice(0, 100)
    if (title && !/^job description:?$/i.test(title) && jobDescription.toLowerCase().includes(title.toLowerCase())) return title.slice(0, 100)
    if (lines[0]?.length <= 70 && !/[.!?:]$/.test(lines[0]) && !/^job description$/i.test(lines[0])) return lines[0]
    return ""
}

// Score only the candidate's words. The listing supplies relevance, never qualifications.
function keywords(text) {
    const normalized = text.toLowerCase().replace(/\b(react|node|express|next|vue)\.?js\b/g, "$1")
    return normalized.match(/[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+\+|#)?/g) || []
}

function classify(sentence) {
    if (/\b(currently learning|studying|currently exploring|want to learn|am learning)\b/i.test(sentence)) return "Professional development"
    if (/\b(looking for|seeking|seeking to)\b/i.test(sentence)) return "Objective"
    if (/\b(projects?|built|developed|designed|implemented|created|launched)\b/i.test(sentence)) return "Projects"
    if (/\b(worked|interned|employed|managed|led|promoted)\b/i.test(sentence)) return "Experience"
    if (/\b(certified|certification)\b/i.test(sentence)) return "Certifications"
    if (/\b(graduated|earned|bachelor|master's|university|college)\b/i.test(sentence)) return "Education"
    if (/\b(skills|knowledge|proficient|familiar|experience|practice)\b/i.test(sentence)
        && !/\b(student|developer|engineer|designer|analyst)\b/i.test(sentence)) return "Skills"
    return "Profile"
}

function resumePhrase(sentence) {
    if (/\b(?:and I|and am|and have|and my|, enjoy)\b/i.test(sentence)) return sentence
    const phrase = sentence
        .replace(/^I(?: am|'m) (?:an? )?/i, "")
        .replace(/^I (?:have |also )?(?=(?:built|developed|created|designed|implemented|led|worked|managed|launched|deployed|experience|strong knowledge|basic knowledge|knowledge|regularly practice)\b)/i, "")
    return phrase.charAt(0).toUpperCase() + phrase.slice(1)
}

function prepareResume({ resume = "", selfDescription = "", jobDescription, title }) {
    const role = targetRole(jobDescription, title)
    const ignore = new Set(["and", "the", "with", "for", "from", "are", "our", "you", "have", "that", "using",
        "skills", "required", "experience", "knowledge", "work", "strong", "will", "years", "must", "job"])
    const requirements = new Set(keywords(jobDescription).filter(word => !ignore.has(word)))
    const score = line => [...new Set(keywords(line))].filter(word => requirements.has(word)).length
    const byRelevance = (a, b) => score(b) - score(a)
    const content = new Map()
    const seen = new Set()
    const highlights = []
    const contact = []
    let name = ""

    function add(section, line) {
        if (!line || seen.has(line.toLowerCase())) return
        seen.add(line.toLowerCase())
        if (!content.has(section)) content.set(section, [])
        content.get(section).push(line)
    }

    for (const input of [resume || "", selfDescription || ""]) {
        let section
        for (const raw of input.split(/\r?\n/)) {
            const line = raw.trim().replace(/^[•●▪*-]\s+/, "").replace(/\s+/g, " ")
            if (!line || /^--\s*\d+\s+of\s+\d+\s*--$|^(?:resume|curriculum vitae)$/i.test(line)) continue
            const [heading, ...rest] = line.split(":")
            const category = Object.keys(sections).find(key => sections[key].test(heading.trim()))
            if (category) {
                section = category
                if (section === "Additional information") add(section, line)
                else add(section, rest.join(":").trim())
                continue
            }
            if (!section && line.length < 160 && /@|linkedin\.com|github\.com|https?:\/\/|(?:\d[\s()+.-]*){9}/i.test(line)) {
                if (!contact.includes(line)) contact.push(line)
                continue
            }
            if (!name && !section && !content.size &&
                /^(?:[Nn]ame:\s*)?(?:\p{Lu}[\p{L}.'-]* ){1,3}\p{Lu}[\p{L}.'-]*$/u.test(line)
                && !/\b(developer|engineer|analyst|designer|manager|student|specialist|intern)\b/i.test(line)) {
                name = line.replace(/^name:\s*/i, "")
                continue
            }
            if (section) {
                // Preserve the original order within jobs, dates and project descriptions.
                add(section, line)
            } else {
                for (const sentence of line.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
                    const key = classify(sentence)
                    const phrase = resumePhrase(sentence)
                    add(key, phrase)
                    // Only promote standalone statements, never detach a bullet from its employer.
                    if (["Projects", "Experience", "Skills"].includes(key) && phrase.length <= 340 && score(phrase) &&
                        /^(?:built|developed|created|designed|led|implemented|deployed|worked|delivered|improved|reduced|increased|managed|integrated|launched|automated|experience implementing)\b/i.test(phrase)) {
                        highlights.push(phrase)
                    }
                }
            }
        }
    }

    const skills = content.get("Skills") || []
    for (const [i, line] of skills.entries()) {
        // Sort simple lists only. Reordering prose could change proficiency claims.
        if (/^[\w+#. /-]+(?:,\s*[\w+#. /-]+)+$/.test(line) &&
            !/\b(I|and|with|learning|basic|familiar|no|not|beginner|advanced)\b/i.test(line)) {
            skills[i] = line.split(/,\s*/).sort(byRelevance).join(", ")
        }
    }
    skills.sort(byRelevance)

    const selected = [...new Set(highlights)].sort(byRelevance).slice(0, 3)
    const ordered = []
    const work = ["Experience", "Projects"]
    const relevance = key => Math.max(0, ...(content.get(key) || []).map(score))
    work.sort((a, b) => relevance(b) - relevance(a))
    for (const key of ["Profile", "Relevant work", "Skills", ...work, "Education",
        "Certifications", "Professional development", "Additional information", "Objective"]) {
        const lines = key === "Relevant work" ? selected : (content.get(key) || []).filter(line => !selected.includes(line))
        if (lines.length) ordered.push({ heading: key, lines })
    }
    return { role, name, contact, sections: ordered }
}

function generateResumePdf(report, header = {}) {
    const profile = prepareResume(report)
    const { role, sections } = profile
    const name = header.name || profile.name
    const contact = header.contact ? [header.contact] : profile.contact
    const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: [name, role, "Resume"].filter(Boolean).join(" - ") } })
    const chunks = []
    const result = new Promise((resolve, reject) => {
        doc.on("data", chunk => chunks.push(chunk))
        doc.on("end", () => resolve(Buffer.concat(chunks)))
        doc.on("error", reject)
    })
    doc.registerFont("regular", require.resolve("@fontsource/source-sans-3/files/source-sans-3-latin-400-normal.woff"))
    doc.registerFont("bold", require.resolve("@fontsource/source-sans-3/files/source-sans-3-latin-700-normal.woff"))
    const navy = "#172E48"
    const teal = "#096C70"
    const left = doc.page.margins.left
    const right = doc.page.width - doc.page.margins.right
    const bottom = doc.page.height - doc.page.margins.bottom
    doc.rect(left, doc.y, 46, 4).fill(teal)
    doc.y += 13
    doc.font("bold").fontSize(25).fillColor(navy).text(name || role || "Resume")
    if (name && role) doc.font("regular").fontSize(15).fillColor(teal).text(role)
    if (contact.length) {
        doc.y += 4
        doc.font("regular").fontSize(10.5).fillColor(navy).text(contact.join("   |   "))
    }

    const body = () => doc.font("regular").fontSize(11.5).fillColor("#24384B")
    for (const { heading, lines } of sections) {
        const options = { lineGap: 2, width: right - left }
        const firstHeight = body().heightOfString(lines[0], options)
        if (doc.y + 46 + Math.min(180, firstHeight) > bottom) doc.addPage()
        doc.y += 16
        doc.font("bold").fontSize(11).fillColor(teal).text(heading.toUpperCase(), { characterSpacing: 1.1 })
        doc.y += 2
        doc.moveTo(left, doc.y).lineTo(right, doc.y).lineWidth(0.7).stroke("#B9CDD0")
        doc.y += 7
        for (const line of lines) {
            const height = body().heightOfString(line, options)
            if (height < bottom - doc.page.margins.top && doc.y + height > bottom) doc.addPage()
            body().text(line, left, doc.y, options)
            doc.y += 4
        }
    }
    doc.end()
    return result
}

module.exports = { prepareResume, generateResumePdf }
