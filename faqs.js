document.addEventListener('DOMContentLoaded', () => {
  chargerFaqs();
});

async function chargerFaqs() {
  const container = document.getElementById('liste-faqs');

  try {
    // Appel à ton API WordPress locale
    const response = await fetch('http://localhost:8080/wp-json/wp/v2/faq');

    if (!response.ok) {
      throw new Error(`Erreur HTTP : ${response.status}`);
    }

    const posts = await response.json();
    container.innerHTML = '';

    if (!posts || posts.length === 0) {
      container.innerHTML = '<p>Aucune FAQ disponible pour le moment.</p>';
      return;
    }

    // Parcours de chaque FAQ renvoyée par WordPress
    posts.forEach(post => {
      // Clé exact du JSON : post.acf.faqs
      const faqData = post.acf ? post.acf.faqs : null;

      if (faqData && faqData.question && faqData.reponse) {
        const faqItem = document.createElement('div');
        faqItem.classList.add('faq-item');

        // On injecte faqData.reponse (qui contient déjà le <p>...</p>)
        faqItem.innerHTML = `
          <button class="faq-question">
            <span>${faqData.question}</span>
            <span class="faq-icon">+</span>
          </button>
          <div class="faq-reponse hidden">
            ${faqData.reponse}
          </div>
        `;

        // Gestion de l'accordéon (ouvrir / fermer au clic)
        const btn = faqItem.querySelector('.faq-question');
        const reponseBloc = faqItem.querySelector('.faq-reponse');
        const icon = faqItem.querySelector('.faq-icon');

        btn.addEventListener('click', () => {
          const isHidden = reponseBloc.classList.contains('hidden');
          reponseBloc.classList.toggle('hidden');
          icon.textContent = isHidden ? '−' : '+';
        });

        container.appendChild(faqItem);
      }
    });

  } catch (error) {
    console.error('Erreur lors du chargement des FAQ :', error);
    container.innerHTML = '<p class="erreur">Impossible de charger les FAQ.</p>';
  }
}