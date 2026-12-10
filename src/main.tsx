import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { AppProviders } from "@/app/providers/app-providers";
import { AppRouter } from "@/app/router/app-router";
import "@fontsource-variable/vazirmatn";
import "@/app/styles/index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");
createRoot(root).render(<StrictMode><AppProviders><BrowserRouter><AppRouter /></BrowserRouter></AppProviders></StrictMode>);
