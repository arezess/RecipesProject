// src/App.tsx
import React from "react"
import { Routes, Route, Navigate } from "react-router-dom"

import Navbar from "./components/Navbar"

import Index from "./pages/Index"
import Recipe from "./pages/Recipe"
import Profile from "./pages/Profile"
import SignIn from "./pages/SignIn"
import FavoritesPage from "./pages/Favorites"
import MyRecipesPage from "./pages/MyRecipes"
import SubmitRecipePage from "./pages/SubmitRecipe"

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/recipe/:id" element={<Recipe />} />

        <Route path="/signin" element={<SignIn />} />
        <Route path="/profile" element={<Profile />} />

        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/my" element={<MyRecipesPage />} />
        <Route path="/submit" element={<SubmitRecipePage />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
