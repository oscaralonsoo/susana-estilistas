// Igual en todas las webs: cómo se guarda lo que el autónomo cambia en la app.
//
// Tipos de campo: linea, parrafo, telefono, precio (céntimos), siNo y foto
// (0 si no hay; la imagen va aparte, en publico/foto-<id>).
// Cada campo lleva id, tipo, texto e inicial, y puede llevar grupo, ayuda, max
// y obligatorio. Si una app antigua no conoce un tipo, no enseña ese campo.

const vale = {
  linea: (v) => typeof v === 'string',
  parrafo: (v) => typeof v === 'string',
  telefono: (v) => typeof v === 'string' && /^\+?[\d ]{9,20}$/.test(v),
  precio: (v) => Number.isInteger(v) && v >= 0 && v <= 1000000,
  siNo: (v) => typeof v === 'boolean',
  foto: (v) => Number.isInteger(v) && v >= 0,
};

export const camposDe = (apartados) => apartados.flatMap((a) => a.campos);

/** Los valores de la nube. Lo que falte o no tenga sentido se queda como al empezar. */
export function completar(apartados, nube = {}) {
  return Object.fromEntries(camposDe(apartados).map((c) => {
    const v = typeof nube[c.id] === 'string' ? nube[c.id].trim() : nube[c.id];
    return [c.id, vale[c.tipo](v) && !(c.obligatorio && v === '') ? v : c.inicial];
  }));
}

/** El documento publico/web con el que se da de alta un cliente. */
export const documentoInicial = (apartados) => ({
  apartados: apartados.map((a) => ({ ...a, campos: a.campos.map(({ inicial, ...c }) => c) })),
  fotos: camposDe(apartados).filter((c) => c.tipo === 'foto').map((c) => c.id),
  valores: completar(apartados),
});
