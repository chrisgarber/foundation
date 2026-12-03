import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./i18n";
import { App } from "./App";
import { Auth } from "./auth";

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Auth>
      <App />
    </Auth>
  </BrowserRouter>,
);
