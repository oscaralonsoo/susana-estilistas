// La web de la peluquería: lo que se cambia desde la app, las citas y la tienda.
import { completarFicha, dias, productos, servicios, trabajos } from './negocio.js';
import { contarVisita, enviarSolicitud, leerPublico } from './nube.js';

const $ = (s) => document.querySelector(s);
const todos = (s) => document.querySelectorAll(s);
const formato = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
const euros = (centimos) => formato.format(centimos / 100);
const PASO = 30;

function crear(etiqueta, atributos = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (k in e) e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...hijos);
  return e;
}

// --- Datos que cambian en la app ---

let f = completarFicha();

const minutos = (hhmm) => {
  const m = /^(\d{1,2}):?(\d{2})?$/.exec(hhmm.trim());
  return m && m[1] < 24 && (m[2] ?? 0) < 60 ? Number(m[1]) * 60 + Number(m[2] ?? 0) : null;
};
const hora = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
/** El horario del salón. Si lo escrito no se entiende, el de siempre. */
const horario = () => {
  const abre = minutos(f.abre) ?? 600;
  const cierra = minutos(f.cierra) ?? 1200;
  return cierra > abre ? { abre, cierra } : { abre: 600, cierra: 1200 };
};
// getDay(): 0 es domingo.
const abreEl = (fecha) => f[dias[(fecha.getDay() + 6) % 7]];

function pintarDatos() {
  for (const e of todos('[data-dato]')) {
    e.textContent = f[e.dataset.dato];
    (e.closest('[data-opcional]') ?? e).hidden = f[e.dataset.dato] === '';
  }
  // El nombre partido en dos para la portada: la primera palabra y el resto.
  const [primera, ...resto] = f.nombre.trim().split(/\s+/);
  for (const e of todos('[data-nombre-parte]')) e.textContent = e.dataset.nombreParte === '1' ? primera : resto.join(' ');
  const numero = f.telefono.replace(/\s/g, '');
  const completo = numero.startsWith('+') ? numero : `+34${numero}`;
  for (const e of todos('a[data-llamar]')) e.href = `tel:${completo}`;
  for (const e of todos('a[data-whatsapp]')) {
    e.href = `https://wa.me/${completo.slice(1)}`;
    e.hidden = !f.whatsapp || /^\+34[89]/.test(completo);
  }
  for (const e of todos('a[data-mapa]')) {
    e.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.direccion)}`;
  }
  for (const e of todos('a[data-instagram]')) e.href = `https://www.instagram.com/${encodeURIComponent(f.instagram)}`;
  const iniciales = f.nombre.split(/\s+/).filter((p) => /^\p{Lu}/u.test(p)).map((p) => p[0]).join('').slice(0, 3);
  for (const e of todos('[data-iniciales]')) e.textContent = iniciales || f.nombre[0];
  if (document.documentElement.hasAttribute('data-portada')) {
    document.title = `${f.nombre}, peluquería y tricología`;
    pintarHorario();
  }
}

/** "De martes a sábado, de 10:00 a 20:00", juntando los días seguidos. */
function pintarHorario() {
  const nombres = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const tramos = [];
  dias.forEach((d, i) => {
    if (!f[d]) return;
    const ultimo = tramos.at(-1);
    if (ultimo && ultimo[1] === i - 1) ultimo[1] = i; else tramos.push([i, i]);
  });
  const { abre, cierra } = horario();
  const texto = tramos.map(([a, b]) => (a === b ? nombres[a] : b === a + 1 ? `${nombres[a]} y ${nombres[b]}` : `de ${nombres[a]} a ${nombres[b]}`));
  const lista = texto.length > 1 ? `${texto.slice(0, -1).join(', ')} y ${texto.at(-1)}` : texto[0] ?? 'Cerrado por ahora';
  const frase = tramos.length
    ? `${lista[0].toUpperCase()}${lista.slice(1)}, de ${hora(abre)} a ${hora(cierra)}`
    : lista;
  for (const e of todos('[data-horario]')) e.textContent = frase;
}

async function ponerFoto(id) {
  const { imagen } = (await leerPublico(`foto-${id}`)) ?? {};
  if (!imagen) return false;
  const img = document.querySelector(`[data-foto="${id}"]`);
  if (!img) return false;
  img.src = `data:image/jpeg;base64,${imagen}`;
  await img.decode();
  img.hidden = false;
  return true;
}

