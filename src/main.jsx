import "./firebase/firebaseConfig";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./App.css";
import "./styles/theme.css";
import "./styles/premium.css";
import "./styles/light.css";
import { applyColorMode } from "./utils/colorMode";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";

// Light or dark look before the first paint.
applyColorMode();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>
);