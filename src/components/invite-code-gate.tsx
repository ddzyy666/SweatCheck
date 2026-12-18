"use client"

import { useState, type FormEvent } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useUIStore } from "@/lib/store"
import { useMounted } from "@/lib/use-mounted"

export function InviteCodeGate({ children }: { children: React.ReactNode }) {
  const mounted = useMounted()
  const [draft, setDraft] = useState("")
  const inviteCode = useUIStore((state) => state.inviteCode)
  const setInviteCode = useUIStore((state) => state.setInviteCode)

  if (!mounted) {
    return null
  }

  if (inviteCode) {
    return <>{children}</>
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed) return
    setInviteCode(trimmed)
  }

  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>进入 SweatCheck</DialogTitle>
            <DialogDescription>
              这是私密试用版，请输入朋友给你的邀请码。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="invite-code" className="sr-only">
              邀请码
            </Label>
            <Input
              id="invite-code"
              placeholder="邀请码"
              autoComplete="off"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </div>
          <Button type="submit" disabled={!draft.trim()} className="w-full">
            进入
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
