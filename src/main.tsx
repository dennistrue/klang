import { createRoot } from "react-dom/client";
import App from "./App";
import { AppUpdate } from "./components/AppUpdate";
import { MonitoringProvider } from "./hooks/useMonitoring";
createRoot(document.getElementById("root")!).render(
  <MonitoringProvider>
    <App />
    <AppUpdate />
  </MonitoringProvider>,
);
