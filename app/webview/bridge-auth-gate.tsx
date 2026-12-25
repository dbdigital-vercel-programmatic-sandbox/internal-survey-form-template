"use client"

import { useEffect, useState, type ReactNode } from "react"

import { useWebviewContext } from "@/bridge"
import { setBridgeAuthToken } from "@/lib/bridge-fetch"

/**
 * Loads the bridge auth token before mounting webview children so every
 * `bridgeFetch` call has `Authorization` / `at` headers ready.
 */
export function BridgeAuthGate({ children }: { children: ReactNode }) {
  const { getAppUserData } = useWebviewContext()
  const isDevelopment = process.env.NODE_ENV === "development"
  const [ready, setReady] = useState(isDevelopment)

  useEffect(() => {
    // Local development renders immediately without loading a bridge token.
    if (isDevelopment) return

    let cancelled = false
    const timeout = window.setTimeout(() => {
      if (cancelled) return
      setBridgeAuthToken(null)
      setReady(true)
    }, 3000)

    getAppUserData()
      .then((data) => {
        if (cancelled) return
        window.clearTimeout(timeout)
        setBridgeAuthToken(
          typeof data?.auth_token === "string" ? data.auth_token : null
        )
        setReady(true)
      })
      .catch(() => {
        if (cancelled) return
        window.clearTimeout(timeout)
        setBridgeAuthToken(null)
        setReady(true)
      })

    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [getAppUserData, isDevelopment])

  if (!ready) return null
  return <>{children}</>
}
