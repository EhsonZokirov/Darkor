import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Layout from "./components/Layout";
import ScrollToTop from "./components/ScrollToTop";
import AuthProvider from "./context/AuthProvider";
import LanguageProvider from "./i18n/LanguageProvider";

import Home from "./pages/Home";
import BloggersPage from "./pages/BloggersPage";
import BloggerProfile from "./pages/BloggerProfile";
import Videographers from "./pages/Videographers";
import VideographerProfile from "./pages/VideographerProfile";
import AddVideographer from "./pages/AddVideographer";
import SMM from "./pages/Smm";
import AddBlogger from "./pages/AddBlogger";
import Cabinet from "./pages/Cabinet";
import AddSmm from "./pages/AddSmm";
import Contacts from "./pages/Contacts";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import Privacy from "./pages/Privacy";
import Admin from "./pages/Admin";
import NotFound from "./pages/NotFound";

// Игра грузится отдельным куском — основной сайт от неё не тяжелеет.
const Game = lazy(() => import("./pages/Game"));

function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
      <AuthProvider>
        <ScrollToTop />

        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/bloggers" element={<BloggersPage />} />
            <Route path="/blogger/:id" element={<BloggerProfile />} />
            <Route path="/videographers" element={<Videographers />} />
            <Route path="/videographer/:id" element={<VideographerProfile />} />
            <Route path="/add-videographer" element={<AddVideographer />} />
            <Route path="/smm" element={<SMM />} />
            <Route path="/add-smm" element={<AddSmm />} />
            <Route path="/add-blogger" element={<AddBlogger />} />
            <Route path="/cabinet" element={<Cabinet />} />
            <Route path="/login" element={<Login />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/contacts" element={<Contacts />} />
            <Route
              path="/game"
              element={
                <Suspense fallback={<main className="game-loading" />}>
                  <Game />
                </Suspense>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;
