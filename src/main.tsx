import { createRoot } from "react-dom/client";
import App from "./App";
import { MonitoringProvider } from "./hooks/useMonitoring";
createRoot(document.getElementById("root")!).render(
  <MonitoringProvider>
    <App />
  </MonitoringProvider>,
);
