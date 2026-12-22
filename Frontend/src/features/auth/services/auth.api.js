import axios from "axios"

const api = axios.create({
    baseURL: "https://preppilot-ai-6hwr.onrender.com",
    withCredentials: true,
    timeout: 60000,
})

export async function register({ username, email, password }) {
    const response = await api.post("/api/auth/register", { username, email, password })
    return response.data
}

export async function login({ email, password }) {
    const response = await api.post("/api/auth/login", { email, password })
    return response.data
}

export async function logout() {
    const response = await api.get("/api/auth/logout")
    return response.data
}

let pendingSession

export function getMe() {
    // Share concurrent checks, including React Strict Mode's second mount.
    pendingSession ??= api.get("/api/auth/get-me")
        .then(response => response.data.user)
        .finally(() => { pendingSession = undefined })
    return pendingSession
}
