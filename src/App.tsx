import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Index from "./pages/Index";
import Admin from "./pages/Admin";
import Checkout from "./pages/Checkout";
import { Effects } from "./components/Experience";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Effects />
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/our-story" element={<Index />} />
          <Route path="/this-months-mail" element={<Index />} />
          <Route path="/missed-a-letter" element={<Index />} />
          <Route path="/help-desk" element={<Index />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/confirmation" element={<Navigate to="/checkout" replace />} />
          <Route path="/admin/*" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
