import { useContext, useEffect, useState } from "react"
import { Navigate } from "react-router"
import { AuthContext, hasRecentSession, rememberSession } from "../hooks/useAuth"
import { getMe } from "../services/auth.api"
import Login from "../pages/Login"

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

    if (user) return children
    if (home) {
        // Keep the same form mounted across the check, including typed login details.
        return user === undefined && recentSession ? children : <Login />
    }
    if (user === undefined) return <main role="status">Checking your session…</main>
    return <Navigate to="/login" replace />
}
