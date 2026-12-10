import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SkinPicker } from "../SkinPicker";

const prefs = vi.hoisted(() => ({
  themePreset: "default" as string,
  setThemePreset: vi.fn(),
}));

vi.mock("@/stores/preferences/preferences-provider", () => ({
  usePreferencesStore: (selector: (state: typeof prefs) => unknown) =>
    selector(prefs),
}));

describe("SkinPicker", () => {
  beforeEach(() => {
    prefs.themePreset = "default";
    prefs.setThemePreset.mockClear();
  });

  it("offers Default and Pixel only", () => {
    render(<SkinPicker />);
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(2);
    expect(screen.getByRole("radio", { name: "Default" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Pixel" })).toBeInTheDocument();
  });

  it("checks the stored skin", () => {
    prefs.themePreset = "pixel";
    render(<SkinPicker />);
    expect(screen.getByRole("radio", { name: "Pixel" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Default" })).not.toBeChecked();
  });

  it("saves the chosen skin", () => {
    render(<SkinPicker />);
    fireEvent.click(screen.getByRole("radio", { name: "Pixel" }));
    expect(prefs.setThemePreset).toHaveBeenCalledTimes(1);
    expect(prefs.setThemePreset).toHaveBeenCalledWith("pixel");
  });

  it("says Pixel is light only", () => {
    render(<SkinPicker />);
    expect(
      screen.getByText("Light mode only. Dark mode uses Default."),
    ).toBeInTheDocument();
  });

  it("checks nothing for a skin it does not list", () => {
    prefs.themePreset = "brutalist";
    render(<SkinPicker />);
    for (const radio of screen.getAllByRole("radio")) {
      expect(radio).not.toBeChecked();
    }
  });

  it("previews each skin in its own colours", () => {
    render(<SkinPicker />);
    const card = (name: string) =>
      screen.getByRole("radio", { name }).closest("label");
    expect(card("Pixel")?.querySelector(".theme-preview-pixel")).toBeTruthy();
    expect(card("Default")?.querySelector(".theme-preview-light")).toBeTruthy();
  });
});
