/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

export type DesignTheme = "pic" | "new" | "old" | "gold-marble"

type DesignThemeContextValue = {
  designTheme: DesignTheme
  setDesignTheme: (theme: DesignTheme) => void
}

// A new key so the PIC Design System theme becomes the default for everyone once;
// choices made in Settings after that are remembered.
const STORAGE_KEY = "design-theme-v2"
const DATA_ATTRIBUTE = "data-design-theme"

function getStoredDesignTheme(): DesignTheme {
  if (typeof window === "undefined") {
    return "pic"
  }

  const storedValue = window.localStorage.getItem(STORAGE_KEY)
  if (storedValue === "new") {
    return "new"
  }

  if (storedValue === "gold-marble") {
    return "gold-marble"
  }

  if (storedValue === "old") {
    return "old"
  }

  return "pic"
}

function applyDesignTheme(theme: DesignTheme) {
  if (typeof document === "undefined") {
    return
  }

  document.documentElement.setAttribute(DATA_ATTRIBUTE, theme)
}

const DesignThemeContext = createContext<DesignThemeContextValue | undefined>(undefined)

export function DesignThemeProvider({ children }: { children: ReactNode }) {
  const [designTheme, setDesignTheme] = useState<DesignTheme>(() => {
    const storedTheme = getStoredDesignTheme()
    applyDesignTheme(storedTheme)
    return storedTheme
  })

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, designTheme)
    }

    applyDesignTheme(designTheme)
  }, [designTheme])

  const value = useMemo(
    () => ({
      designTheme,
      setDesignTheme
    }),
    [designTheme]
  )

  return <DesignThemeContext.Provider value={value}>{children}</DesignThemeContext.Provider>
}

export function useDesignTheme() {
  const context = useContext(DesignThemeContext)
  if (!context) {
    throw new Error("useDesignTheme must be used within a DesignThemeProvider")
  }

  return context
}
