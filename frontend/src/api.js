const API_BASE = import.meta.env.VITE_API_URL || "";

async function request(path, options = {}) {
  const token = localStorage.getItem("gfd_token");
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  register: (email, password) =>
    request("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  login: (email, password) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  getIntegrations: () => request("/integrations"),

  saveIntegrations: (data) =>
    request("/integrations", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getProducts: () => request("/products"),

  configureProduct: (data) =>
    request("/products/config", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getOnboardingLog: () => request("/onboarding/log"),

  chat: (message, history = []) =>
    request("/agent/chat", {
      method: "POST",
      body: JSON.stringify({ message, history }),
    }),
};
