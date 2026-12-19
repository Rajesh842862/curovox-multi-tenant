import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import RootLayout from "./Layouts/RootLayout";
import AlertProvider from "./context/AlertProvider";
import ThemeProvider from "./context/Theme/ThemeProvider";
import { SessionProvider } from "./context/SessionProvider";
import SessionWarning from "./components/SessionWarning";
import AntThemeProvider from "./context/Theme/AntThemeProvider";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PresenceBridge from "./components/PresenceBridge";
import { isCurrentSessionGeneration } from "./context/sessionLifecycle";
import { frontendEnvironment } from "./config/environment";
import "./index.css";
import "./style/management.css";

const base = frontendEnvironment.appBasePath;
const basename = base === "/" ? undefined : base.replace(/\/$/, "");
const queryClient = new QueryClient();
window.addEventListener("curovox:session-ended", (event) => {
  const generation = (event as CustomEvent<{ generation?: number }>).detail?.generation;
  if (generation === undefined || isCurrentSessionGeneration(generation)) queryClient.clear();
});

createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <AntThemeProvider>
      <QueryClientProvider client={queryClient}><SessionProvider>
        <PresenceBridge />
        <BrowserRouter basename={basename} >
          <AlertProvider>
            <SessionWarning />
            <RootLayout />
          </AlertProvider>
        </BrowserRouter>
      </SessionProvider></QueryClientProvider>
    </AntThemeProvider>
  </ThemeProvider>,
);
