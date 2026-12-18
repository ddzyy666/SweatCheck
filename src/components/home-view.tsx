"use client"

import Link from "next/link"

import { PageShell } from "@/components/page-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

export function HomeView() {
  return (
    <PageShell title="SweatCheck">
      <Card className="mt-6">
        <CardContent className="flex flex-col items-center gap-4 px-6 py-6 text-center">
          <h2 className="text-2xl font-semibold tracking-tight">
            还没有训练计划
          </h2>
          <p className="text-sm text-muted-foreground">
            告诉我你的目标和条件，几秒钟给你排好一周。
          </p>
          <Button size="lg" asChild className="mt-2 w-full">
            <Link href="/new">生成我的第一份训练计划</Link>
          </Button>
        </CardContent>
      </Card>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        所有数据只保存在你的浏览器中。
      </p>
    </PageShell>
  )
}
