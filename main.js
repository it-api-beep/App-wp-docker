const $sortie = document.querySelector('#sortie')
    fetch('http://localhost:8080/wp-json/wp/v2/contacts/33')
    .then(resp => resp.json())
    .then(resp => {
      console.log(resp)
      const template = `
      <p> Hello ${resp.acf['contact-prenom']} ${resp.acf['contact-nom']} </p>`
      $sortie.innerHTML = template
    })
    .catch(error => console.log(error))