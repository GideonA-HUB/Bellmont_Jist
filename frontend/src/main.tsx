import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { installDomGuard } from "./i18n/domGuard";
import { initTranslation } from "./i18n/translate";
import "./index.css";

installDomGuard();
initTranslation();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
