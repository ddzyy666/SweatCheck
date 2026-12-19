import { HistoryView } from "@/components/history-view"

// 归档列表在客户端挂载后读取 IndexedDB，不参与 instant 导航校验
export const instant = false

export default function HistoryPage() {
  return <HistoryView />
}
