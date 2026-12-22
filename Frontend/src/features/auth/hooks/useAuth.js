import { createContext, useContext, useState } from "react"
import { login, register, logout } from "../services/auth.api"

export const AuthContext = createContext()

// This hint only chooses which empty form to paint during session verification.
const hintKey = "preppilot:recentSession"

export function hasRecentSession() {
    try {
        return localStorage.getItem(hintKey) === "yes"
    } catch {
        return false
    }
}

export function rememberSession(user) {
    try {
        if (user) localStorage.setItem(hintKey, "yes")
        else localStorage.removeItem(hintKey)
    } catch {
        // Cookie authentication still works if local storage is unavailable.
    }
}

export function useAuth() {
    const { user, setUser } = useContext(AuthContext)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")

    async function submit(action, credentials) {
        setLoading(true)
        setError("")
        // A pending startup check must not overwrite a new sign-in.
        if (user === undefined) setUser(null)
        try {
            const data = await action(credentials)
            const nextUser = data.user ?? null
            rememberSession(nextUser)
            setUser(nextUser)
            return true
        } catch (err) {
            setError(err.response?.data?.message || "Could not connect. Please try again.")
            return false
        } finally {
            setLoading(false)
        }
    }

    return {
        user, loading, error,
        handleLogin: credentials => submit(login, credentials),
        handleRegister: credentials => submit(register, credentials),
        handleLogout: () => submit(logout),
    }
}
