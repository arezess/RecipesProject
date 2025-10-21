import { Link, useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "../lib/auth"
import { supabase } from "../lib/supabaseClient"

const NavLink = ({ to, children }: { to: string; children: React.ReactNode }) => {
  const loc = useLocation()
  const active = loc.pathname === to
  return (
    <Link to={to} className={`px-3 py-2 rounded-md text-sm ${active ? "bg-muted" : "hover:bg-muted"}`}>
      {children}
    </Link>
  )
}

export default function Navbar() {
  const { user } = useAuth()
  const nav = useNavigate()

  async function signOut() {
    await supabase.auth.signOut()
    nav("/")
  }

  return (
    <header className="border-b bg-background">
      <div className="container mx-auto flex items-center justify-between px-4 py-3">
        <Link to="/" className="text-lg font-bold">BestRecipes</Link>

        <nav className="flex items-center gap-2">
          <NavLink to="/">Home</NavLink>
          <NavLink to="/favorites">Favorites</NavLink>
          <NavLink to="/my">My Recipes</NavLink>
          <NavLink to="/submit">Contribute</NavLink>
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <NavLink to="/profile">Profile</NavLink>
              <button onClick={signOut} className="px-3 py-2 rounded-md text-sm border hover:bg-muted">Sign out</button>
            </>
          ) : (
            <NavLink to="/signin">Sign in</NavLink>
          )}
        </div>
      </div>
    </header>
  )
}
