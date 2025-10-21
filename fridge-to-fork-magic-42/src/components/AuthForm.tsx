import { useState } from "react"
import { supabase } from "../lib/supabaseClient"

export default function AuthForm() {
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function signIn(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError(null)
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } })
    setLoading(false)
    if (error) setError(error.message)
    else setSent(true)
  }

  async function signInGoogle() {
    await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } })
  }

  if (sent) return <p className="text-sm">Magic link sent to <b>{email}</b>. Check your inbox.</p>

  return (
    <form onSubmit={signIn} className="space-y-3">
      <input
        type="email"
        className="w-full rounded-md border px-3 py-2"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={loading} className="w-full rounded-md bg-green-700 text-white py-2 hover:bg-green-800">
        {loading ? "Sending..." : "Sign in with email"}
      </button>
      <button type="button" onClick={signInGoogle} className="w-full rounded-md border py-2">
        Continue with Google
      </button>
    </form>
  )
}
