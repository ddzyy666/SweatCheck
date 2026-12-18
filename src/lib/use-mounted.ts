import { useSyncExternalStore } from "react"

const emptySubscribe = () => () => {}

/** Returns false during SSR and the first hydration render, true afterwards. */
export function useMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
}
