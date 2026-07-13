import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Integrations from "./pages/Integrations";
import Products from "./pages/Products";
import Chat from "./pages/Chat";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <div style={{ display: "flex", minHeight: "100vh", background: "var(--bg-root)" }}>
                <Navbar />
                <main
                  style={{
                    flex: 1,
                    padding: "32px 40px",
                    overflow: "auto",
                    maxHeight: "100vh",
                  }}
                >
                  <Routes>
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/integrations" element={<Integrations />} />
                    <Route path="/products" element={<Products />} />
                    <Route path="/chat" element={<Chat />} />
                    <Route path="*" element={<Navigate to="/dashboard" />} />
                  </Routes>
                </main>
              </div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
