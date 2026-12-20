const configured = String(process.env.EXPO_PUBLIC_API_URL || "").trim();

export const apiUrl = (path) => {
  if (!configured) {
    throw new Error("EXPO_PUBLIC_API_URL is not configured.");
  }
  const base = configured.replace(/\/+$/, "");
  return `${base}/${String(path).replace(/^\/+/, "")}`;
};
