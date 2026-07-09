// backoffice-app.js
import "./backoffice-auth.js";
import { apiFetch } from "./api-service.js";
import { afficherEntreprises, afficherDetailsEntreprise } from "./entreprise-ui.js";

// État privé de l'application
let entreprises = [];
let contacts = [];
let entrepriseActive = null;

// Getters et Setters pour l'état (partagés avec entreprise-ui.js)
export const getEntreprises = () => entreprises;
export const getContacts = () => contacts;
export const getEntrepriseActive = () => entrepriseActive;
export const setEntrepriseActive = (val) => { entrepriseActive = val; };

// Fonctions principales de l'application
export async function chargerDonnees() {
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

export async function supprimerEntreprise(id) {
  if (!confirm("Voulez-vous supprimer cette entreprise ?")) return;

  try {
    await apiFetch(`/wp/v2/entreprises/${id}?force=false`, { method: "DELETE" });
    await chargerDonnees();
    document.querySelector("#details-entreprise").innerHTML = "";
  } catch (error) {
    alert("Erreur lors de la suppression.");
  }
}

export async function rafraichirEtAfficher(idEntreprise) {
  await chargerDonnees();
  const nouvelIndex = entreprises.findIndex(e => e.id === idEntreprise);
  if (nouvelIndex !== -1) {
    afficherDetailsEntreprise(nouvelIndex);
  }
}

// Initialisation au chargement du fichier
window.chargerDonnees = chargerDonnees; // Maintien de la compatibilité globale si nécessaire
chargerDonnees();