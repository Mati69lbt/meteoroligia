// Genera smn.json a partir de datos abiertos del SMN (estaciones, pronóstico a 5 días y medición actual).
// Uso: node scripts/generarSmn.mjs
import { writeFile, readFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SALIDA = path.join(__dirname, '..', 'public', 'smn.json')

const URL_ESTACIONES = 'https://ssl.smn.gob.ar/dpd/descarga_opendata.php?file=observaciones/estaciones_smn.txt'
const URL_PRONOSTICO = (fecha) => `https://ssl.smn.gob.ar/dpd/descarga_opendata.php?file=pron5d/pron${fecha}.txt`
const URL_MEDICION = 'https://ssl.smn.gob.ar/dpd/zipopendata.php?dato=tiepre'

const MESES_ABREV = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']
const MESES_LARGOS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

const DIRECCIONES_GRADOS = {
  NORTE: 0,
  NORESTE: 45,
  ESTE: 90,
  SUDESTE: 135,
  SUR: 180,
  SUDOESTE: 225,
  OESTE: 270,
  NOROESTE: 315,
  CALMA: null,
}

const RAIN_ABSURDA_MM = 300

const aliasManual = new Map([['AEROPARQUE BUENOS AIRES', 'AEROPARQUE AERO']])

function normalizar(nombre) {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function gradosMinutosADecimal(grados, minutos) {
  const abs = Math.abs(grados) + minutos / 60
  return grados < 0 ? -abs : abs
}

async function descargarTexto(url, encoding = 'utf8') {
  const respuesta = await fetch(url)
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status} al pedir ${url}`)
  const buffer = Buffer.from(await respuesta.arrayBuffer())
  return new TextDecoder(encoding).decode(buffer)
}

async function descargarBinario(url) {
  const respuesta = await fetch(url)
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status} al pedir ${url}`)
  return Buffer.from(await respuesta.arrayBuffer())
}

function fechaArgentinaHoy(diasAtras = 0) {
  const ahora = new Date(Date.now() - diasAtras * 86400000)
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(ahora)
  const obtener = (tipo) => partes.find((p) => p.type === tipo)?.value ?? '00'
  return `${obtener('year')}${obtener('month')}${obtener('day')}`
}

// --- Estaciones (lista base con coordenadas) ---

function parsearEstaciones(texto) {
  const lineas = texto.split(/\r?\n/).slice(2).filter((l) => l.trim())
  const estaciones = []
  const descartadas = []
  for (const linea of lineas) {
    const nombreOriginal = linea.slice(0, 31).trim()
    const resto = linea.slice(68).trim().split(/\s+/)
    if (resto.length < 7) {
      descartadas.push(nombreOriginal || linea.trim())
      continue
    }
    const [latGrados, latMin, lonGrados, lonMin] = resto
    estaciones.push({
      nombreOriginal,
      nombreNormalizado: normalizar(nombreOriginal),
      latitud: gradosMinutosADecimal(Number(latGrados), Number(latMin)),
      longitud: gradosMinutosADecimal(Number(lonGrados), Number(lonMin)),
    })
  }
  return { estaciones, descartadas }
}

function construirRegistro(estaciones) {
  const registro = new Map()
  for (const est of estaciones) {
    registro.set(est.nombreNormalizado, est)
  }
  const aliasAsignado = new Map()
  const aliasConflicto = new Set()
  for (const est of estaciones) {
    const sufijo = est.nombreNormalizado.match(/^(.+) (AERO|OBSERVATORIO)$/)
    if (!sufijo) continue
    const alias = sufijo[1]
    if (registro.has(alias)) continue
    if (aliasAsignado.has(alias) && aliasAsignado.get(alias) !== est.nombreNormalizado) {
      aliasConflicto.add(alias)
      continue
    }
    aliasAsignado.set(alias, est.nombreNormalizado)
  }
  for (const [alias, destino] of aliasAsignado) {
    if (aliasConflicto.has(alias)) continue
    registro.set(alias, registro.get(destino))
  }
  for (const [alias, destino] of aliasManual) {
    if (registro.has(destino)) registro.set(alias, registro.get(destino))
  }
  for (const est of estaciones) {
    est.claves = [est.nombreNormalizado]
  }
  for (const [clave, est] of registro) {
    if (clave !== est.nombreNormalizado && !est.claves.includes(clave)) {
      est.claves.push(clave)
    }
  }
  return registro
}

function buscarPorClaves(mapa, est) {
  for (const clave of est.claves) {
    if (mapa.has(clave)) return { clave, datos: mapa.get(clave) }
  }
  return null
}

// --- Pronóstico a 5 días ---

