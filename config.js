// Datos de esta web. Es lo único que cambia al publicarla de verdad.
const local = ['localhost', '127.0.0.1'].includes(location.hostname);

export const config = {
  negocio: 'estudio-mecha',
  // De Firebase: "Configuración del proyecto". No son secretos.
  proyecto: local ? 'demo-mi-negocio' : 'project-auto-26319',
  clave: local ? 'demo' : 'AIzaSyAl3Zz8YJccC8cAoBOeIe132pWTjfJtLaA',
  servidor: local ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com',
};
