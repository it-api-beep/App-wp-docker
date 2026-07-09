const urlApi = "http://localhost:8080/wp-json";
const userStorage = sessionStorage.getItem("user");

// Vérification de connexion utilisateur
if (!userStorage) {
  window.location.href = "index.html";
}
const user = JSON.parse(userStorage);
if (!user.token) {
  window.location.href = "index.html";
}
let entreprises = [];
let contacts = [];
let entrepriseActive = null;

// Chargement des entreprises et contacts depuis WordPress
async function chargerDonnees() {
  try {
    const [repEntreprises, repContacts] = await Promise.all([
      fetch(`${urlApi}/wp/v2/entreprises`, {
        headers: {
          "Authorization": `Bearer ${user.token}`
        }
      }),
      fetch(`${urlApi}/wp/v2/contacts`, {
        headers: {
          "Authorization": `Bearer ${user.token}`
        }
      })
    ]);
    entreprises = await repEntreprises.json();
    contacts = await repContacts.json();
    afficherEntreprises();
  } catch (error) {
    console.error(error);
  }
}

// Affichage de la liste des entreprises
function afficherEntreprises() {
  const container = document.querySelector("#liste-entreprises");
  container.innerHTML = "";
  entreprises.forEach((entreprise, index) => {
    container.innerHTML += `
    <div class="card entreprise" data-index="${index}">
      <div class="entreprise-header">
        <ul>
          <li>
            <h3>${entreprise.title.rendered}</h3>
          </li>
        </ul>
        <div class="entreprise-actions">
          <button class="supprimer-entreprise" data-id="${entreprise.id}">❌</button>
        </div>
      </div>
    </div>`;
  });

  // Ouverture des détails d'une entreprise
  document.querySelectorAll(".entreprise").forEach(card => {
    card.addEventListener("click", () => {
      afficherDetailsEntreprise(card.dataset.index);
    });
  });

  // Suppression entreprise
  document.querySelectorAll(".supprimer-entreprise").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      supprimerEntreprise(btn.dataset.id);
    });
  });
}

// Affichage des informations d'une entreprise
async function afficherDetailsEntreprise(index) {
  const entreprise = entreprises[index];
  entrepriseActive = entreprise;
  const container = document.querySelector("#details-entreprise");
  container.innerHTML = `
  <div class="details-header">
    <h2>${entreprise.title.rendered}</h2>
    <button class="modifier-entreprise">📝</button>
  </div>
  <p><strong>Adresse :</strong><br><br>
  ${entreprise.acf?.["entreprise-adresse"] || ""}
  </p>
  <p><strong>Code postal :</strong><br><br>
  ${entreprise.acf?.["entreprise-codepostal"] || ""}
  </p>
  <p><strong>Ville :</strong><br><br>
  ${entreprise.acf?.["entreprise-ville"] || ""}
  </p>
  <p><strong>Pays :</strong><br><br>
  ${entreprise.acf?.["entreprise-pays"] || ""}
  </p>
  <p>
  <strong>Continent :</strong><br><br>
  ${entreprise.acf?.["entreprise-continent"] || ""}
  </p>
  `;
  afficherLogoEntreprise(entreprise.featured_media);
  document.querySelector(".modifier-entreprise")
    .addEventListener("click", () => {
      afficherFormulaireEdition(index);
    });
}

// Formulaire modification entreprise
function afficherFormulaireEdition(index) {
  const entreprise = entreprises[index];
  const container = document.querySelector("#details-entreprise");
  container.innerHTML = `
  <h2>Modifier ${entreprise.title.rendered}</h2>
  <form id="form-edit-entreprise">
    <label>Nom</label>
    <input name="entreprise-nom" value="${entreprise.acf?.["entreprise-nom"] || ""}">
    <label>Adresse</label>
    <input name="entreprise-adresse" value="${entreprise.acf?.["entreprise-adresse"] || ""}">
    <label>Code postal</label>
    <input name="entreprise-codepostal" value="${entreprise.acf?.["entreprise-codepostal"] || ""}">
    <label>Ville</label>
    <input name="entreprise-ville" value="${entreprise.acf?.["entreprise-ville"] || ""}">
    <label>Pays</label>
    <input name="entreprise-pays" value="${entreprise.acf?.["entreprise-pays"] || ""}">
    <button type="button" id="modifier-continent" class="btn-continent">
    🌎 Edit 🌍 Continent 🌏
    </button>
    <div id="continent-container" class="hidden">
      <label>Continent</label>
      <select name="entreprise-continent">
        <option value="">Choisir un continent</option>
        <option value="europe" ${entreprise.acf?.["entreprise-continent"] === "europe" ? "selected" : ""}>
        Europe
        </option>
        <option value="afrique" ${entreprise.acf?.["entreprise-continent"] === "afrique" ? "selected" : ""}>
        Afrique
        </option>
        <option value="oceanie" ${entreprise.acf?.["entreprise-continent"] === "oceanie" ? "selected" : ""}>
        Océanie
        </option>
        <option value="asie" ${entreprise.acf?.["entreprise-continent"] === "asie" ? "selected" : ""}>
        Asie
        </option>
        <option value="amerique" ${entreprise.acf?.["entreprise-continent"] === "amerique" ? "selected" : ""}>
        Amérique
        </option>
      </select>
    </div>
    <div class="actions-formulaire">
      <button type="button" id="annuler-edition">
      Annuler
      </button>
      <button type="submit">
      💾 Enregistrer
      </button>
    </div>
  </form>
  `;

  // Affiche ou cache le choix du continent
  document.querySelector("#modifier-continent")
    .addEventListener("click", () => {
      document.querySelector("#continent-container")
        .classList.toggle("hidden");
    });
  document.querySelector("#annuler-edition")
    .addEventListener("click", () => {
      afficherDetailsEntreprise(index);
    });
  document.querySelector("#form-edit-entreprise")
    .addEventListener("submit", async e => {
      e.preventDefault();
      await modifierEntreprise(index);
    });
}