const REGEX_LINEA_PRON =
  /^\s*(\d{2})\/([A-Z]{3})\/(\d{4})\s+(\d{2})Hs\.\s+(-?\d+(?:\.\d+)?)\s+(\d+)\s*\|\s*(\d+)\s+(-?\d+(?:\.\d+)?)\s*$/

function parsearPronostico(texto) {
  const porEstacion = new Map()
  const avisos = []
  let estacionActual = null
  for (const linea of texto.split(/\r?\n/)) {
    const nombreEstacion = linea.match(/^([A-Z][A-Z_]*)\s*$/)
    if (nombreEstacion) {
      estacionActual = normalizar(nombreEstacion[1])
      if (!porEstacion.has(estacionActual)) porEstacion.set(estacionActual, [])
      continue
    }
    const m = linea.match(REGEX_LINEA_PRON)
    if (!m || !estacionActual) continue
    const [, dia, mesAbrev, anio, hora, temperatura, direccion, viento, lluviaCruda] = m
    const mesIndice = MESES_ABREV.indexOf(mesAbrev)
    if (mesIndice === -1) continue
    let lluvia = Number(lluviaCruda)
    if (lluvia > RAIN_ABSURDA_MM) {
      avisos.push(`Lluvia absurda descartada: ${estacionActual} ${dia}/${mesAbrev}/${anio} ${hora}Hs -> ${lluvia}mm`)
      lluvia = 0
    }
    const time = `${anio}-${String(mesIndice + 1).padStart(2, '0')}-${dia}T${hora}:00:00`
    porEstacion.get(estacionActual).push({
      time,
      temperatura: Number(temperatura),
      lluvia,
      viento: Number(viento),
      direccionViento: Number(direccion),
    })
  }
  return { porEstacion, avisos }
}

// --- Medición actual ---

function parsearZipSimple(buffer) {
  const method = buffer.readUInt16LE(8)
  const compSize = buffer.readUInt32LE(18)
  const nameLen = buffer.readUInt16LE(26)
  const extraLen = buffer.readUInt16LE(28)
  const dataStart = 30 + nameLen + extraLen
  const datosComprimidos = buffer.subarray(dataStart, dataStart + compSize)
  const datos = method === 0 ? datosComprimidos : zlib.inflateRawSync(datosComprimidos)
  return new TextDecoder('iso-8859-1').decode(datos)
}

const MAPA_ESTADOS_SIN_DATO = new Set(['no se calcula'])

function parsearMedicion(texto) {
  const porEstacion = new Map()
  for (const linea of texto.split(/\r?\n/)) {
    if (!linea.trim()) continue
    const campos = linea.split(';')
    if (campos.length < 10) continue
    const [nombreCrudo, fechaCruda, hora, estado, visibilidadCruda, temperaturaCruda, sensacionCruda, humedadCruda, vientoCrudo, presionCruda] = campos

    const nombre = nombreCrudo.trim()
    const mesIndice = MESES_LARGOS.findIndex((m) => fechaCruda.toLowerCase().includes(`-${m}-`))
    const [diaStr, , anioStr] = fechaCruda.split('-')
    const fecha = mesIndice === -1 ? null : `${anioStr}-${String(mesIndice + 1).padStart(2, '0')}-${diaStr.padStart(2, '0')}`

    const visMatch = visibilidadCruda.trim().match(/([\d.]+)\s*(km|mts)/i)
    const visibilidad = visMatch
      ? visMatch[2].toLowerCase() === 'mts'
        ? Number(visMatch[1]) / 1000
        : Number(visMatch[1])
      : null

    const sensacionTexto = sensacionCruda.trim()
    const sensacionTermica = MAPA_ESTADOS_SIN_DATO.has(sensacionTexto.toLowerCase()) ? null : Number(sensacionTexto)

    const vientoMatch = vientoCrudo.trim().match(/^(\p{L}+)(?:\s+(\d+))?$/u)
    let direccionViento = null
    let velocidadViento = null
    if (vientoMatch) {
      const clave = normalizar(vientoMatch[1])
      direccionViento = clave in DIRECCIONES_GRADOS ? DIRECCIONES_GRADOS[clave] : null
      velocidadViento = vientoMatch[2] !== undefined ? Number(vientoMatch[2]) : null
    }

    const presionTexto = presionCruda.trim().split('/')[0].trim()

    porEstacion.set(normalizar(nombre), {
      nombre,
      fecha,
      hora: hora.trim(),
      estado: estado.trim(),
      temperatura: Number(temperaturaCruda),
      sensacionTermica,
      humedad: Number(humedadCruda),
      direccionViento,
      velocidadViento,
      presion: presionTexto ? Number(presionTexto) : null,
      visibilidad,
    })
  }
  return porEstacion
}

