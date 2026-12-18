"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Calendar, History, Home } from "lucide-react"

const NAV_ITEMS = [
  { href: "/", label: "首页", icon: Home },
  { href: "/calendar", label: "日历", icon: Calendar },
  { href: "/history", label: "历史", icon: History },
] as const

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="主导航"
      className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-md border-t border-border bg-background/85 backdrop-blur-md"
    >
      <div className="flex h-14 items-center justify-around">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/"
              ? pathname === "/"
              : pathname === href || pathname.startsWith(`${href}/`)

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-xs transition-colors ${
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-5" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
