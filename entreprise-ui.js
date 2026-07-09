// ------------------------------------------------------------
// Gestion de l'interface des entreprises :
// ---------------------------------------- affichage de la liste
// ---------------------------------------- affichage des détails
// ---------------------------------------- modification des informations
// ---------------------------------------- gestion du logo et des documents
// ------------------------------------------------------------

import { escapeHtml, apiFetch, uploadMedia } from "./api-service.js";

// Fonctions provenant de l'application principale permettant de manipuler l'état global des entreprises.
import {
  getEntreprises,
  getEntrepriseActive,
  setEntrepriseActive,
  supprimerEntreprise,
  rafraichirEtAfficher
} from "./backoffice-app.js";

/* Affiche la liste des entreprises disponibles. */
export function afficherEntreprises() {
  const container = document.querySelector("#liste-entreprises");
  if (!container) return;
  const entreprises = getEntreprises();
  container.innerHTML = entreprises.map((entreprise, index) => `
    <div class="card entreprise" data-index="${index}">
      <div class="entreprise-header">
        <ul>
          <li><h3>${escapeHtml(entreprise.title?.rendered)}</h3></li>
        </ul>
        <div class="entreprise-actions">
          <button class="supprimer-entreprise" data-id="${entreprise.id}">
            ❌
          </button>
        </div>
      </div>
    </div>
  `).join('');

  // Délégation d'évènements :
  // un seul écouteur gère tous les clics de la liste.
  container.onclick = (e) => {

    // Suppression d'une entreprise
    const deleteBtn = e.target.closest(".supprimer-entreprise");
    if (deleteBtn) {
      e.stopPropagation();
      supprimerEntreprise(deleteBtn.dataset.id);
      return;
    }

    // Ouverture des détails
    const card = e.target.closest(".entreprise");
    if (card) {
      afficherDetailsEntreprise(card.dataset.index);
    }
  };
}

/* Affiche les informations détaillées d'une entreprise. */
export async function afficherDetailsEntreprise(index) {
  const entreprises = getEntreprises();
  const entreprise = entreprises[index];
  if (!entreprise) return;

  // On mémorise l'entreprise sélectionnée afin que les autres fonctions (logo, document, édition...) puissent y accéder.
  setEntrepriseActive(entreprise);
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

  // Passage en mode édition
  container
    .querySelector(".modifier-entreprise")
    ?.addEventListener("click", () => {
      afficherFormulaireEdition(index);
    });

  // Chargement des médias liés à l'entreprise
  afficherLogoEntreprise(entreprise.featured_media);
  afficherDocumentEntreprise(acf["entreprise-status"]);
}

/* Affiche le logo de l'entreprise et permet son remplacement. */
async function afficherLogoEntreprise(mediaId) {
  const container = document.querySelector("#logo-entreprise");
  if (!container) return;
  const entrepriseActive = getEntrepriseActive();
  container.innerHTML = `
    ${mediaId ? "" : "<p>Aucun logo disponible.</p>"}
    <br>
    <button id="modifier-logo" class="btn-logo">
      Edit logo 🌄
    </button>
    <br>
    <input
      type="file"
      id="input-logo"
      accept="image/*"
      hidden
    >
  `;

  // Si un média existe déjà, on le récupère via l'API WordPress.
  if (mediaId) {
    try {
      const media = await apiFetch(`/wp/v2/media/${mediaId}`);
      container.insertAdjacentHTML("afterbegin", `
        <img
          src="${escapeHtml(media.source_url)}"
          alt="${escapeHtml(media.alt_text)}"
          class="logo-entreprise">
      `);
    } catch (e) {
      console.error("Erreur logo :", e);
    }
  }
  const btn = container.querySelector("#modifier-logo");
  const input = container.querySelector("#input-logo");
  btn?.addEventListener("click", () => input?.click());

  // Dès qu'un fichier est sélectionné, il est envoyé vers WordPress.
  input?.addEventListener("change", async () => {
    if (input.files.length) {
      await modifierLogoEntreprise(
        entrepriseActive.id,
        input.files[0]
      );
    }
  });
}