// Enregistrement des modifications dans WordPress
async function modifierEntreprise(index) {
  const entreprise = entreprises[index];
  const form = document.querySelector("#form-edit-entreprise");
  const formData = new FormData(form);
  try {
    const response = await fetch(`${urlApi}/wp/v2/entreprises/${entreprise.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${user.token}`
      },
      body: JSON.stringify({
        title: formData.get("entreprise-nom"),
        fields: {
          "entreprise-nom": formData.get("entreprise-nom"),
          "entreprise-adresse": formData.get("entreprise-adresse"),
          "entreprise-codepostal": formData.get("entreprise-codepostal"),
          "entreprise-ville": formData.get("entreprise-ville"),
          "entreprise-pays": formData.get("entreprise-pays"),
          "entreprise-continent": formData.get("entreprise-continent")
        }
      })
    });
    const data = await response.json();
    if (response.ok) {
      alert("Modification enregistrée");
      await chargerDonnees();
      const nouvelIndex = entreprises.findIndex(e => e.id === entreprise.id);
      afficherDetailsEntreprise(nouvelIndex);
    }
  } catch (error) {
    console.error("Erreur modification :", error);
  }
}

// Affichage et modification du logo
async function afficherLogoEntreprise(mediaId) {
  const container = document.querySelector("#logo-entreprise");
  if (!container) return;
  container.innerHTML = `
  ${mediaId ? "" : "<p>Aucun logo disponible.</p>"}
  <button id="modifier-logo" class="btn-logo">
  Edit logo 🌄
  </button>
  <input type="file" id="input-logo" accept="image/*" hidden>
  `;
  if (mediaId) {
    try {
      const response = await fetch(`${urlApi}/wp/v2/media/${mediaId}`, {
        headers: {
          "Authorization": `Bearer ${user.token}`
        }
      });
      const media = await response.json();
      container.insertAdjacentHTML("afterbegin", `
      <img src="${media.source_url}"
      alt="${media.alt_text}"
      class="logo-entreprise">
      `);
    } catch (error) {
      console.error("Erreur chargement logo :", error);
    }
  }
  const boutonLogo = document.querySelector("#modifier-logo");
  const inputLogo = document.querySelector("#input-logo");
  if (!boutonLogo || !inputLogo) return;
  boutonLogo.addEventListener("click", () => {
    inputLogo.click();
  });
  inputLogo.addEventListener("change", async () => {
    if (inputLogo.files.length > 0) {
      await modifierLogoEntreprise(
        entrepriseActive.id,
        inputLogo.files[0]
      );
    }
  });
}

// Upload nouveau logo
async function modifierLogoEntreprise(id, fichier) {
  try {
    const formData = new FormData();
    formData.append("file", fichier);
    const upload = await fetch(`${urlApi}/wp/v2/media`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${user.token}`
      },
      body: formData
    });
    const media = await upload.json();
    await fetch(`${urlApi}/wp/v2/media/${media.id}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${user.token}`
      },
      body: JSON.stringify({
        alt_text: entrepriseActive.title.rendered,
        caption: entrepriseActive.title.rendered,
        description: entrepriseActive.title.rendered
      })
    });
    await fetch(`${urlApi}/wp/v2/entreprises/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${user.token}`
      },
      body: JSON.stringify({
        featured_media: media.id
      })
    });
    alert("Logo modifié avec succès");
    await chargerDonnees();
    const nouvelIndex = entreprises.findIndex(e => e.id === id);
    afficherDetailsEntreprise(nouvelIndex);
  } catch (error) {
    console.error("Erreur modification logo :", error);
  }
}

// Suppression entreprise
async function supprimerEntreprise(id) {
  const confirmation = confirm("Voulez-vous supprimer cette entreprise ?");
  if (!confirmation) return;
  await fetch(`${urlApi}/wp/v2/entreprises/${id}?force=false`, {
    method: "DELETE",
    headers: {
      "Authorization": `Bearer ${user.token}`
    }
  });
  chargerDonnees();
}
window.chargerDonnees = chargerDonnees;
chargerDonnees();