async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Local server unavailable");
  return data;
}
export const api = {
  bootstrap: () => request("/bootstrap"),
  user: () => request("/user"),
  updateUser: (data) =>
    request("/user", { method: "PATCH", body: JSON.stringify(data) }),
  list: (entity, params = {}) =>
    request(`/entities/${entity}?${new URLSearchParams(params)}`),
  // Keep the original functions.invoke response envelope for the retained contracts.
  invoke: async (name, data = {}) => ({
    data: await request(`/functions/${name}`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  }),
  upload: (data) =>
    request("/upload", { method: "POST", body: JSON.stringify({ data }) }),
};
