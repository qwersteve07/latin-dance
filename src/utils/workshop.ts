import dayjs from "dayjs";
import { WorkshopContent } from "@/types/content";

/** 過了結束日（沒填就是開始日）才算結束，從 banner 消失 */
export const isUpcomingWorkshop = (ws: Pick<WorkshopContent, "date" | "endDate">) =>
    !dayjs(ws.endDate || ws.date).isBefore(dayjs(), "day");

export const workshopDateRange = (ws: Pick<WorkshopContent, "date" | "endDate">) =>
    ws.endDate && ws.endDate !== ws.date ? `${ws.date} ~ ${ws.endDate}` : ws.date;
