import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { CustomerField } from "@/components/molecules/customer-field";
import { typeCustomer } from "./customer-picker";
import type { CustomerChoice, CustomerMatches } from "@/lib/api/contacts";

const lan = { id: "1", name: "Lan", archived: false, detail: "lan@a.test" };
const minh = { id: "2", name: "Minh", archived: false };

function Field({
  search,
  required,
  initial = null,
}: {
  search: (text: string) => Promise<CustomerMatches | null>;
  required?: boolean;
  initial?: CustomerChoice | null;
}) {
  const [customer, setCustomer] = useState(initial);
  return (
    <>
      <CustomerField
        id="c"
        required={required}
        value={customer}
        search={search}
        onValue={setCustomer}
      />
      <output>{customer?.id ?? "none"}</output>
    </>
  );
}

const input = () => screen.getByLabelText("Customer");

describe("CustomerField", () => {
  it("shows the first customers when opened, and says when there are more", async () => {
    const search = vi.fn(async () => ({ choices: [lan, minh], more: true }));
    render(<Field search={search} />);
    expect(search).not.toHaveBeenCalled();
    fireEvent.mouseDown(input());
    expect(await screen.findByRole("option", { name: /Lan/ })).toBeVisible();
    expect(screen.getByText("lan@a.test")).toBeVisible();
    expect(screen.getByText("Type to find more customers")).toBeVisible();
    expect(search).toHaveBeenCalledWith("");
  });

  it("searches once for what was typed and keeps the choice", async () => {
    const search = vi.fn(async () => ({ choices: [minh], more: false }));
    render(<Field search={search} />);
    for (const value of ["m", "mi", "min"]) typeCustomer(input(), value);
    fireEvent.click(await screen.findByRole("option", { name: "Minh" }));
    expect(search.mock.calls).toEqual([["min"]]);
    expect(input()).toHaveValue("Minh");
    expect(document.querySelector("output")).toHaveTextContent("2");
  });

  it("says when nothing matches and when the customers cannot be read", async () => {
    const search = vi
      .fn<(text: string) => Promise<CustomerMatches | null>>()
      .mockResolvedValueOnce({ choices: [], more: false })
      .mockResolvedValueOnce(null);
    render(<Field search={search} />);
    typeCustomer(input(), "x");
    expect(await screen.findByText("No customer found")).toBeVisible();
    typeCustomer(input(), "xy");
    expect(
      await screen.findByText(/Could not load the customers/),
    ).toBeVisible();
  });

  it("keeps the customer when Escape is pressed with the list closed", () => {
    const search = async () => ({ choices: [lan], more: false });
    render(<Field search={search} initial={lan} required />);
    fireEvent.keyDown(input(), { key: "Escape" });
    expect(input()).toHaveValue("Lan");
    expect(document.querySelector("output")).toHaveTextContent("1");
  });

  it("clears a customer that is not required, and offers no clear button otherwise", async () => {
    const search = async () => ({ choices: [lan], more: false });
    const { unmount } = render(<Field search={search} initial={lan} />);
    fireEvent.click(screen.getByRole("button", { name: "Clear customer" }));
    await waitFor(() =>
      expect(document.querySelector("output")).toHaveTextContent("none"),
    );
    unmount();
    render(<Field search={search} initial={lan} required />);
    expect(
      screen.queryByRole("button", { name: "Clear customer" }),
    ).not.toBeInTheDocument();
    expect(input()).toHaveAttribute("aria-required", "true");
  });
});
