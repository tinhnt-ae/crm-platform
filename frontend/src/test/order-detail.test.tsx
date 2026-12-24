import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { OrderDetail } from "@/components/organisms/orders/order-detail";
import type { Order } from "@/lib/api/orders";

const order = (externalRef?: string | null): Order => ({
  id: "o1",
  workspaceId: "w1",
  number: 1001,
  customerId: "c1",
  customerName: "Globex",
  externalRef,
  status: "DRAFT",
  itemCount: 0,
  total: 0,
  items: [],
  createdAt: "2026-12-12T10:00:00Z",
  updatedAt: "2026-12-12T10:00:00Z",
});

const show = (value: Order) =>
  render(
    <OrderDetail
      workspaceId="w1"
      order={value}
      writable={false}
      onChanged={vi.fn()}
      onEdit={vi.fn()}
      onUnauthorized={vi.fn()}
    />,
  );

describe("OrderDetail external reference (TC-12)", () => {
  it("shows the reference when the order has one", () => {
    show(order("paperora:co-dau:3f9a1c2e"));
    expect(screen.getByText("External reference").tagName).toBe("DT");
    expect(screen.getByText("paperora:co-dau:3f9a1c2e").tagName).toBe("DD");
  });

  it.each([null, undefined])("shows no line when it is %s", (value) => {
    show(order(value));
    expect(screen.getByText("Customer")).toBeInTheDocument();
    expect(screen.queryByText("External reference")).not.toBeInTheDocument();
  });
});
