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

    useEffect(() => {
        const controller = new AbortController()
        getInterviewReportById(interviewId, controller.signal)
            .then(data => setResult({ interviewId, report: data.interviewReport }))
            .catch(() => {
                if (!controller.signal.aborted) setResult({ interviewId, error: true })
            })

        return () => controller.abort()
    }, [interviewId])

    async function getResumePdf() {
        setDownloading(true)
        try {
            const response = await generateResumePdf({ interviewReportId: interviewId })
            const url = window.URL.createObjectURL(new Blob([response], { type: "application/pdf" }))
            const link = document.createElement("a")
            link.href = url
            link.download = `resume_${interviewId}.pdf`
            link.click()
            window.URL.revokeObjectURL(url)
        } catch (error) {
            console.error(error)
        } finally {
            setDownloading(false)
        }
    }

    const current = result?.interviewId === interviewId ? result : null
    return { report: current?.report, error: current?.error, downloading, getResumePdf }
}
