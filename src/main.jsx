import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { startI18n } from "./lib/i18n";

startI18n();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
