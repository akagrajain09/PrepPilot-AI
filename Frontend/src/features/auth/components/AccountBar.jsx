import { Link, useNavigate } from "react-router"
import { useAuth } from "../hooks/useAuth"
import "./account-bar.scss"

export default function AccountBar() {
    const { user, loading, error, handleLogout } = useAuth()
    const navigate = useNavigate()

    async function signOut() {
        if (await handleLogout()) navigate("/login", { replace: true })
    }

    return (
        <header className="account-bar">
            <Link className="account-bar__brand" to="/">PrepPilot <span>AI</span></Link>
            {user && (
                <>
                    <span className="account-bar__user">{user.username}</span>
                    <button type="button" onClick={signOut} disabled={loading}>
                        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M10 12h11m-5-5 5 5-5 5" />
                        </svg>
                        {loading ? "Logging out…" : "Log out"}
                    </button>
                </>
            )}
            {error && <p role="alert">Could not log out. Please try again.</p>}
        </header>
    )
}
