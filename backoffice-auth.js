// backoffice-auth.js

function checkAuth() {
  try {
    const rawData = sessionStorage.getItem("user");
    if (!rawData) return false;
    const user = JSON.parse(rawData);
    return !!user?.token;
  } catch (e) {
    return false;
  }
}

// Redirection immédiate si non connecté
if (!checkAuth()) {
  window.location.href = "index.html";
}