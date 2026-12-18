import { CalendarView } from "@/components/calendar-view"

// 日期标签在客户端挂载后生成，不参与 instant 导航校验
export const instant = false

export default function CalendarPage() {
  return <CalendarView />
}
