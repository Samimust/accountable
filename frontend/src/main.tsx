import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import SignIn from "./pages/SignIn";
import { AuthProvider, useAuth } from "./lib/auth";
import "./brand.css";
import "./app.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false, staleTime: 0 },
  },
});

// The sign-in gate: nothing but the sign-in screen until a session exists.
// While the initial session lookup is still settling we render nothing, so a
// signed-in user never sees a flash of the sign-in screen on reload.
function AuthGate() {
  const { user, loading } = useAuth();
  if (loading) {
    return null;
  }
  return user ? <App /> : <SignIn />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AuthGate />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
