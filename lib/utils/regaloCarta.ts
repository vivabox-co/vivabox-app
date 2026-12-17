// Cookie posé quand le destinataire ouvre l'enveloppe de son message (/r/<id>) :
// aux ouvertures suivantes du lien, la page cadeau s'affiche directement.
export const cartaCookie = (regaloId: string) => `vb_carta_${regaloId}`
