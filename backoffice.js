// 1. CONFIGURATION & AUTHENTIFICATION
const API_URL = "http://localhost:8080/wp-json";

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

const user = getAuthUser();
if (!user) {
  window.location.href = "index.html";
}

// État de l'application
let entreprises = [];
let contacts = [];
let entrepriseActive = null;

// 2. HELPERS (API & UTILITAIRES)
// Helper pour sécuriser l'affichage contre les failles XSS
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Service centralisé pour les requêtes API
async function apiFetch(endpoint, options = {}) {
  const headers = {
    "Authorization": `Bearer ${user.token}`,
    ...options.headers
  };

  // N'ajoute Content-Type: json que si on n'envoie pas FormData
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });

    if (!response.ok) {
      throw new Error(`Erreur HTTP: ${response.status}`);
    }

    // Si la réponse est vide (ex: DELETE 204)
    if (response.status === 204) return true;

    return await response.json();
  } catch (error) {
    console.error(`[API Error] ${endpoint}:`, error);
    throw error;
  }
}

// Fonction mutualisée d'upload de fichier vers le Media Endpoint
async function uploadMedia(file) {
  const formData = new FormData();
  formData.append("file", file);
  return await apiFetch("/wp/v2/media", {
    method: "POST",
    body: formData
  });
}

// 3. LOGIQUE MÉTIER & CHARGEMENT
async function chargerDonnees() {
  try {
    const [dataEntreprises, dataContacts] = await Promise.all([
      apiFetch("/wp/v2/entreprises"),
      apiFetch("/wp/v2/contacts")
    ]);

    entreprises = dataEntreprises;
    contacts = dataContacts;
    afficherEntreprises();
  } catch (error) {
    alert("Impossible de charger les données.");
  }
}

// 4. AFFICHAGE DES LISTES & DÉTAILS
function afficherEntreprises() {
  const container = document.querySelector("#liste-entreprises");
  if (!container) return;

  // Injection HTML en une seule fois
  container.innerHTML = entreprises.map((entreprise, index) => `
    <div class="card entreprise" data-index="${index}">
      <div class="entreprise-header">
        <ul>
          <li><h3>${escapeHtml(entreprise.title?.rendered)}</h3></li>
        </ul>
        <div class="entreprise-actions">
          <button class="supprimer-entreprise" data-id="${entreprise.id}">❌</button>
        </div>
      </div>
    </div>
  `).join('');

  // Délégation d'événements unique sur le conteneur parent
  container.onclick = (e) => {
    const deleteBtn = e.target.closest(".supprimer-entreprise");
    if (deleteBtn) {
      e.stopPropagation();
      supprimerEntreprise(deleteBtn.dataset.id);
      return;
    }

    const card = e.target.closest(".entreprise");
    if (card) {
      afficherDetailsEntreprise(card.dataset.index);
    }
  };
}

async function afficherDetailsEntreprise(index) {
  const entreprise = entreprises[index];
  if (!entreprise) return;

  entrepriseActive = entreprise;
  const acf = entreprise.acf || {};
  const container = document.querySelector("#details-entreprise");

  container.innerHTML = `
    <div class="details-header">
      <h2>${escapeHtml(entreprise.title?.rendered)}</h2>
      <button class="modifier-entreprise">📝</button>
    </div>
    <p><strong>Adresse :</strong><br><br>${escapeHtml(acf["entreprise-adresse"])}</p>
    <p><strong>Code postal :</strong><br><br>${escapeHtml(acf["entreprise-codepostal"])}</p>
    <p><strong>Ville :</strong><br><br>${escapeHtml(acf["entreprise-ville"])}</p>
    <p><strong>Pays :</strong><br><br>${escapeHtml(acf["entreprise-pays"])}</p>
    <p><strong>Continent :</strong><br><br>${escapeHtml(acf["entreprise-continent"])}</p>
  `;

  // Écouteurs d'événements
  container.querySelector(".modifier-entreprise")?.addEventListener("click", () => {
    afficherFormulaireEdition(index);
  });

  // Chargement asynchrone des médias liés
  afficherLogoEntreprise(entreprise.featured_media);
  afficherDocumentEntreprise(acf["entreprise-status"]);
}

