import { hydrate } from "preact";
import type { PublicPageData } from "./data";
import { PublicForm } from "./public-form";

/** Browser entry of the public form page: hydrates the server-rendered markup with Preact. */
const dataElement = document.getElementById("fl-data");
const root = document.getElementById("fl-app");
if (dataElement?.textContent && root) {
  const data = JSON.parse(dataElement.textContent) as PublicPageData;
  hydrate(<PublicForm {...data} />, root);
  // Lets tests (and embed hosts) know the form is interactive.
  document.documentElement.dataset.hydrated = "true";
}