// --- Orquestación ---

async function obtenerPronosticoTexto() {
  for (const diasAtras of [0, 1]) {
    const fecha = fechaArgentinaHoy(diasAtras)
    try {
      const texto = await descargarTexto(URL_PRONOSTICO(fecha), 'iso-8859-1')
      if (texto.includes('no existe')) continue
      if (!texto.includes('FECHA')) continue
      return texto
    } catch {
      continue
    }
  }
  return null
}

async function cargarAnterior() {
  if (!existsSync(SALIDA)) return null
  try {
    return JSON.parse(await readFile(SALIDA, 'utf8'))
  } catch {
    return null
  }
}

async function main() {
  const anterior = await cargarAnterior()
  const prevPorNombre = new Map((anterior?.estaciones ?? []).map((e) => [normalizar(e.nombre), e]))

  let estacionesTexto
  try {
    estacionesTexto = await descargarTexto(URL_ESTACIONES, 'iso-8859-1')
  } catch (err) {
    console.error('No se pudo descargar la lista de estaciones, se aborta sin tocar smn.json:', err.message)
    process.exitCode = 1
    return
  }
  const { estaciones, descartadas } = parsearEstaciones(estacionesTexto)
  if (descartadas.length > 0) {
    console.warn('Filas de estaciones descartadas por formato inesperado:', descartadas)
  }
  const registro = construirRegistro(estaciones)

  let pronosticoOk = false
  let porEstacionPron = new Map()
  try {
    const texto = await obtenerPronosticoTexto()
    if (texto) {
      const resultado = parsearPronostico(texto)
      porEstacionPron = resultado.porEstacion
      if (resultado.avisos.length > 0) console.warn(resultado.avisos.join('\n'))
      pronosticoOk = true
    } else {
      console.warn('No se pudo obtener el pronóstico (ni hoy ni ayer). Se conserva el pronóstico anterior si existía.')
    }
  } catch (err) {
    console.warn('Error al procesar el pronóstico, se conserva el anterior si existía:', err.message)
  }

  let medicionOk = false
  let porEstacionMedicion = new Map()
  try {
    const zip = await descargarBinario(URL_MEDICION)
    const texto = parsearZipSimple(zip)
    porEstacionMedicion = parsearMedicion(texto)
    medicionOk = true
  } catch (err) {
    console.warn('Error al procesar la medición actual, se conserva la anterior si existía:', err.message)
  }

  const nombresEmparejadosPron = new Set()
  const nombresEmparejadosMedicion = new Set()

  const resultado = []
  for (const est of estaciones) {
    const prev = prevPorNombre.get(est.nombreNormalizado)

    let pronostico = null
    if (pronosticoOk) {
      const encontrado = buscarPorClaves(porEstacionPron, est)
      if (encontrado) {
        nombresEmparejadosPron.add(encontrado.clave)
        pronostico = encontrado.datos
      }
    } else {
      pronostico = prev?.pronostico ?? null
    }

    let medicion = null
    if (medicionOk) {
      const encontrado = buscarPorClaves(porEstacionMedicion, est)
      if (encontrado) {
        nombresEmparejadosMedicion.add(encontrado.clave)
        medicion = encontrado.datos
      }
    } else {
      medicion = prev?.medicion ?? null
    }

    if (!pronostico && !medicion) continue

    resultado.push({
      nombre: medicion?.nombre ?? est.nombreOriginal,
      latitud: est.latitud,
      longitud: est.longitud,
      medicion,
      pronostico,
    })
  }

  const pronNoEmparejados = pronosticoOk
    ? [...porEstacionPron.keys()].filter((n) => !nombresEmparejadosPron.has(n) && !registro.has(n))
    : []
  const medicionNoEmparejados = medicionOk
    ? [...porEstacionMedicion.keys()].filter((n) => !nombresEmparejadosMedicion.has(n) && !registro.has(n))
    : []

  if (pronNoEmparejados.length > 0) {
    console.warn('Estaciones del pronóstico sin emparejar con la lista de estaciones:', pronNoEmparejados)
  }
  if (medicionNoEmparejados.length > 0) {
    console.warn('Estaciones de la medición actual sin emparejar con la lista de estaciones:', medicionNoEmparejados)
  }

  const salida = {
    generadoEn: new Date().toISOString(),
    estaciones: resultado,
  }

  await mkdir(path.dirname(SALIDA), { recursive: true })
  await writeFile(SALIDA, JSON.stringify(salida))
  console.log(`smn.json generado con ${resultado.length} estaciones en ${SALIDA}`)
}

main()