// 5. GESTION DES MÉDIAS (LOGO ET DOCUMENTS)
async function afficherLogoEntreprise(mediaId) {
  const container = document.querySelector("#logo-entreprise");
  if (!container) return;

  container.innerHTML = `
    ${mediaId ? "" : "<p>Aucun logo disponible.</p>"}
    <br><button id="modifier-logo" class="btn-logo">Edit logo 🌄</button><br>
    <input type="file" id="input-logo" accept="image/*" hidden>
  `;

  if (mediaId) {
    try {
      const media = await apiFetch(`/wp/v2/media/${mediaId}`);
      container.insertAdjacentHTML("afterbegin", `
        <img src="${escapeHtml(media.source_url)}" alt="${escapeHtml(media.alt_text)}" class="logo-entreprise">
      `);
    } catch (e) {
      console.error("Erreur logo:", e);
    }
  }

  const btn = container.querySelector("#modifier-logo");
  const input = container.querySelector("#input-logo");

  btn?.addEventListener("click", () => input?.click());
  input?.addEventListener("change", async () => {
    if (input.files.length) {
      await modifierLogoEntreprise(entrepriseActive.id, input.files[0]);
    }
  });
}

async function modifierLogoEntreprise(id, fichier) {
  try {
    const media = await uploadMedia(fichier);

    // Mise à jour de l'image (méta)
    await apiFetch(`/wp/v2/media/${media.id}`, {
      method: "POST",
      body: JSON.stringify({
        alt_text: entrepriseActive.title.rendered,
        caption: entrepriseActive.title.rendered,
        description: entrepriseActive.title.rendered
      })
    });

    // Association à l'entreprise
    await apiFetch(`/wp/v2/entreprises/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ featured_media: media.id })
    });

    alert("Logo modifié avec succès");
    await rafraichirEtAfficheur(id);
  } catch (error) {
    alert("Erreur lors de la modification du logo.");
  }
}

async function afficherDocumentEntreprise(mediaId) {
  const container = document.querySelector("#document-entreprise");
  if (!container) return;

  const hasDoc = Boolean(mediaId);
  container.innerHTML = `
    <h3>Documents entreprise</h3>
    <p>${hasDoc ? "" : "Aucun document disponible."}</p>
    <button id="modifier-document" class="btn-document">📁 ${hasDoc ? "Modifier" : "Ajouter"} document</button>
    <input type="file" id="input-document" accept=".pdf,.doc,.docx" hidden>
  `;

  if (hasDoc) {
    try {
      const media = await apiFetch(`/wp/v2/media/${mediaId}`);
      container.insertAdjacentHTML("afterbegin", `
        <p>📄 ${escapeHtml(media.title.rendered)}</p>
        <a href="${escapeHtml(media.source_url)}" target="_blank">Télécharger</a>
      `);
    } catch (e) {
      console.error("Erreur document:", e);
    }
  }

  const btn = container.querySelector("#modifier-document");
  const input = container.querySelector("#input-document");

  btn?.addEventListener("click", () => input?.click());
  input?.addEventListener("change", async () => {
    if (input.files.length) {
      await modifierDocumentEntreprise(entrepriseActive.id, input.files[0]);
    }
  });
}

async function modifierDocumentEntreprise(idEntreprise, fichier) {
  try {
    const media = await uploadMedia(fichier);

    await apiFetch(`/wp/v2/entreprises/${idEntreprise}`, {
      method: "PATCH",
      body: JSON.stringify({
        fields: { "entreprise-status": media.id }
      })
    });

    alert("Document mis à jour avec succès");
    await rafraichirEtAfficheur(idEntreprise);
  } catch (error) {
    alert("Erreur lors de l'envoi du document.");
  }
}

// 6. ÉDITION ET SUPPRESSION
function afficherFormulaireEdition(index) {
  const entreprise = entreprises[index];
  const acf = entreprise.acf || {};
  const container = document.querySelector("#details-entreprise");

  const continents = [
    { key: "europe", label: "Europe" },
    { key: "afrique", label: "Afrique" },
    { key: "oceanie", label: "Océanie" },
    { key: "asie", label: "Asie" },
    { key: "amerique", label: "Amérique" }
  ];

  container.innerHTML = `
    <h2>Modifier ${escapeHtml(entreprise.title?.rendered)}</h2>
    <form id="form-edit-entreprise">
      <label>Nom</label>
      <input name="entreprise-nom" value="${escapeHtml(acf["entreprise-nom"] || entreprise.title?.rendered)}">
      
      <label>Adresse</label>
      <input name="entreprise-adresse" value="${escapeHtml(acf["entreprise-adresse"])}">
      
      <label>Code postal</label>
      <input name="entreprise-codepostal" value="${escapeHtml(acf["entreprise-codepostal"])}">
      
      <label>Ville</label>
      <input name="entreprise-ville" value="${escapeHtml(acf["entreprise-ville"])}">
      
      <label>Pays</label>
      <input name="entreprise-pays" value="${escapeHtml(acf["entreprise-pays"])}">
      
      <button type="button" id="modifier-continent" class="btn-continent">🌎 Edit Continent 🌏</button>
      
      <div id="continent-container" class="hidden">
        <label>Continent</label>
        <select name="entreprise-continent">
          <option value="">Choisir un continent</option>
          ${continents.map(c => `
            <option value="${c.key}" ${acf["entreprise-continent"] === c.key ? "selected" : ""}>
              ${c.label}
            </option>
          `).join('')}
        </select>
      </div>

      <div class="actions-formulaire">
        <button type="button" id="annuler-edition">Annuler</button>
        <button type="submit">💾 Enregistrer</button>
      </div>
    </form>
  `;

  // Événements du formulaire
  container.querySelector("#modifier-continent").onclick = () => {
    container.querySelector("#continent-container").classList.toggle("hidden");
  };

  container.querySelector("#annuler-edition").onclick = () => {
    afficherDetailsEntreprise(index);
  };

  container.querySelector("#form-edit-entreprise").onsubmit = async (e) => {
    e.preventDefault();
    await modifierEntreprise(index);
  };
}

async function modifierEntreprise(index) {
  const entreprise = entreprises[index];
  const form = document.querySelector("#form-edit-entreprise");
  const formData = new FormData(form);

  const nom = formData.get("entreprise-nom");

  try {
    await apiFetch(`/wp/v2/entreprises/${entreprise.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: nom,
        fields: {
          "entreprise-nom": nom,
          "entreprise-adresse": formData.get("entreprise-adresse"),
          "entreprise-codepostal": formData.get("entreprise-codepostal"),
          "entreprise-ville": formData.get("entreprise-ville"),
          "entreprise-pays": formData.get("entreprise-pays"),
          "entreprise-continent": formData.get("entreprise-continent")
        }
      })
    });
    alert("Modification enregistrée");
    await rafraichirEtAfficheur(entreprise.id);
  } catch (error) {
    alert("Erreur lors de la modification.");
  }
}

async function supprimerEntreprise(id) {
  if (!confirm("Voulez-vous supprimer cette entreprise ?")) return;

  try {
    await apiFetch(`/wp/v2/entreprises/${id}?force=false`, { method: "DELETE" });
    await chargerDonnees();
    document.querySelector("#details-entreprise").innerHTML = "";
  } catch (error) {
    alert("Erreur lors de la suppression.");
  }
}

// Helper pour recharger les données et rouvrir la fiche active
async function rafraichirEtAfficheur(idEntreprise) {
  await chargerDonnees();
  const nouvelIndex = entreprises.findIndex(e => e.id === idEntreprise);
  if (nouvelIndex !== -1) {
    afficherDetailsEntreprise(nouvelIndex);
  }
}

// Initialisation
window.chargerDonnees = chargerDonnees;
chargerDonnees();