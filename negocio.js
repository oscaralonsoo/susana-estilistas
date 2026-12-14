// Lo que la peluquería puede cambiar desde la app, y con qué empieza.
// Los tipos y las reglas están en ficha.js. DATOS Y PRECIOS DE EJEMPLO.
import { completar } from './ficha.js';

const linea = (id, texto, inicial, extra) => ({ id, tipo: 'linea', texto, inicial, ...extra });
const foto = (id, texto, extra) => ({ id, tipo: 'foto', texto, inicial: 0, ...extra });
const siNo = (id, texto, inicial, extra) => ({ id, tipo: 'siNo', texto, inicial, ...extra });
/** En euros, con IVA: lo que paga el cliente. */
const precio = (id, grupo, texto, euros) => ({ id, tipo: 'precio', grupo, texto, inicial: Math.round(euros * 100) });

/** Lo que se reserva. La duración decide cuántas medias horas ocupa. */
export const servicios = [
  { id: 'tricologia', nombre: 'Estudio de tricología', detalle: 'Miramos tu cuero cabelludo con microcámara y te decimos qué le va bien', minutos: 60, euros: 40 },
  { id: 'corte', nombre: 'Corte y peinado', detalle: 'Lavado, corte y secado a tu gusto', minutos: 60, euros: 32 },
  { id: 'corto', nombre: 'Corte corto', detalle: 'Nuca, patillas y textura. También con máquina', minutos: 30, euros: 18 },
  { id: 'raiz', nombre: 'Color de raíz', detalle: 'Tinte sin amoniaco y peinado', minutos: 90, euros: 45 },
  { id: 'mechas', nombre: 'Mechas o balayage', detalle: 'Aclarado a mano, matiz y peinado', minutos: 150, euros: 95 },
  { id: 'evento', nombre: 'Recogido de evento', detalle: 'Para bodas y celebraciones. La prueba se reserva aparte', minutos: 60, euros: 45 },
  { id: 'hidratacion', nombre: 'Ritual de hidratación', detalle: 'Diagnóstico, mascarilla y masaje', minutos: 30, euros: 24 },
];

/** Para los huecos de la galería sin foto: el color que más se parece. */
export const trabajos = [
  { n: 1, texto: 'Bob con flequillo abierto', tono: ['#3a2418', '#6b4330'] },
  { n: 2, texto: 'Rubio ceniza en balayage', tono: ['#8a7356', '#e2d3b4'] },
  { n: 3, texto: 'Pixie con textura', tono: ['#1f1636', '#43355e'] },
  { n: 4, texto: 'Cobre suave', tono: ['#7b3a1e', '#c47447'] },
  { n: 5, texto: 'Ondas largas al agua', tono: ['#4a3426', '#a58463'] },
  { n: 6, texto: 'Platino matizado', tono: ['#b5b0c6', '#f1eef6'] },
];

export const productos = [
  { n: 1, nombre: 'Champú matizador violeta', uso: 'Quita el tono amarillo de rubios y canas', euros: 16.5 },
  { n: 2, nombre: 'Mascarilla reparadora', uso: 'Para pelo teñido o con mechas', euros: 22 },
  { n: 3, nombre: 'Aceite de argán', uso: 'Unas gotas en las puntas y brilla sin pesar', euros: 19.9 },
  { n: 4, nombre: 'Espuma de rizos', uso: 'Define sin dejar el pelo duro', euros: 14 },
  { n: 5, nombre: 'Protector de calor', uso: 'Antes del secador o la plancha', euros: 15.5 },
  { n: 6, nombre: 'Cepillo desenredante', uso: 'Para pelo mojado, sin tirones', euros: 12 },
];

export const dias = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const nombresDias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export const apartados = [
  {
    titulo: 'Servicios y precios',
    detalle: 'Lo que se reserva en tu web',
    ayuda: 'Con IVA: es lo que paga el cliente. Si quitas uno, deja de poder reservarse.',
    campos: servicios.flatMap((s) => [
      precio(`${s.id}.precio`, s.nombre, 'Precio', s.euros),
      siNo(`${s.id}.si`, 'Se puede reservar', true),
    ]),
  },
  {
    titulo: 'Horario',
    detalle: 'Qué días y a qué horas se reserva',
    campos: [
      linea('abre', 'Abres a las', '10:00', { max: 5, obligatorio: true, ayuda: 'Como 09:30' }),
      linea('cierra', 'Cierras a las', '20:00', { max: 5, obligatorio: true, ayuda: 'Como 20:00' }),
      ...dias.map((d, i) => siNo(d, nombresDias[i], i > 0 && i < 6, { grupo: 'Días que abres' })),
      linea('aviso', 'Aviso', '', { max: 100, ayuda: 'Sale arriba del todo. Por ejemplo: "Cerramos del 1 al 15 de agosto".' }),
    ],
  },
  {
    titulo: 'Trabajos',
    detalle: 'Los peinados de tu galería',
    ayuda: 'Pide permiso antes de publicar una foto en la que se vea la cara.',
    campos: trabajos.flatMap((t) => [
      foto(`trabajo${t.n}`, `Foto ${t.n}`, { grupo: `Trabajo ${t.n}` }),
      linea(`trabajo${t.n}.texto`, 'Nombre del peinado', t.texto, { max: 40, grupo: `Trabajo ${t.n}` }),
    ]),
  },
  {
    titulo: 'Tienda',
    detalle: 'Productos para reservar y recoger',
    ayuda: 'Con IVA. Se pagan al recogerlos en el salón.',
    campos: productos.flatMap((p) => {
      const g = `Producto ${p.n}`;
      return [
        linea(`producto${p.n}.nombre`, 'Nombre', p.nombre, { max: 40, grupo: g }),
        linea(`producto${p.n}.uso`, 'Para qué sirve', p.uso, { max: 60, grupo: g }),
        precio(`producto${p.n}.precio`, g, 'Precio', p.euros),
        siNo(`producto${p.n}.hay`, 'Quedan en el salón', true, { grupo: g }),
        foto(`producto${p.n}`, 'Foto', { grupo: g }),
      ];
    }),
  },
  {
    titulo: 'Sobre el salón',
    detalle: 'Tu frase y tu presentación',
    campos: [
      foto('salon', 'Foto del salón o de tu equipo'),
      linea('titular', 'Tu frase', 'Tu pelo, cuidado desde la raíz.', { max: 50, obligatorio: true, ayuda: 'Es lo primero que se lee.' }),
      {
        id: 'sobre', tipo: 'parrafo', texto: 'Cómo trabajáis', max: 300,
        inicial: 'Antes de cortar, miramos cómo está tu cuero cabelludo y hablamos de cómo te peinas cada día. Así sales con un pelo que también te funciona en casa. Color sin amoniaco y siempre con cita.',
      },
    ],
  },
  {
    titulo: 'Contacto',
    detalle: 'Nombre, teléfono y dirección',
    campos: [
      linea('nombre', 'Nombre del salón', 'Susana Quiñones', { max: 40, obligatorio: true }),
      { id: 'telefono', tipo: 'telefono', texto: 'Teléfono', inicial: '600 000 010', obligatorio: true },
      linea('direccion', 'Dirección', 'Terrassa, Barcelona', { max: 60, obligatorio: true }),
      siNo('whatsapp', 'Que me escriban por WhatsApp', true),
      linea('instagram', 'Tu Instagram', 'susanaestilistas', { max: 30, ayuda: 'Sin la @. Déjalo vacío si no tienes.' }),
    ],
  },
];

export const completarFicha = (nube) => completar(apartados, nube);
export const valoresIniciales = completarFicha();
