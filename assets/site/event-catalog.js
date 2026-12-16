import { firstKey } from "./event-dates.js";
import * as topics from "../event-topics.js";

export function createEventCatalog(events, tags) {
  const { tagsOf, groupOf } = topics;
  const sortedEvents = events.map(event => ({ event, date: firstKey(event) }))
    .sort((a, b) => a.date.localeCompare(b.date) || Number(a.event.code) - Number(b.event.code))
    .map(({ event }) => event);
  const byCode = Object.fromEntries(sortedEvents.map(event => [event.code, event]));
  const eventNumbers = new Map(sortedEvents.map((event, index) => [event.code, index + 1]));

  const tagCounts = new Map(tags.map(tag => [tag, 0]));
  for (const event of sortedEvents) {
    for (const tag of new Set(tagsOf(event))) {
      if (tagCounts.has(tag)) tagCounts.set(tag, tagCounts.get(tag) + 1);
    }
  }
  const rankedTags = [...tags].sort((a, b) => tagCounts.get(b) - tagCounts.get(a));
  const tagClass = tag => `t-tone-${Math.max(0, groupOf(tag))}`;
  const tagsText = event => tagsOf(event).join("／");
  const personaOf = codes => topics.personaOf(codes.map(code => byCode[code]).filter(Boolean));
  return { events: sortedEvents, byCode, eventNumbers, tagsOf, tagCounts, rankedTags, tagClass, tagsText, personaOf };
}
