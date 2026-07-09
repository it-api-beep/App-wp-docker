// api-service.js

const API_URL = "http://localhost:8080/wp-json";

// Récupération de l'utilisateur pour le token (interne au service)
function getAuthUser() {
  try {
    const rawData = sessionStorage.getItem("user");
    if (!rawData) return null;
    const user = JSON.parse(rawData);
    return user?.token ? user : null;
  } catch (e) {
    return null;
  }
}

// Helper pour sécuriser l'affichage contre les failles XSS
export function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Service centralisé pour les requêtes API
export async function apiFetch(endpoint, options = {}) {
  const user = getAuthUser();
  if (!user) throw new Error("Utilisateur non authentifié");

  const headers = {
    "Authorization": `Bearer ${user.token}`,
    ...options.headers
  };

  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });

    if (!response.ok) {
      throw new Error(`Erreur HTTP: ${response.status}`);
    }

    if (response.status === 204) return true;

    return await response.json();
  } catch (error) {
    console.error(`[API Error] ${endpoint}:`, error);
    throw error;
  }
}

// Fonction mutualisée d'upload de fichier
export async function uploadMedia(file) {
  const formData = new FormData();
  formData.append("file", file);
  return await apiFetch("/wp/v2/media", {
    method: "POST",
    body: formData
  });
}