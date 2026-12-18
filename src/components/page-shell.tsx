import { BottomNav } from "@/components/bottom-nav"

export function PageShell({
  title,
  children,
  showBottomNav = true,
}: {
  title: string
  children: React.ReactNode
  showBottomNav?: boolean
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center border-b border-border bg-background/85 px-4 backdrop-blur-md">
        <h1 className="text-lg font-semibold">{title}</h1>
      </header>
      <main className="flex-1 overflow-y-auto px-4 py-4 pb-14">
        {children}
      </main>
      {showBottomNav && <BottomNav />}
    </div>
  )
}
