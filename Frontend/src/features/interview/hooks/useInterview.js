import { useEffect, useState } from "react"
import { getAllInterviewReports, getInterviewReportById, generateResumePdf } from "../services/interview.api"

export function useRecentReports(user) {
    const [history, setHistory] = useState(null)

    useEffect(() => {
        if (!user) return

        const controller = new AbortController()
        getAllInterviewReports(controller.signal)
            .then(data => setHistory({ user, reports: data.interviewReports }))
            .catch(() => {
                if (!controller.signal.aborted) setHistory({ user, error: true })
            })

        return () => controller.abort()
    }, [user])

    // Never display a previous account's data while a new request is pending.
    return user && history?.user === user ? history : null
}

export function useInterview(interviewId) {
    const [result, setResult] = useState(null)
    const [downloading, setDownloading] = useState(false)
    const [downloadError, setDownloadError] = useState("")

    useEffect(() => {
        const controller = new AbortController()
        getInterviewReportById(interviewId, controller.signal)
            .then(data => setResult({ interviewId, report: data.interviewReport }))
            .catch(() => {
                if (!controller.signal.aborted) setResult({ interviewId, error: true })
            })

        return () => controller.abort()
    }, [interviewId])

    async function getResumePdf(header) {
        setDownloading(true)
        setDownloadError("")
        try {
            const pdf = await generateResumePdf({ interviewReportId: interviewId, header })
            if (await pdf.slice(0, 5).text() !== "%PDF-") throw new Error("Invalid PDF")
            const url = window.URL.createObjectURL(pdf)
            const link = document.createElement("a")
            link.href = url
            const role = (result.report.title || "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 80)
            link.download = `Resume-${role || interviewId}.pdf`
            document.body.appendChild(link)
            link.click()
            link.remove()
            window.setTimeout(() => window.URL.revokeObjectURL(url), 30000)
        } catch (error) {
            const response = error.response
            let message = "Download failed. Please try again."
            if (response?.status === 401) {
                message = "Your session expired. Please sign in again."
            } else if (response?.data?.type?.includes("application/json")) {
                const data = await response.data.text().then(JSON.parse).catch(() => null)
                if (data?.message) message = data.message
            }
            setDownloadError(message)
        } finally {
            setDownloading(false)
        }
    }

    const current = result?.interviewId === interviewId ? result : null
    return { report: current?.report, error: current?.error, downloading, downloadError, getResumePdf }
}
