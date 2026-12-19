import { NewPlanView } from "@/components/new-plan-view"

// 表单与预览都在客户端挂载后渲染，不参与 instant 导航校验
export const instant = false

export default function NewPlanPage() {
  return <NewPlanView />
}
