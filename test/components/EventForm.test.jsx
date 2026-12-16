// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

vi.mock("@/lib/actions", () => ({ saveEventAction: vi.fn(), deleteEventAction: vi.fn() }));
vi.mock("@/components/DrinkCalculator", () => ({ DrinkCalculator: () => null }));

const { EventForm } = await import("@/components/EventForm");

const props = {
  semesterId: "s1",
  chapterName: "Pike",
  defaultDate: "2026-09-03",
  maxBudgetCents: null,
  otherEventsExpectedCents: 0,
  categories: [{ id: "mixer", label: "Mixer", color: "#123456" }],
  categorySpendStats: {},
  drinkPresets: [],
  drinkItemGroups: [],
  onClose: () => {},
};

afterEach(cleanup);

describe("EventForm status", () => {
  it("starts a new event on Tentative", () => {
    render(<EventForm {...props} />);
    expect(screen.getByLabelText("Status").value).toBe("tentative");
  });

  it("keeps an existing event's saved status", () => {
    const event = { id: "e1", name: "Mixer", category: "mixer", host: "Pike", startDate: "2026-09-03", endDate: "2026-09-03", status: "confirmed", actualSpend: [] };
    render(<EventForm {...props} event={event} />);
    expect(screen.getByLabelText("Status").value).toBe("confirmed");
  });
});
