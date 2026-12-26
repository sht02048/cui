import "@cuikit/registry/theme.css";
import "@cuikit/registry/a2ui-bridge.css";
import "@cuikit/registry/approval.css";
import "./layout.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app.js";

const container = document.getElementById("root");
if (container === null) {
  throw new Error("index.html has no #root element.");
}
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
