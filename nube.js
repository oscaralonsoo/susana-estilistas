// Lee de la nube los datos del negocio y envía mensajes, presupuestos y visitas.
import { config } from './config.js';

const raiz = `projects/${config.proyecto}/databases/(default)/documents`;

async function escribir(writes) {
  if (!config.proyecto) throw new Error('La web no está conectada todavía');
  const r = await fetch(`${config.servidor}/v1/${raiz}:commit?key=${config.clave}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ writes }),
    signal: AbortSignal.timeout(15000),
  });
  // 409: ya había llegado en un intento anterior, así que está bien.
  if (!r.ok && r.status !== 409) throw new Error(`Respuesta ${r.status}`);
}

const deValor = (v) => {
  if ('mapValue' in v) return deCampos(v.mapValue.fields);
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(deValor);
  if ('integerValue' in v) return Number(v.integerValue);
  return Object.values(v)[0];
};
const deCampos = (campos = {}) => Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, deValor(v)]));

/**
 * Lo que el autónomo publica desde la app: 'web' o una foto.
 * Devuelve undefined si todavía no ha publicado nada.
 */
export async function leerPublico(que) {
  const r = await fetch(`${config.servidor}/v1/${raiz}/negocios/${config.negocio}/publico/${que}?key=${config.clave}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (r.status === 404 || r.status === 403) return undefined;
  if (!r.ok) throw new Error(`Respuesta ${r.status}`);
  return deCampos((await r.json()).fields);
}

/** `id` evita duplicados si la persona repite el envío con mala conexión. */
export function enviarSolicitud(id, { tipo, nombre, telefono, texto, precio, cita, duracion }) {
  const fields = {
    tipo: { stringValue: tipo },
    nombre: { stringValue: nombre },
    telefono: { stringValue: telefono },
    mensaje: { stringValue: texto },
    leido: { booleanValue: false },
  };
  if (precio) fields.precioCentimos = { integerValue: String(precio) };
  if (cita) fields.fechaCita = { stringValue: cita };
  if (duracion) fields.duracionMinutos = { integerValue: String(duracion) };
  return escribir([{
    update: { name: `${raiz}/negocios/${config.negocio}/peticiones/${id}`, fields },
    updateTransforms: [{ fieldPath: 'fecha', setToServerValue: 'REQUEST_TIME' }],
    currentDocument: { exists: false },
  }]);
}

/** Suma una visita sin cookies y sin guardar nada de quien entra. */
export async function contarVisita() {
  const [navegacion] = performance.getEntriesByType('navigation');
  const desdeDentro = document.referrer.startsWith(location.origin);
  if (navegacion?.type !== 'navigate' || desdeDentro || navigator.webdriver) return;
  const hoy = new Date();
  const mes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  try {
    await escribir([{
      transform: {
        document: `${raiz}/negocios/${config.negocio}/visitas/${mes}`,
        fieldTransforms: [{ fieldPath: 'total', increment: { integerValue: '1' } }],
      },
    }]);
  } catch {
    // Que falle el contador no debe molestar a nadie.
  }
}
