
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App.jsx";
import "./index.css";

import { AuthProvider } from "./context/AuthContext.jsx";
import { applyStudentTheme } from "./theme.js";

import SystemProvider from "./system/SystemProvider.jsx";

// Apply saved appearance before rendering.
applyStudentTheme();

ReactDOM.createRoot(
  document.getElementById("root")
).render(
  <React.StrictMode>
    <SystemProvider>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </SystemProvider>
  </React.StrictMode>
);
