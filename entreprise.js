const btnAjouter = document.querySelector("#btn-ajouter-entreprise");
const formulaireEntreprise = document.querySelector("#formulaire-entreprise");
const formEntreprise = document.querySelector("#form-entreprise");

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
if (btnAjouter && formulaireEntreprise) {
  btnAjouter.addEventListener("click", () => {
    formulaireEntreprise.classList.toggle("hidden");
  });
}
if (formEntreprise) {
  formEntreprise.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formData = new FormData(formEntreprise);
    const entrepriseData = Object.fromEntries(formData.entries());
    let uploadMediaId = null;
    const logo = document.querySelector("#logo");
    try {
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
      console.log("Entreprise créée :", data);
      if (data.id) {
        alert("Entreprise ajoutée avec succès");
        formEntreprise.reset();
        formulaireEntreprise.classList.add("hidden");
        chargerDonnees();
      } else {
        console.error(data);
        alert("Erreur lors de la création");
      }
    } catch (error) {
      console.error("Erreur création entreprise :", error);
    }
  });
}