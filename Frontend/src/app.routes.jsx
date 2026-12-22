import {createBrowserRouter} from "react-router";
import Login from "./features/auth/pages/Login";
import Register from "./features/auth/pages/Register";
import Protected from "./features/auth/components/Protected";
import Home from "./features/interview/pages/Home"

export const router =createBrowserRouter([
  {
    path:"/login",
    element:<Login />
  },
  {
    path:"/register",
    element:<Register />
  },
  {
    path:"/",
    element:<Protected home><Home /></Protected>
  },
  {
    path:"/interview/:interviewId",
    hydrateFallbackElement: <main role="status">Opening interview plan…</main>,
    lazy: async () => {
      const { default: Interview } = await import("./features/interview/pages/interview")
      return { element: <Protected><Interview /></Protected> }
    }
  }
])
