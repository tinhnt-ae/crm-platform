import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Calendar } from "@/components/atoms/calendar";
import { DateField } from "@/components/molecules/date-field";

describe("Calendar", () => {
  it("shows the month of the value with 44 px day buttons and marks the selection", () => {
    render(
      <Calendar value="2027-01-15" today="2026-12-14" onChange={vi.fn()} />,
    );
    expect(screen.getByText("January 2027")).toBeInTheDocument();
    const day = screen.getByRole("gridcell", {
      name: "Friday, January 15, 2027",
    });
    expect(day).toHaveAttribute("aria-selected", "true");
    expect(day).toHaveClass("size-11");
    expect(screen.getAllByRole("gridcell")).toHaveLength(42);
  });

  it("marks today and starts on today's month without a value", () => {
    render(<Calendar value="" today="2026-12-14" onChange={vi.fn()} />);
    expect(screen.getByText("December 2026")).toBeInTheDocument();
    expect(
      screen.getByRole("gridcell", { name: "Monday, December 14, 2026" }),
    ).toHaveAttribute("aria-current", "date");
  });

  it("picks a day and pages between months", () => {
    const onChange = vi.fn();
    render(<Calendar value="" today="2026-12-14" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByText("January 2027")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.getByText("November 2026")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("gridcell", { name: "Sunday, November 15, 2026" }),
    );
    expect(onChange).toHaveBeenCalledWith("2026-11-15");
  });

  it("moves the focus with the arrow keys across month ends", async () => {
    render(
      <Calendar value="2026-12-31" today="2026-12-14" onChange={vi.fn()} />,
    );
    const start = screen.getByRole("gridcell", {
      name: "Thursday, December 31, 2026",
    });
    start.focus();
    fireEvent.keyDown(start, { key: "ArrowRight" });
    expect(await screen.findByText("January 2027")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole("gridcell", { name: "Friday, January 1, 2027" }),
      ).toHaveFocus(),
    );
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    await waitFor(() =>
      expect(
        screen.getByRole("gridcell", { name: "Friday, January 8, 2027" }),
      ).toHaveFocus(),
    );
  });
});

describe("DateField", () => {
  it("opens the calendar from a large button, picks a date and closes", async () => {
    const onChange = vi.fn();
    render(
      <DateField id="d" label="Expected close" value="" onChange={onChange} />,
    );
    const trigger = screen.getByRole("button", {
      name: "Expected close: No date",
    });
    expect(trigger).toHaveClass("h-11");
    fireEvent.click(trigger);
    const grid = await screen.findByRole("grid");
    fireEvent.click(within(grid).getAllByRole("gridcell")[20]);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("shows the chosen date and clears it", () => {
    const onChange = vi.fn();
    render(
      <DateField
        id="d"
        label="Expected close"
        value="2027-01-15"
        onChange={onChange}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Expected close: Jan 15, 2027" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Clear expected close" }),
    );
    expect(onChange).toHaveBeenCalledWith("");
  });
});
