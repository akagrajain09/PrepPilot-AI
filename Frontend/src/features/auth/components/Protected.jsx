import { useContext, useEffect, useState } from "react"
import { Navigate } from "react-router"
import { AuthContext, hasRecentSession, rememberSession } from "../hooks/useAuth"
import { getMe } from "../services/auth.api"
import Login from "../pages/Login"
import AccountBar from "./AccountBar"

export default function Protected({ children, home = false }) {
    const { user, setUser } = useContext(AuthContext)
    const [recentSession] = useState(hasRecentSession)

    useEffect(() => {
        if (user !== undefined) return

        let active = true
        getMe().then(currentUser => {
            if (!active) return
            rememberSession(currentUser)
            setUser(currentUser)
        }).catch(error => {
            if (!active) return
            if (error.response?.status === 401) rememberSession(null)
            setUser(null)
        })

        return () => { active = false }
    }, [user, setUser])

    if (user || (home && user === undefined && recentSession)) {
        return (
            <>
                <AccountBar />
                {children}
            </>
        )
    }
    if (home) return <Login />
    if (user === undefined) return <main role="status">Checking your session…</main>
    return <Navigate to="/login" replace />
}
