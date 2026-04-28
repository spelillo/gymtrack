import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { installRelativeUrlFetchShim } from "./lib/runtime-config";

installRelativeUrlFetchShim();

createRoot(document.getElementById("root")!).render(<App />);
