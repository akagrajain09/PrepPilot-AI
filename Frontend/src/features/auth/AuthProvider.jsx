import { useState } from "react"
import { AuthContext } from "./hooks/useAuth"

export function AuthProvider({ children }) {
    // undefined means the initial session check hasn't finished. null means signed out.
    const [user, setUser] = useState(undefined)

    return (
        <AuthContext.Provider value={{ user, setUser }}>
            {children}
        </AuthContext.Provider>
    )
}