/* Envoie un nouveau logo puis l'associe à l'entreprise. */
async function modifierLogoEntreprise(id, fichier) {
  const entrepriseActive = getEntrepriseActive();
  try {

    // Upload du média
    const media = await uploadMedia(fichier);

    // Mise à jour des informations du média
    await apiFetch(`/wp/v2/media/${media.id}`, {
      method: "POST",
      body: JSON.stringify({
        alt_text: entrepriseActive.title.rendered,
        caption: entrepriseActive.title.rendered,
        description: entrepriseActive.title.rendered
      })
    });

    // Association du média à l'entreprise
    await apiFetch(`/wp/v2/entreprises/${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        featured_media: media.id
      })
    });
    alert("Logo modified successfully");

    // Recharge les données afin de garder l'interface synchronisée avec l'API.
    await rafraichirEtAfficher(id);
  } catch (error) {
    alert("Error modifying logo.");
  }
}

/* Affiche le document lié à l'entreprise. */
async function afficherDocumentEntreprise(mediaId) {
  const container = document.querySelector("#document-entreprise");
  if (!container) return;
  const entrepriseActive = getEntrepriseActive();
  const hasDoc = Boolean(mediaId);

  container.innerHTML = `
    <h3>Documents entreprise</h3>
    <p>${hasDoc ? "" : "Aucun document disponible."}</p>
    <button id="modifier-document" class="btn-document">
      📁 ${hasDoc ? "Modifier" : "Ajouter"} document
    </button>
    <input
      type="file"
      id="input-document"
      accept=".pdf,.doc,.docx"
      hidden>
  `;
  if (hasDoc) {
    try {
      const media = await apiFetch(`/wp/v2/media/${mediaId}`);
      container.insertAdjacentHTML("afterbegin", `
        <p>📄 ${escapeHtml(media.title.rendered)}</p>
        <a href="${escapeHtml(media.source_url)}"
           target="_blank">
           Télécharger
        </a>
      `);
    } catch (e) {
      console.error("Erreur document :", e);
    }
  }
  const btn = container.querySelector("#modifier-document");
  const input = container.querySelector("#input-document");
  btn?.addEventListener("click", () => input?.click());
  input?.addEventListener("change", async () => {
    if (input.files.length) {
      await modifierDocumentEntreprise(
        entrepriseActive.id,
        input.files[0]
      );
    }
  });
}

/*  Met à jour le document associé à l'entreprise. */
async function modifierDocumentEntreprise(idEntreprise, fichier) {
  try {
    const media = await uploadMedia(fichier);
    await apiFetch(`/wp/v2/entreprises/${idEntreprise}`, {
      method: "PATCH",
      body: JSON.stringify({
        fields: {
          "entreprise-status": media.id
        }
      })
    });
    alert("Document mis à jour avec succès");
    await rafraichirEtAfficher(idEntreprise);
  } catch (error) {
    alert("Erreur lors de l'envoi du document.");
  }
}

/* Génère dynamiquement le formulaire d'édition. */
function afficherFormulaireEdition(index) {
  const entreprises = getEntreprises();
  const entreprise = entreprises[index];
  const acf = entreprise.acf || {};
  const container = document.querySelector("#details-entreprise");

  // Liste des continents proposés.
  const continents = [
    { key: "europe", label: "Europe" },
    { key: "afrique", label: "Afrique" },
    { key: "oceanie", label: "Océanie" },
    { key: "asie", label: "Asie" },
    { key: "amerique", label: "Amérique" }
  ];
  container.innerHTML = `
    <!-- Formulaire inchangé -->
  `;

  // Affiche ou masque la liste des continents.
  container.querySelector("#modifier-continent").onclick = () => {
    container
      .querySelector("#continent-container")
      .classList.toggle("hidden");
  };

  // Retour à la fiche entreprise sans sauvegarde.
  container.querySelector("#annuler-edition").onclick = () => {
    afficherDetailsEntreprise(index);
  };

  // Sauvegarde des modifications.
  container.querySelector("#form-edit-entreprise").onsubmit = async (e) => {
    e.preventDefault();
    await modifierEntreprise(index);
  };
}

/* Envoie les nouvelles informations à WordPress. */
async function modifierEntreprise(index) {
  const entreprises = getEntreprises();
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

    // Recharge les données après modification
    await rafraichirEtAfficher(entreprise.id);
  } catch (error) {
    alert("Erreur lors de la modification.");
  }
}