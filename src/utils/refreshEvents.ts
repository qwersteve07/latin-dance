import { mutate } from "swr";

export function refreshEventLists() {
  return mutate((key) => typeof key === "string" && key.startsWith("/social-dance/events?"));
}
