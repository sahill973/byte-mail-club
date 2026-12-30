import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./globals.css";
import "./product-photos.css";
import "./mail-showcase.css";
import "./checkout.css";
import "./admin.css";
import "./experience.css";

createRoot(document.getElementById("root")!).render(<App />);
