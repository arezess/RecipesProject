import React from "react"
import ReactDOM from "react-dom/client"
import { RouterProvider, createBrowserRouter } from "react-router-dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"

import Index from "./pages/Index"
import RecipePage from "./pages/Recipe"
import "./index.css"

// Create a single QueryClient for the whole app
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,         // cache for 1 min
      refetchOnWindowFocus: false,
    },
  },
})

const router = createBrowserRouter([
  { path: "/", element: <Index /> },
  { path: "/recipe/:id", element: <RecipePage /> },
])

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  </React.StrictMode>
)
