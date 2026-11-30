/// <reference types="vite/client" />

import { BrowserRouter, Route, Routes } from "react-router"
import { AppLayout } from "./layout/AppLayout.js"
import { About } from "./pages/About.js"
import { Analyzer } from "./pages/Analyzer.js"
import { Home } from "./pages/Home.js"
import { Login } from "./pages/Login.js"
import { useSync } from "./useSync.js"
import type { JSX } from "react/jsx-runtime"

export function App(): JSX.Element {
    useSync()

    console.log(import.meta.env.BASE_URL)

    return (
        <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Routes>
                <Route element={<AppLayout />}>
                    <Route path="/" element={<Home />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/analyzer" element={<Analyzer />} />
                    <Route path="/about" element={<About />} />
                </Route>
            </Routes>
        </BrowserRouter>
    )
}
