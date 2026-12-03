import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";
import "./fonts/fonts";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/controls.css";
import "./styles/screens.css";
import "./styles/bar.css";
import "./styles/verdict.css";
import "./styles/specimen.css";
import "./styles/hunt.css";
import "./styles/plain.css";
import "./styles/bestiary.css";
import "./styles/motion.css";

const container = document.getElementById("root");
if (container === null) {
  throw new Error("Missing #root element");
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
