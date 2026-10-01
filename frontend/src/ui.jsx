import { createContext, useContext, useState, useCallback } from 'react'

const UIContext = createContext(null)

export function UIProvider({ children }) {
  const [searchOpen, setSearchOpen] = useState(false)
  const [shareDoc, setShareDoc] = useState(null)
  const [toast, setToast] = useState(null)

  const notify = useCallback((message) => {
    setToast({ message, id: Date.now() })
    window.clearTimeout(window.__docvaultToast)
    window.__docvaultToast = window.setTimeout(() => setToast(null), 2600)
  }, [])

  const openShare = useCallback((doc) => {
    setShareDoc(
      doc || {
        name: 'Passport — Aryan Vaishnani',
        meta: 'JPG · 3.1 MB · Identity',
        type: 'jpg',
      },
    )
  }, [])

  const value = {
    searchOpen,
    openSearch: () => setSearchOpen(true),
    closeSearch: () => setSearchOpen(false),
    shareDoc,
    openShare,
    closeShare: () => setShareDoc(null),
    toast,
    notify,
  }

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>
}

export function useUI() {
  return useContext(UIContext)
}
