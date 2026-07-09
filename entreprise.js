const btnAjouter = document.querySelector("#btn-ajouter-entreprise");
const formulaireEntreprise = document.querySelector("#formulaire-entreprise");
const formEntreprise = document.querySelector("#form-entreprise");

// Upload d'un logo dans WordPress
const uploadMedia = async (fileData, altText) => {
  const mediaFormData = new FormData();
  mediaFormData.append("file", fileData);

  const resp = await fetch(`${urlApi}/wp/v2/media`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${user.token}`
    },
    body: mediaFormData
  });

  if (!resp.ok) {
    throw new Error("Echec de téléversement");
  }

  const mediaResult = await resp.json();

  // Ajout du texte alternatif
  await fetch(`${urlApi}/wp/v2/media/${mediaResult.id}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${user.token}`
    },
    body: JSON.stringify({
      alt_text: altText,
      caption: altText,
      description: altText
    })
  });

  return mediaResult.id;
};

window.uploadMedia = uploadMedia;

// Affichage du formulaire d'ajout
if (btnAjouter && formulaireEntreprise) {
  btnAjouter.addEventListener("click", () => {
    formulaireEntreprise.classList.toggle("hidden");
  });
}

// Création d'une entreprise
if (formEntreprise) {
  formEntreprise.addEventListener("submit", async e => {
    e.preventDefault();

    const formData = new FormData(formEntreprise);
    const entrepriseData = Object.fromEntries(formData.entries());

    const logo = document.querySelector("#logo");
    let uploadMediaId = null;

    try {

      // Upload du logo si présent
      if (logo && logo.files.length > 0) {
        uploadMediaId = await uploadMedia(
          logo.files[0],
          formData.get("entreprise-nom")
        );
      }

      const dataToSend = {
        title: formData.get("entreprise-nom"),
        status: "publish",
        fields: entrepriseData
      };

      if (uploadMediaId) {
        dataToSend.featured_media = uploadMediaId;
      }

      const response = await fetch(`${urlApi}/wp/v2/entreprises`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${user.token}`
        },
        body: JSON.stringify(dataToSend)
      });

      const data = await response.json();

      if (!response.ok) {
        console.error(data);
        alert("Erreur lors de la création");
        return;
      }

      console.log("Entreprise créée :", data);

      alert("Entreprise ajoutée avec succès");
      formEntreprise.reset();
      formulaireEntreprise.classList.add("hidden");

      await chargerDonnees();

    } catch (error) {
      console.error("Erreur création entreprise :", error);
      alert("Une erreur est survenue.");
    }
  });
}