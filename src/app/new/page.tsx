import { PageShell } from "@/components/page-shell"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

// 页面内容要等邀请码门禁 hydration 后才渲染，不参与 instant 导航校验
export const instant = false

export default function NewPlanPage() {
  return (
    <PageShell title="生成训练计划">
      <Card className="mt-2">
        <CardHeader>
          <CardTitle>训练条件</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            训练条件表单即将上线
          </p>
        </CardContent>
      </Card>
      <Button disabled className="mt-4 w-full">
        生成（即将上线）
      </Button>
    </PageShell>
  )
}
