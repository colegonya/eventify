// A tint with a solid dot, the way the calendar marks events. Fixed red,
// amber and green, not the brand colors: a chapter's palette might hold
// nothing that reads as "in progress".
export const CONTACT_STATUS_STYLES = {
  "Not Reached Out": { row: "bg-red-50 text-red-900 hover:bg-red-100", dot: "bg-red-600" },
  "Reached Out": { row: "bg-amber-50 text-amber-900 hover:bg-amber-100", dot: "bg-amber-500" },
  "Responded/Meeting Set": { row: "bg-green-50 text-green-900 hover:bg-green-100", dot: "bg-green-600" },
};
