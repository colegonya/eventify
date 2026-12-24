// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

vi.mock("@/lib/actions", () => ({ saveEventAction: vi.fn(), deleteEventAction: vi.fn() }));
vi.mock("@/components/DrinkCalculator", () => ({ DrinkCalculator: () => null }));

const { EventForm } = await import("@/components/EventForm");
const { duplicateDraft } = await import("@/lib/duplicateEvent");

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

describe("EventForm revenue", () => {
  const categories = [...props.categories, { id: "philo", label: "Philanthropy", color: "#123456", netsRevenue: true }];
  const event = { id: "e1", name: "Cookout", category: "philo", host: "Pike", startDate: "2026-09-03", endDate: "2026-09-03", status: "tentative", revenueCents: 50000, actualRevenueCents: 42000, actualSpend: [] };
  const pick = (category) => fireEvent.change(screen.getByLabelText("Category"), { target: { value: category } });

  it("offers the revenue boxes only in a category that counts revenue", () => {
    render(<EventForm {...props} categories={categories} />);
    expect(screen.queryByLabelText(/^Revenue/)).toBeNull();
    expect(screen.getByRole("button", { name: /^Co-host share Show/ })).toBeTruthy();
    pick("philo");
    expect(screen.getAllByLabelText(/^Revenue/)).toHaveLength(2);
  });

  it("still submits saved revenue from a category that doesn't count it, and says so", () => {
    const { container } = render(<EventForm {...props} categories={categories} event={{ ...event, category: "mixer" }} />);
    const data = new FormData(container.querySelector("form"));
    expect(data.getAll("revenue")).toEqual(["500.00"]);
    expect(data.getAll("actualRevenue")).toEqual(["420.00"]);
    expect(screen.getByText(/\$500\.00 expected and \$420\.00 collected\s+saved here is kept/)).toBeTruthy();
    pick("philo");
    expect(screen.getAllByLabelText(/^Revenue/).map((box) => box.value)).toEqual(["500.00", "420.00"]);
  });
});

describe("EventForm duplicate", () => {
  const event = { id: "e1", name: "Retreat", category: "mixer", host: "Pike", startDate: "2026-09-03", endDate: "2026-09-05", status: "confirmed", expectedSpendCents: 50000, expectedSpendApproval: "approved", notes: "Bring tents", actualRevenueCents: 100, actualSpend: [{ id: "a", name: "DJ", amountCents: 15000 }] };
  const semesters = [
    { id: "s1", label: "Fall 2026", startDate: "2026-08-20", endDate: "2026-12-15" },
    { id: "s2", label: "Spring 2027", startDate: "2027-01-10", endDate: "2027-05-10" },
  ];
  const copy = () => render(<EventForm {...props} semesters={semesters} draft={duplicateDraft(event)} />);
  const submitted = (container) => new FormData(container.querySelector("form"));

  it("carries the plan over and leaves what happened behind", () => {
    const data = submitted(copy().container);
    expect(data.get("id")).toBeNull();
    expect(data.get("name")).toBe("Retreat");
    expect(data.get("notes")).toBe("Bring tents");
    expect(data.get("expectedSpend")).toBe("500.00");
    expect(data.get("status")).toBe("tentative");
    expect(data.get("startDate")).toBe("");
    expect(data.get("expectedSpendApproved")).toBeNull();
    expect(data.get("actualRevenue")).toBe("");
    expect(data.getAll("actualSpendAmount")).toEqual([]);
  });

  it("keeps the original's length and files the copy under the semester of its date", () => {
    const { container } = copy();
    const setStart = (value) => fireEvent.change(screen.getByLabelText("Start date"), { target: { value } });
    setStart("2027-02-05");
    expect(screen.getByLabelText("End date").value).toBe("2027-02-07");
    expect(submitted(container).get("semesterId")).toBe("s2");
    expect(screen.getByText(/This date is in Spring 2027/)).toBeTruthy();
    setStart("2026-10-01");
    expect(submitted(container).get("semesterId")).toBe("s1");
    setStart("2027-07-01");
    expect(submitted(container).get("semesterId")).toBe("s1");
    expect(screen.getByText(/outside Fall 2026/)).toBeTruthy();
  });

  it("asks before duplicating over unsaved edits", () => {
    const onDuplicate = vi.fn();
    render(<EventForm {...props} event={event} onDuplicate={onDuplicate} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Changed" } });
    fireEvent.click(screen.getByRole("button", { name: "Duplicate event" }));
    expect(onDuplicate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Discard and duplicate" }));
    expect(onDuplicate).toHaveBeenCalledWith(event);
  });
});
