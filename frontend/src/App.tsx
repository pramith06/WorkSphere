import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { WorkspaceDataProvider } from "./context/WorkspaceDataContext";
import { AppRouter } from "./routes/AppRouter";

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WorkspaceDataProvider>
          <BrowserRouter>
            <AppRouter />
          </BrowserRouter>
        </WorkspaceDataProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