// --- Pelo dibujado: trazos que caen como un mechón, para cuando no hay foto ---

const paletas = {
  rubio: ['#fff7f2', '#f6e2d6', '#e8c6b4', '#cfa08a', '#a87567'],
  lila: ['#f3eefc', '#d3c2f3', '#a689e4', '#7449d6', '#4a2a9a'],
  castano: ['#d9bc9b', '#ad8b69', '#83624a', '#58402f', '#3a251a'],
  cobre: ['#f5c29c', '#e09663', '#c47447', '#a1552d', '#70341a'],
};
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Cinco tonos entre dos colores, del claro al oscuro. */
const entre = ([claro, oscuro]) => [0, 0.25, 0.5, 0.75, 1].map((t) => {
  const [a, b] = [hex(claro), hex(oscuro)];
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(' ')})`;
});

function dibujarMelena(svg, tonos, n = 1) {
  const [, , w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
  let x = n * 7919 + w;
  const azar = () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const total = Math.round(w / 3.5);
  // Cada dibujo con su caída: hacia un lado u otro, más o menos ondulada.
  const lado = n % 2 ? 1 : -1;
  const cintura = 0.42 + azar() * 0.12;
  const ondulado = 0.14 + azar() * 0.1;
  const trazos = [];
  for (let i = 0; i < total; i++) {
    const t = i / (total - 1);
    const arriba = lerp(0.12 * w, 1.05 * w, t) + (azar() - 0.5) * 24;
    const medio = lerp(cintura * w, (cintura + 0.34) * w, t) + (azar() - 0.5) * 10;
    const abajo = lerp(-0.12 * w, 1.02 * w, t) + (azar() - 0.5) * 40;
    const onda = lado * w * (ondulado + azar() * 0.06);
    const d = `M${arriba.toFixed(1)} -20C${(medio - onda).toFixed(1)} ${(h * 0.34).toFixed(1)} ${(medio + onda).toFixed(1)} ${(h * 0.62).toFixed(1)} ${abajo.toFixed(1)} ${h + 20}`;
    // Más brillo en el centro del mechón, como la luz sobre el pelo.
    const brillo = 1 - Math.abs(t - 0.45) * 1.6 + (azar() - 0.5) * 0.9;
    const tono = tonos[Math.max(0, Math.min(4, Math.round((1 - brillo) * 4)))];
    const grueso = (0.6 + azar() * 2.2).toFixed(2);
    trazos.push(`<path d="${d}" stroke="${tono}" stroke-width="${grueso}" opacity="${(0.55 + azar() * 0.45).toFixed(2)}" pathLength="1" style="--r:${(azar() * 0.7).toFixed(2)}s"/>`);
  }
  svg.innerHTML = `<g fill="none" stroke-linecap="round">${trazos.join('')}</g>`;
}

todos('svg[data-melena]').forEach((svg, i) => dibujarMelena(svg, paletas[svg.dataset.melena], i + 1));

// --- Galería ---

function pintarGaleria() {
  $('#galeria').replaceChildren(...trabajos.map((t) => {
    const texto = f[`trabajo${t.n}.texto`];
    // Foto libre de ejemplo hasta que el salón suba la suya desde la app.
    const img = crear('img', { alt: texto, src: `fotos/trabajo${t.n}.jpg`, loading: 'lazy' });
    img.dataset.foto = `trabajo${t.n}`;
    const dibujo = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    dibujo.setAttribute('viewBox', '0 0 300 400');
    dibujo.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    dibujo.setAttribute('aria-hidden', 'true');
    dibujo.classList.add('melena');
    dibujarMelena(dibujo, entre([t.tono[1], t.tono[0]]), t.n);
    const li = crear('li', { className: 'con-foto', style: `--de:${t.tono[1]};--a:${t.tono[0]}` }, crear('figure', {},
      crear('div', { className: 'mechon' }, dibujo, img), crear('figcaption', {}, texto)));
    li.hidden = !texto && !f[`trabajo${t.n}`];
    return li;
  }));
}

// --- Reservas ---

let ocupado = {};
const cita = { servicio: null, dia: null, hora: null };
const elegido = () => servicios.find((s) => s.id === cita.servicio);
/** "sábado 12 de diciembre" */
const diaLargo = (d) => {
  const x = new Date(`${d}T12:00`);
  const semana = new Intl.DateTimeFormat('es-ES', { weekday: 'long' }).format(x);
  const mes = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(x);
  return `${semana} ${x.getDate()} de ${mes}`;
};
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function radio(nombre, valor, marcado, contenido, alElegir) {
  const r = crear('input', { type: 'radio', name: nombre, value: valor, checked: marcado });
  r.addEventListener('change', alElegir);
  return crear('label', {}, r, contenido);
}

function pintarServicios() {
  const lista = servicios.filter((s) => f[`${s.id}.si`]);
  if (!lista.some((s) => s.id === cita.servicio)) cita.servicio = null;
  $('#servicios-lista').replaceChildren(...lista.map((s) => radio('servicio', s.id, cita.servicio === s.id,
    crear('span', { className: 'servicio' },
      crear('b', {}, s.nombre),
      crear('span', { className: 'precio' }, euros(f[`${s.id}.precio`])),
      crear('span', { className: 'detalle' }, `${s.detalle}. ${s.minutos < 60 ? `${s.minutos} min` : `${s.minutos / 60} h`.replace('.5', ' y media')}`)),
    () => { cita.servicio = s.id; pintarHoras(); })));
}

/** Medias horas libres de un día para un servicio de [largo] minutos. */
function libres(dia, largo) {
  const { abre, cierra } = horario();
  const pillado = new Set(ocupado[iso(dia)] ?? []);
  const ahora = new Date();
  const hoy = iso(dia) === iso(ahora);
  const margen = ahora.getHours() * 60 + ahora.getMinutes() + 60;
  const salen = [];
  for (let m = abre; m + largo <= cierra; m += PASO) {
    if (hoy && m < margen) continue;
    let cabe = true;
    for (let x = m; x < m + largo; x += PASO) if (pillado.has(hora(x))) cabe = false;
    salen.push({ m, cabe });
  }
  return salen;
}

function pintarDias() {
  const quince = [];
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  for (let i = 0; quince.length < 14 && i < 40; i++, d.setDate(d.getDate() + 1)) {
    if (abreEl(d)) quince.push(new Date(d));
  }
  if (!quince.some((x) => iso(x) === cita.dia)) cita.dia = quince[0] && iso(quince[0]);
  const corto = new Intl.DateTimeFormat('es-ES', { weekday: 'short' });
  const mes = new Intl.DateTimeFormat('es-ES', { month: 'short' });
  $('#dias').replaceChildren(...quince.map((x) => radio('dia', iso(x), cita.dia === iso(x),
    crear('span', { className: 'dia' }, crear('small', {}, corto.format(x).replace('.', '')), crear('b', {}, x.getDate()), crear('small', {}, mes.format(x).replace('.', ''))),
    () => { cita.dia = iso(x); pintarHoras(); })));
}

function pintarHoras() {
  otraCita();
  const s = elegido();
  const caja = $('#horas');
  if (!s) return caja.replaceChildren(crear('p', { className: 'vacio' }, 'Primero elige qué te hacemos.'));
  if (!cita.dia) return caja.replaceChildren(crear('p', { className: 'vacio' }, 'No quedan huecos en las próximas semanas. Llámanos y lo miramos.'));
  const huecos = libres(new Date(`${cita.dia}T12:00`), s.minutos);
  if (!huecos.some((h) => h.cabe)) cita.hora = null;
  if (!huecos.some((h) => h.cabe && hora(h.m) === cita.hora)) cita.hora = null;
  caja.replaceChildren(...(huecos.some((h) => h.cabe)
    ? huecos.map(({ m, cabe }) => {
      const l = radio('hora', hora(m), cita.hora === hora(m), crear('span', {}, hora(m)), () => { cita.hora = hora(m); pintarResumen(); });
      l.querySelector('input').disabled = !cabe;
      if (!cabe) l.title = 'Ocupada';
      return l;
    })
    : [crear('p', { className: 'vacio' }, 'Ese día ya está completo. Prueba con otro.')]));
  pintarResumen();
}

function pintarResumen() {
  const s = elegido();
  const listo = s && cita.dia && cita.hora;
  $('#paso-datos').classList.toggle('apagado', !listo);
  const r = $('#resumen-cita');
  if (!r) return;
  const dia = cita.dia && diaLargo(cita.dia);
  r.textContent = listo ? `${s.nombre}, el ${dia} a las ${cita.hora}. ${euros(f[`${s.id}.precio`])}.` : 'Elige servicio, día y hora.';
  $('#form-cita .boton').disabled = !listo;
}

/** Las tarjetas de "Lo que hacemos": qué incluye cada una y desde cuánto. */
const deTipo = (li) => servicios.filter((s) => li.dataset.tipo.split(' ').includes(s.id) && f[`${s.id}.si`]);

function pintarTipos() {
  for (const li of todos('[data-tipo]')) {
    const lista = deTipo(li);
    li.hidden = !lista.length;
    if (!lista.length) continue;
    li.querySelector('.cuales').textContent = lista.map((s) => s.nombre).join(', ');
    li.querySelector('.desde').textContent = `Desde ${euros(Math.min(...lista.map((s) => f[`${s.id}.precio`])))}`;
    li.querySelector('a').setAttribute('aria-label', `Reservar ${li.querySelector('h3').textContent.toLowerCase()}`);
  }
}

for (const li of todos('[data-tipo]')) {
  li.querySelector('a').addEventListener('click', () => {
    const [primero] = deTipo(li);
    if (!primero || $('#form-cita').hidden) return;
    otraCita();
    cita.servicio = primero.id;
    pintarServicios();
    pintarHoras();
  });
}

// --- Formularios ---

const errores = {
  nombre: (v) => (v ? '' : 'Escribe tu nombre.'),
  telefono: (v) => (/^\+?\d{9,15}$/.test(v.replace(/[\s.\-()]/g, '')) ? '' : 'Escribe un teléfono de 9 cifras.'),
};

/** Nombre, teléfono y nota. [preparar] añade lo demás; [hecho] dice qué ha pasado. */
function montarDatos(caja, form, { boton, nota, preparar, hecho, alterminar }) {
  const campo = (nombre, texto, extra) => {
    const idFallo = `${form.id}-${nombre}-fallo`;
    const entrada = crear(nombre === 'texto' ? 'textarea' : 'input', { name: nombre, ...extra });
    entrada.setAttribute('aria-describedby', idFallo);
    entrada.addEventListener('input', () => marcar(entrada, ''));
    return crear('div', { className: 'campo' }, crear('label', {}, texto, entrada), crear('p', { className: 'fallo', id: idFallo, hidden: true }));
  };
  const marcar = (entrada, fallo) => {
    const p = document.getElementById(entrada.getAttribute('aria-describedby'));
    entrada.setAttribute('aria-invalid', String(Boolean(fallo)));
    p.textContent = fallo;
    p.hidden = !fallo;
  };
  const trampa = crear('input', { name: 'web', tabIndex: -1, autocomplete: 'off' });
  const caja2 = crear('div', { className: 'trampa' }, crear('label', {}, 'No rellenar', trampa));
  caja2.setAttribute('aria-hidden', 'true');
  const enviar = crear('button', { className: 'boton', type: 'submit' }, boton);
  const aviso = crear('p', { className: 'fallo', hidden: true });
  aviso.setAttribute('role', 'alert');
  caja.append(
    crear('div', { className: 'dos' },
      campo('nombre', 'Tu nombre', { autocomplete: 'name', maxLength: 80 }),
      campo('telefono', 'Tu móvil', { type: 'tel', autocomplete: 'tel', maxLength: 25 })),
    campo('texto', nota, { maxLength: 500, rows: 2 }),
    caja2, enviar, aviso,
    crear('p', { className: 'legal' }, 'Solo usamos tus datos para esto. ', crear('a', { href: 'privacidad.html' }, 'Privacidad')),
  );

  let ultimo = {};
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const leer = (n) => form.elements[n].value.trim();
    let primero;
    for (const n of ['nombre', 'telefono']) {
      const fallo = errores[n](leer(n));
      marcar(form.elements[n], fallo);
      if (fallo) primero ??= form.elements[n];
    }
    if (primero) return primero.focus();
    const datos = preparar({
      nombre: leer('nombre'),
      telefono: leer('telefono').replace(/[^\d+]/g, '').replace(/(\d{3})(\d{3})(\d{3})$/, ' $1 $2 $3').trim(),
      nota: leer('texto'),
    });
    const huella = JSON.stringify(datos);
    if (ultimo.huella !== huella) ultimo = { huella, id: crypto.randomUUID() };
    const textoBoton = enviar.textContent;
    enviar.disabled = true;
    enviar.textContent = 'Enviando…';
    aviso.hidden = true;
    try {
      if (!trampa.value) await enviarSolicitud(ultimo.id, datos);
      const ok = crear('div', { className: 'hecho', tabIndex: -1 }, crear('strong', {}, hecho(datos)), `Te escribiremos al ${datos.telefono} para confirmarlo.`);
      alterminar?.(ok);
      ok.focus();
    } catch {
      enviar.disabled = false;
      enviar.textContent = textoBoton;
      aviso.textContent = 'No se ha podido enviar. Vuelve a probar o llámanos.';
      aviso.hidden = false;
    }
  });
}

function montarCita() {
  const caja = $('#datos-cita');
  caja.replaceChildren(crear('p', { id: 'resumen-cita', className: 'resumen' }));
  montarDatos(caja, $('#form-cita'), {
    boton: 'Pedir la cita',
    nota: '¿Algo que debamos saber? (opcional)',
    preparar: ({ nota, ...d }) => {
      const s = elegido();
      const dia = diaLargo(cita.dia);
      return {
        ...d,
        tipo: 'cita',
        cita: `${cita.dia}T${cita.hora}`,
        duracion: s.minutos,
        precio: f[`${s.id}.precio`] || undefined,
        texto: `${s.nombre}, el ${dia} a las ${cita.hora}.${nota ? `\n\n${nota}` : ''}`,
      };
    },
    hecho: () => 'Cita pedida',
    alterminar: (ok) => {
      // Queda apuntada en esta página para que no la vuelva a pedir otra persona.
      const s = elegido();
      const [h, m] = cita.hora.split(':').map(Number);
      const lista = ocupado[cita.dia] ??= [];
      for (let x = h * 60 + m; x < h * 60 + m + s.minutos; x += PASO) lista.push(hora(x));
      $('#form-cita').hidden = true;
      $('#form-cita').after(ok);
      const otra = crear('button', { type: 'button', className: 'boton suave' }, 'Pedir otra cita');
      ok.append(otra);
      otra.addEventListener('click', () => {
        ok.remove();
        cita.hora = null;
        $('#form-cita').hidden = false;
        montarCita();
        pintarHoras();
      });
    },
  });
}

/** Si ha pedido una y cambia algo, vuelve al formulario. */
function otraCita() {
  const hecho = $('#reservar .hecho');
  if (hecho) hecho.querySelector('button')?.click();
}

// --- Tienda ---

const cesta = new Map();

function pintarProductos() {
  $('#productos').replaceChildren(...productos.map((p) => {
    const nombre = f[`producto${p.n}.nombre`];
    const hay = f[`producto${p.n}.hay`];
    const img = crear('img', { alt: '', hidden: true, loading: 'lazy' });
    img.dataset.foto = `producto${p.n}`;
    const cuenta = crear('output', {}, String(cesta.get(p.n) ?? 0));
    const boton = (signo, paso, texto) => {
      const b = crear('button', { type: 'button', disabled: !hay }, signo);
      b.setAttribute('aria-label', `${texto} ${nombre}`);
      b.addEventListener('click', () => {
        const n = Math.max(0, Math.min(9, (cesta.get(p.n) ?? 0) + paso));
        n ? cesta.set(p.n, n) : cesta.delete(p.n);
        cuenta.value = String(n);
        pintarCesta();
      });
      return b;
    };
    const li = crear('li', { className: hay ? '' : 'agotado' },
      crear('div', { className: 'frasco' }, img),
      crear('div', { className: 'producto' }, crear('b', {}, nombre), crear('span', {}, f[`producto${p.n}.uso`])),
      crear('span', { className: 'precio' }, euros(f[`producto${p.n}.precio`])),
      hay
        ? crear('div', { className: 'contador' }, boton('−', -1, 'Quitar un'), cuenta, boton('+', 1, 'Añadir un'))
        : crear('span', { className: 'sin' }, 'Agotado'));
    li.hidden = !nombre;
    return li;
  }));
}

const lineas = () => [...cesta].map(([n, c]) => ({ n, c, nombre: f[`producto${n}.nombre`], precio: f[`producto${n}.precio`] }));

function pintarCesta() {
  const l = lineas();
  const total = l.reduce((s, x) => s + x.c * x.precio, 0);
  const unidades = l.reduce((s, x) => s + x.c, 0);
  $('#cesta').hidden = !unidades && !$('#tienda .hecho');
  $('#cesta-cuenta').textContent = unidades === 1 ? '1 producto' : `${unidades} productos`;
  $('#cesta-euros').textContent = euros(total);
  if ($('#form-pedido').hidden) $('#cesta-seguir').hidden = !unidades;
  $('#cesta-cancelar').hidden = !unidades;
  const enviar = $('#form-pedido .boton');
  if (enviar) enviar.disabled = !unidades;
  $('#tienda .hecho')?.remove();
}

function montarPedido() {
  const form = $('#form-pedido');
  montarDatos(form, form, {
    boton: 'Reservar productos',
    nota: '¿Cuándo pasarás a por ellos? (opcional)',
    preparar: ({ nota, ...d }) => {
      const l = lineas();
      return {
        ...d,
        tipo: 'pedido',
        precio: l.reduce((s, x) => s + x.c * x.precio, 0),
        texto: `${l.map((x) => `${x.c} × ${x.nombre}`).join('\n')}${nota ? `\n\n${nota}` : ''}`,
      };
    },
    hecho: () => 'Productos apartados',
    alterminar: (ok) => {
      cesta.clear();
      pintarProductos();
      const nuevo = crear('form', { id: 'form-pedido', className: 'datos', noValidate: true, hidden: true });
      form.replaceWith(nuevo);
      montarPedido();
      $('#cesta-seguir').hidden = true;
      $('#cesta-cancelar').hidden = true;
      $('#cesta').append(ok);
      $('#cesta .cesta-total').hidden = true;
    },
  });
}

$('#cesta-seguir')?.addEventListener('click', () => {
  $('#cesta-seguir').hidden = true;
  $('#form-pedido').hidden = false;
  $('#form-pedido').elements.nombre.focus();
});
// Cancelar: se vacía la cesta y desaparece el resumen del pedido.
$('#cesta-cancelar')?.addEventListener('click', () => {
  cesta.clear();
  pintarProductos();
  const form = $('#form-pedido');
  form.reset();
  form.hidden = true;
  for (const e of form.querySelectorAll('[aria-invalid]')) e.removeAttribute('aria-invalid');
  for (const e of form.querySelectorAll('.fallo')) e.hidden = true;
  pintarCesta();
  $('#productos-t').scrollIntoView({ block: 'start' });
});
$('#productos')?.addEventListener('click', () => { $('#cesta .cesta-total').hidden = false; });

// --- Arranque ---

function pintarTodo() {
  pintarDatos();
  if (!$('#form-cita')) return;
  pintarGaleria();
  pintarTipos();
  pintarServicios();
  pintarDias();
  pintarHoras();
  pintarProductos();
  pintarCesta();
}

pintarTodo();
if ($('#form-cita')) {
  montarCita();
  montarPedido();
  pintarResumen();
  contarVisita();
}

let conectada = true;
try {
  const [web, agenda] = await Promise.all([leerPublico('web'), leerPublico('agenda').catch(() => undefined)]);
  f = completarFicha(web?.valores);
  ocupado = agenda?.ocupado ?? {};
} catch {
  conectada = false;
}
pintarTodo();
if ($('#form-cita') && !conectada) {
  // Sin saber qué horas están cogidas, mejor no dejar reservar.
  $('#form-cita').hidden = true;
  $('#sin-reservas').hidden = false;
}
const fotos = ['salon', ...trabajos.map((t) => `trabajo${t.n}`), ...productos.map((p) => `producto${p.n}`)];
for (const id of fotos) {
  if (f[id] > 0) {
    ponerFoto(id).then((si) => {
      if (si) document.querySelector(`[data-foto="${id}"]`).closest('li, figure')?.classList.add('con-foto');
    }).catch(() => {});
  }
}
