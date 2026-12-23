"use client"

import { WebviewProvider } from "@/bridge"

import { BridgeAuthGate } from "./bridge-auth-gate"

export function WebviewClientProvider({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <WebviewProvider>
      <BridgeAuthGate>{children}</BridgeAuthGate>
    </WebviewProvider>
  )
}
