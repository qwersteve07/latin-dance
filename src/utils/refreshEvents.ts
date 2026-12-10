import { mutate } from "swr";

/** 新增、編輯、刪除舞會後，讓所有已載入月份的活動清單立刻重抓 */
export function refreshEventLists() {
  return mutate((key) => typeof key === "string" && key.startsWith("/social-dance/events?"));
}
