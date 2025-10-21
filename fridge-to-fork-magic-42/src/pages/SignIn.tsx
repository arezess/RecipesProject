import { useState } from "react"
import { supabase } from "../lib/supabaseClient"

export default function SignInPage() {
  const [email, setEmail] = useState("")
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const redirectTo = window.location.origin

  async function sendMagic(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })
    setLoading(false)
    if (error) alert(error.message)
    else setSent(true)
  }

  async function signInGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } })
    if (error) alert(error.message)
  }

  return (
    <div className="container mx-auto max-w-md py-12">
      <h1 className="text-2xl font-bold mb-6">Sign in</h1>

      <button onClick={signInGoogle} className="w-full rounded-md bg-black text-white py-2 mb-4 hover:opacity-90">
        Continue with Google
      </button>

      <div className="my-4 text-center text-sm text-muted-foreground">or</div>

      {sent ? (
        <div className="rounded-md border p-4">Check your email for a login link.</div>
      ) : (
        <form onSubmit={sendMagic} className="space-y-3">
          <input
            className="w-full rounded-md border px-3 py-2"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <button
            type="submit"
            className="w-full rounded-md bg-green-700 text-white py-2 hover:bg-green-800 disabled:opacity-50"
            disabled={loading}
          >
            {loading ? "Sending…" : "Send magic link"}
          </button>
        </form>
      )}
    </div>
  )
}
