import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SidebarHoverPad } from "../sidebar-hover-pad";

function placeAt(element: Element, top: number, height = 32) {
  element.getBoundingClientRect = () => new DOMRect(0, top, 200, height);
}

function renderNav() {
  const { container } = render(
    <SidebarHoverPad>
      <div data-testid="heading">Explore</div>
      <div data-sidebar="menu-item">
        <button data-route="/connect">Connect</button>
      </div>
      <div data-sidebar="menu-item">
        <button data-route="/playground">Playground</button>
      </div>
      <div data-sidebar="menu-item">
        <button aria-disabled>Skills</button>
      </div>
    </SidebarHoverPad>,
  );
  const area = container.firstElementChild!;
  const connect = screen.getByText("Connect");
  const playground = screen.getByText("Playground");
  placeAt(area, 100);
  placeAt(connect, 120);
  placeAt(playground, 154);
  const pad = () =>
    container.querySelector<HTMLElement>('[data-slot="sidebar-hover-pad"]')!;
  return { area, connect, playground, pad };
}

const mouse = { pointerType: "mouse" };

describe("SidebarHoverPad", () => {
  it("stays hidden until a row is hovered", () => {
    const { pad } = renderNav();
    expect(pad()).toHaveAttribute("data-state", "hidden");
  });

  it("appears in place on the first row, then slides to the next", () => {
    const { connect, playground, pad } = renderNav();

    fireEvent.pointerOver(connect, mouse);
    expect(pad()).toHaveAttribute("data-state", "placed");
    expect(pad().style.transform).toBe("translateY(20px)");
    expect(pad().style.height).toBe("32px");

    fireEvent.pointerOver(playground, mouse);
    expect(pad()).toHaveAttribute("data-state", "sliding");
    expect(pad().style.transform).toBe("translateY(54px)");
  });

  it("keeps its row while the pointer crosses a gap or heading", () => {
    const { connect, pad } = renderNav();
    fireEvent.pointerOver(connect, mouse);
    fireEvent.pointerOver(screen.getByTestId("heading"), mouse);
    expect(pad().style.transform).toBe("translateY(20px)");
    expect(pad()).not.toHaveAttribute("data-state", "hidden");
  });

  it("hides over a disabled row and when the pointer leaves", () => {
    const { area, connect, playground, pad } = renderNav();
    fireEvent.pointerOver(connect, mouse);
    fireEvent.pointerOver(screen.getByText("Skills"), mouse);
    expect(pad()).toHaveAttribute("data-state", "hidden");

    fireEvent.pointerOver(playground, mouse);
    expect(pad()).toHaveAttribute("data-state", "placed");
    fireEvent.pointerLeave(area, mouse);
    expect(pad()).toHaveAttribute("data-state", "hidden");
  });

  it("ignores touch, which has no hover", () => {
    const { connect, pad } = renderNav();
    fireEvent.pointerOver(connect, { pointerType: "touch" });
    expect(pad()).toHaveAttribute("data-state", "hidden");
  });

  it("follows a row that moved under a still pointer", () => {
    const { connect, pad } = renderNav();
    fireEvent.pointerOver(connect, mouse);
    placeAt(connect, 108);
    fireEvent.pointerMove(connect, mouse);
    expect(pad().style.transform).toBe("translateY(8px)");
  });
});
