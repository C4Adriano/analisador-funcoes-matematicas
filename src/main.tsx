import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./CSS/main.scss"
import { App } from "./UI/App.js"
import "./UI/components/AppFooter.js"
import "./UI/components/AppHeader.js"
import "./UI/components/AppNav.js"

createRoot(document.querySelector("#root")!).render(
    <StrictMode>
        <App />
    </StrictMode>,
)
