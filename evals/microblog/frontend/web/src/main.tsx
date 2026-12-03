import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./i18n";
import { App } from "./App";
import { Auth } from "./auth";
import { Microblog } from "./microblog/Microblog";

const starter = /^\/starter(?:\/|$)/.test(window.location.pathname);
createRoot(document.getElementById("root")!).render(
  <BrowserRouter basename={starter ? "/starter" : "/"}>
    <Auth>{starter ? <App /> : <Microblog />}</Auth>
  </BrowserRouter>,
);
