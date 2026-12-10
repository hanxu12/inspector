// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogTitle,
} from "../components/alert-dialog";
import { Button } from "../components/button";

const css = readFileSync(
  resolve(import.meta.dirname, "../themes/pixel-shapes.css"),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");

afterEach(cleanup);

/** Selectors that repaint a button in a given state, without that state. */
function repaints(state: ":hover" | ":active" | ":disabled"): string[] {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selector, body]) => {
      return (
        selector.includes("data-button-variant") &&
        selector.trim().endsWith(state) &&
        !selector.includes("chat-composer") &&
        !selector.includes("app-header") &&
        /background-color|box-shadow/.test(body)
      );
    })
    .map(([, selector]) => selector.trim().slice(0, -state.length));
}

const isRepainted = (element: Element, state: Parameters<typeof repaints>[0]) =>
  repaints(state).some((selector) => element.matches(selector));

describe("Pixel button states", () => {
  it("repaints the standard buttons", () => {
    render(
      <>
        <Button>Save</Button>
        <Button variant="outline">Cancel</Button>
      </>,
    );
    for (const state of [":hover", ":active", ":disabled"] as const) {
      expect(isRepainted(screen.getByText("Save"), state), state).toBe(true);
    }
    expect(isRepainted(screen.getByText("Cancel"), ":hover")).toBe(true);
  });

  it("leaves a button that brings its own fill alone", () => {
    render(
      <>
        <Button className="bg-destructive/50 hover:bg-destructive/50">
          Delete
        </Button>
        <Button
          variant="secondary"
          className="bg-foreground text-background hover:bg-foreground/90"
        >
          Change photo
        </Button>
        <Button variant="outline" className="hover:bg-destructive/10">
          Remove
        </Button>
      </>,
    );
    for (const name of ["Delete", "Change photo", "Remove"]) {
      for (const state of [":hover", ":active", ":disabled"] as const) {
        expect(
          isRepainted(screen.getByText(name), state),
          `${name} ${state}`,
        ).toBe(false);
      }
    }
  });

  it("treats confirmation dialog buttons like any other", () => {
    render(
      <AlertDialog open>
        <AlertDialogContent>
          <AlertDialogTitle>Clear chat?</AlertDialogTitle>
          <AlertDialogCancel>Keep</AlertDialogCancel>
          <AlertDialogAction>Clear</AlertDialogAction>
          <AlertDialogAction className="bg-destructive hover:bg-destructive/90">
            Delete
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>,
    );
    expect(isRepainted(screen.getByText("Clear"), ":hover")).toBe(true);
    expect(isRepainted(screen.getByText("Keep"), ":hover")).toBe(true);
    expect(isRepainted(screen.getByText("Delete"), ":hover")).toBe(false);
  });
});
