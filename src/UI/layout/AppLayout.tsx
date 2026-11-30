import { type ChangeEvent, useEffect, useState } from "react"
import { Outlet } from "react-router"
import type { JSX } from "react/jsx-dev-runtime"
import { AppNavRouter } from "../components/AppNavRouter.js"

type Theme = "dark" | "light"
type FontSize = "1" | "2" | "3" | "4" | "5" | "6" | "7"

const THEME_STORAGE_KEY = "analisador:theme",
    FONT_SIZE_STORAGE_KEY = "analisador:font-size",
    FONT_SIZES: readonly FontSize[] = ["1", "2", "3", "4", "5", "6", "7"]

function getInitialTheme(): Theme {
    let savedTheme: string | null = null

    try {
        savedTheme = globalThis.localStorage.getItem(THEME_STORAGE_KEY)
    } catch (error) {
        console.warn("Could not read the saved theme preference.", error)
    }

    if (savedTheme === "dark" || savedTheme === "light") return savedTheme
    return globalThis.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function getInitialFontSize(): FontSize {
    let savedFontSize: string | null = null

    try {
        savedFontSize = globalThis.localStorage.getItem(FONT_SIZE_STORAGE_KEY)
    } catch (error) {
        console.warn("Could not read the saved font size preference.", error)
    }

    return FONT_SIZES.find(fontSize => fontSize === savedFontSize) ?? "4"
}

export function AppLayout(): JSX.Element {
    const [theme, setTheme] = useState<Theme>(getInitialTheme),
        [fontSize, setFontSize] = useState<FontSize>(getInitialFontSize)

    useEffect((): void => {
        document.documentElement.style.colorScheme = theme

        const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
        if (themeColor === null) throw new Error('Missing the "theme-color" meta element.')

        themeColor.content = theme === "dark" ? "#000000" : "#ffffff"
    }, [theme])

    function handleThemeChange(event: ChangeEvent<HTMLInputElement>): void {
        const nextTheme: Theme = event.currentTarget.checked ? "dark" : "light"

        setTheme(nextTheme)

        try {
            globalThis.localStorage.setItem(THEME_STORAGE_KEY, nextTheme)
        } catch (error) {
            console.warn("Could not save the theme preference.", error)
        }
    }

    function handleFontSizeChange(event: ChangeEvent<HTMLInputElement>): void {
        const selectedValue = event.currentTarget.value,
            selectedFontSize = FONT_SIZES.find(size => size === selectedValue)
        if (selectedFontSize === undefined) throw new Error("Invalid font size selection.")

        setFontSize(selectedFontSize)

        try {
            globalThis.localStorage.setItem(FONT_SIZE_STORAGE_KEY, selectedFontSize)
        } catch (error) {
            console.warn("Could not save the font size preference.", error)
        }
    }

    return (
        <>
            <input checked={theme === "dark"} id="theme-toggle" onChange={handleThemeChange} type="checkbox" hidden />
            <input checked={fontSize === "1"} id="font-1" name="font-size" onChange={handleFontSizeChange} type="radio" value="1" hidden />
            <input checked={fontSize === "2"} id="font-2" name="font-size" onChange={handleFontSizeChange} type="radio" value="2" hidden />
            <input checked={fontSize === "3"} id="font-3" name="font-size" onChange={handleFontSizeChange} type="radio" value="3" hidden />
            <input checked={fontSize === "4"} id="font-4" name="font-size" onChange={handleFontSizeChange} type="radio" value="4" hidden />
            <input checked={fontSize === "5"} id="font-5" name="font-size" onChange={handleFontSizeChange} type="radio" value="5" hidden />
            <input checked={fontSize === "6"} id="font-6" name="font-size" onChange={handleFontSizeChange} type="radio" value="6" hidden />
            <input checked={fontSize === "7"} id="font-7" name="font-size" onChange={handleFontSizeChange} type="radio" value="7" hidden />

            <div className="theme-root">
                <div className="site-content">
                    <div id="accessibility-controls">
                        <label className="theme-button" htmlFor="theme-toggle">
                            Tema
                        </label>
                        <div aria-label="Tamanho do texto" className="font-controls" role="group">
                            <label aria-label="Tamanho do texto: 70%" className="font-button" htmlFor="font-1" style={{ fontSize: "0.6em" }}>
                                A
                            </label>
                            <label aria-label="Tamanho do texto: 80%" className="font-button" htmlFor="font-2" style={{ fontSize: "0.7em" }}>
                                A
                            </label>
                            <label aria-label="Tamanho do texto: 90%" className="font-button" htmlFor="font-3" style={{ fontSize: "0.85em" }}>
                                A
                            </label>
                            <label aria-label="Tamanho do texto: 100%" className="font-button" htmlFor="font-4" style={{ fontSize: "1em" }}>
                                A
                            </label>
                            <label aria-label="Tamanho do texto: 115%" className="font-button" htmlFor="font-5" style={{ fontSize: "1.15em" }}>
                                A
                            </label>
                            <label aria-label="Tamanho do texto: 130%" className="font-button" htmlFor="font-6" style={{ fontSize: "1.3em" }}>
                                A
                            </label>
                            <label aria-label="Tamanho do texto: 150%" className="font-button" htmlFor="font-7" style={{ fontSize: "1.5em" }}>
                                A
                            </label>
                        </div>
                    </div>

                    <app-header />
                    <AppNavRouter />
                    <main>
                        <Outlet />
                    </main>
                    <app-footer />
                </div>
            </div>
        </>
    )
}
