// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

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
    expect(screen.getByRole("radio", { name: "Tentative" }).checked).toBe(true);
  });

  it("keeps an existing event's saved status", () => {
    const event = { id: "e1", name: "Mixer", category: "mixer", host: "Pike", startDate: "2026-09-03", endDate: "2026-09-03", status: "confirmed", actualSpend: [] };
    render(<EventForm {...props} event={event} />);
    expect(screen.getByRole("radio", { name: "Confirmed" }).checked).toBe(true);
  });
});

describe("EventForm actual spend", () => {
  const event = { id: "e1", name: "Mixer", category: "mixer", host: "Pike", startDate: "2026-09-03", endDate: "2026-09-03", status: "tentative", expectedSpendCents: 50000, actualSpend: [{ id: "a", name: "DJ", amountCents: 15000 }] };

  it("totals the line items as they are typed and compares them to expected", () => {
    render(<EventForm {...props} event={event} />);
    expect(screen.getByTestId("spent-total").textContent).toBe("Spent $150.00 · $350.00 under expected");
    fireEvent.change(screen.getByLabelText("Line item amount"), { target: { value: "620.50" } });
    expect(screen.getByTestId("spent-total").textContent).toBe("Spent $620.50 · $120.50 over expected");
  });
});

describe("EventForm dates", () => {
  const event = { id: "e1", name: "Retreat", category: "mixer", host: "Pike", startDate: "2026-09-03", endDate: "2026-09-05", status: "tentative", actualSpend: [] };
  const moveStart = (value) => fireEvent.change(screen.getByLabelText("Start date"), { target: { value } });

  it("moves the end date with the start date, keeping the length", () => {
    render(<EventForm {...props} event={event} />);
    moveStart("2026-09-10");
    expect(screen.getByLabelText("End date").value).toBe("2026-09-12");
    moveStart("2026-08-30");
    expect(screen.getByLabelText("End date").value).toBe("2026-09-01");
  });

  it("ignores a year that is still being typed", () => {
    render(<EventForm {...props} event={event} />);
    moveStart("0002-09-03");
    moveStart("2027-09-03");
    expect(screen.getByLabelText("End date").value).toBe("2027-09-05");
  });
});

describe("EventForm host", () => {
  it("still submits this org as host when the Host box is not shown", () => {
    const { container } = render(<EventForm {...props} />);
    expect(screen.queryByLabelText("Host")).toBeNull();
    expect(new FormData(container.querySelector("form")).get("host")).toBe("Pike");
  });
});
