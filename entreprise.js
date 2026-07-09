// Sélection des éléments du DOM
const btnAjouter = document.querySelector("#btn-ajouter-entreprise");
const formulaireEntreprise = document.querySelector("#formulaire-entreprise");
const formEntreprise = document.querySelector("#form-entreprise");

// 1. UPLOAD DE MÉDIA (AVEC METADONNÉES)

const uploadImageAvecMeta = async (fileData, altText) => {
  const formData = new FormData();
  formData.append("file", fileData);

  // A. Upload du fichier via notre helper centralisé
  const mediaResult = await apiFetch("/wp/v2/media", {
    method: "POST",
    body: formData
  });

  // B. Mise à jour des textes alternatifs (SEO/Accessibilité)
  await apiFetch(`/wp/v2/media/${mediaResult.id}`, {
    method: "POST",
    body: JSON.stringify({
      alt_text: altText,
      caption: altText,
      description: altText
    })
  });

  return mediaResult.id;
};

// Exposition globale si nécessaire dans d'autres scripts
window.uploadImageAvecMeta = uploadImageAvecMeta;

// 2. GESTION DE L'INTERFACE
// Affichage/Masquage du formulaire d'ajout

if (btnAjouter && formulaireEntreprise) {
  btnAjouter.addEventListener("click", () => {
    formulaireEntreprise.classList.toggle("hidden");
  });
}

// 3. CRÉATION D'UNE ENTREPRISE

if (formEntreprise) {
  formEntreprise.addEventListener("submit", async (e) => {
    e.preventDefault();

    const formData = new FormData(formEntreprise);
    const entrepriseNom = formData.get("entreprise-nom");
    const logoInput = document.querySelector("#logo");

    let uploadMediaId = null;

    try {
      // A. Upload du logo s'il y a un fichier sélectionné
      if (logoInput?.files.length > 0) {
        uploadMediaId = await uploadImageAvecMeta(logoInput.files[0], entrepriseNom);
      }

      // B. Préparation des données (Object.fromEntries récupère tous les inputs d'un coup)
      const dataToSend = {
        title: entrepriseNom,
        status: "publish",
        fields: Object.fromEntries(formData.entries()),
        // Ajout conditionnel propre : n'ajoute la clé 'featured_media' que si l'ID existe
        ...(uploadMediaId && { featured_media: uploadMediaId })
      };

      // 3. Envoi à l'API WordPress
      const data = await apiFetch("/wp/v2/entreprises", {
        method: "POST",
        body: JSON.stringify(dataToSend)
      });

      console.log("Entreprise créée :", data);
      alert("Entreprise ajoutée avec succès");

      // 4. Nettoyage et rafraîchissement
      formEntreprise.reset();
      formulaireEntreprise.classList.add("hidden");

      // Vérification de sécurité avant d'appeler chargerDonnees
      if (typeof chargerDonnees === "function") {
        await chargerDonnees();
      }

    } catch (error) {
      console.error("Erreur création entreprise :", error);
      alert("Une erreur est survenue lors de la création.");
    }
  });
}