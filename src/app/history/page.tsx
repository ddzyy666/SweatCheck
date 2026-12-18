import { Inbox } from "lucide-react"

import { PageShell } from "@/components/page-shell"

// 页面内容要等邀请码门禁 hydration 后才渲染，不参与 instant 导航校验
export const instant = false

export default function HistoryPage() {
  return (
    <PageShell title="历史计划">
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
        <Inbox className="size-10 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">
          你还没有完成过训练计划。
        </p>
        <p className="text-xs text-muted-foreground">
          完成一周训练后，计划会自动归档到这里。
        </p>
      </div>
    </PageShell>
  )
}
