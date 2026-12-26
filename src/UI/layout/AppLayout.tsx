import { type JSX, useEffect, useState } from "react"
import { Outlet } from "react-router"
import { readStorage, writeStorage } from "../../Data/storage.js"
import { tr } from "../../Lang/i18n.js"
import { AppNavRouter } from "../components/AppNavRouter.js"
import { useLanguage } from "../useLanguage.js"

type Theme = "dark" | "light"

const THEME_STORAGE_KEY = "analisador:theme",
    FONT_SIZE_STORAGE_KEY = "analisador:font-size",
    THEME_COLORS = { dark: "#0f1524", light: "#f6f8fc" } as const,
    FONT_SIZES = [70, 80, 90, 100, 115, 130, 150] as const

function getInitialTheme(): Theme {
    const saved = readStorage(THEME_STORAGE_KEY)

    if (saved === "dark" || saved === "light") return saved
    return globalThis.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function getInitialFontSize(): (typeof FONT_SIZES)[number] {
    const saved = readStorage(FONT_SIZE_STORAGE_KEY)

    return FONT_SIZES.find(size => String(size) === saved) ?? 100
}

export function AppLayout(): JSX.Element {
    const language = useLanguage(),
        [theme, setTheme] = useState(getInitialTheme),
        [fontSize, setFontSize] = useState(getInitialFontSize)

    useEffect((): void => {
        document.documentElement.lang = language
    }, [language])

    useEffect((): void => {
        document.documentElement.dataset["theme"] = theme
        document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme])
    }, [theme])

    useEffect((): void => {
        document.documentElement.style.fontSize = `${fontSize}%`
    }, [fontSize])

    function toggleTheme(): void {
        const next = theme === "dark" ? "light" : "dark"

        setTheme(next)
        writeStorage(THEME_STORAGE_KEY, next)
    }

    function selectFontSize(size: (typeof FONT_SIZES)[number]): void {
        setFontSize(size)
        writeStorage(FONT_SIZE_STORAGE_KEY, String(size))
    }

    return (
        <div className="site-content">
            <div id="accessibility-controls">
                <button className="theme-button" onClick={toggleTheme} type="button">
                    {tr(theme === "dark" ? "ui.lightTheme" : "ui.darkTheme")}
                </button>
                <div aria-label={tr("ui.textSize")} className="font-controls" role="group">
                    {FONT_SIZES.map(size => (
                        <button
                            aria-label={`${tr("ui.textSize")}: ${size}%`}
                            aria-pressed={size === fontSize}
                            className="font-button"
                            key={size}
                            onClick={(): void => {
                                selectFontSize(size)
                            }}
                            style={{ fontSize: `${size}%` }}
                            type="button">
                            A
                        </button>
                    ))}
                </div>
            </div>

            <app-header lang={language} />
            <AppNavRouter language={language} />
            <main>
                <Outlet />
            </main>
            <app-footer lang={language} />
        </div>
    )
}
