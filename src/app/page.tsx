import { HomeView } from "@/components/home-view"

// 页面内容要等邀请码门禁 hydration 后才渲染，不参与 instant 导航校验
export const instant = false

export default function HomePage() {
  return <HomeView />
}
