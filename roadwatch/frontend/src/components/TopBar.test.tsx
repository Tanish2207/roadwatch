import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { jsonResponse, stubFetch } from "../test/mockApi";
import { TopBar } from "./TopBar";

afterEach(() => vi.unstubAllGlobals());

it.each([
  { downloading: false, role: "alert", hint: "ROADWATCH_MODEL_PATH must point to an existing .pt file." },
  { downloading: true, role: "status", hint: "Downloading the default YOLO checkpoint." },
])("shows the model setup message as $role", async ({ downloading, role, hint }) => {
  stubFetch((url) => {
    if (url === "/api/health") {
      return jsonResponse({ status: "ok", model: { ready: false, downloading, hint } });
    }
    return jsonResponse({ items: [] });
  });

  render(<TopBar onMenuToggle={() => {}} menuOpen={false} />);

  expect(await screen.findByRole(role)).toHaveTextContent(hint);
});
