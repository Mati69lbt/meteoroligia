// Genera tomorrow.json con el clima actual (realtime) y el pronóstico horario de Tomorrow.io (plan gratis: 25/h, 500/día).
// Uso: node scripts/generarTomorrow.mjs
import { writeFile, readFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SALIDA = path.join(__dirname, '..', 'public', 'tomorrow.json')
const ENV_LOCAL = path.join(__dirname, '..', '.env.local')

const TIMEZONE = 'America/Argentina/Buenos_Aires'

const CIUDADES = [
  { nombre: 'Paraná', latitud: -31.7327, longitud: -60.529 },
  { nombre: 'Marcos Juárez', latitud: -32.6978, longitud: -62.1067 },
]

async function cargarApiKey() {
  if (process.env.TOMORROW_API_KEY) return process.env.TOMORROW_API_KEY.trim()
  if (!existsSync(ENV_LOCAL)) return ''
  const texto = await readFile(ENV_LOCAL, 'utf8')
  for (const linea of texto.split(/\r?\n/)) {
    const m = linea.match(/^\s*TOMORROW_API_KEY\s*=\s*(.*)\s*$/)
    if (m) return m[1].trim()
  }
  return ''
}

function aHoraLocal(isoUtc) {
  const fecha = new Date(isoUtc)
  const formateador = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  const partes = formateador.formatToParts(fecha)
  const obtener = (tipo) => partes.find((p) => p.type === tipo)?.value ?? '00'
  return `${obtener('year')}-${obtener('month')}-${obtener('day')}T${obtener('hour')}:${obtener('minute')}:${obtener('second')}`
}

async function pedirJson(url, apiKey) {
  const respuesta = await fetch(url, { headers: { 'accept-encoding': 'deflate, gzip, br' } })
  if (!respuesta.ok) {
    const sinClave = new URL(url)
    sinClave.searchParams.delete('apikey')
    const cuerpo = await respuesta.text().catch(() => '')
    const cuerpoSinClave = apiKey ? cuerpo.split(apiKey).join('***') : cuerpo
    throw new Error(`HTTP ${respuesta.status} al pedir ${sinClave.pathname}${sinClave.search}: ${cuerpoSinClave.slice(0, 300)}`)
  }
  return respuesta.json()
}

function mapearValores(valores) {
  const viento = (valores.windSpeed ?? 0) * 3.6
  const rafagas = valores.windGust !== undefined && valores.windGust !== null ? valores.windGust * 3.6 : null
  const presion = valores.pressureSeaLevel ?? valores.pressureSurfaceLevel ?? null
  return {
    temperatura: valores.temperature,
    sensacion: valores.temperatureApparent,
    humedad: valores.humidity,
    presion,
    nubosidad: valores.cloudCover ?? 0,
    viento,
    direccionViento: valores.windDirection ?? 0,
    rafagas,
    lluvia: valores.precipitationIntensity ?? valores.rainIntensity ?? 0,
    weatherCode: valores.weatherCode ?? 0,
  }
}

function mapearActual(datos) {
  const v = mapearValores(datos.data.values)
  return { time: aHoraLocal(datos.data.time), ...v }
}

function mapearHora(item) {
  const v = mapearValores(item.values)
  return {
    time: aHoraLocal(item.time),
    temperatura: v.temperatura,
    sensacion: v.sensacion,
    lluvia: v.lluvia,
    probabilidad: Math.round(item.values.precipitationProbability ?? 0),
    viento: v.viento,
    direccionViento: v.direccionViento,
    rafagas: v.rafagas,
    humedad: v.humedad,
    nubosidad: v.nubosidad,
    presion: v.presion,
    weatherCode: v.weatherCode,
  }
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
  const apiKey = await cargarApiKey()
  if (!apiKey) {
    console.warn('No hay TOMORROW_API_KEY configurada. Se omite la generación de tomorrow.json.')
    return
  }

  const anterior = await cargarAnterior()
  const prevPorNombre = new Map((anterior?.ciudades ?? []).map((c) => [c.nombre, c]))

  const ciudades = []
  for (const { nombre, latitud, longitud } of CIUDADES) {
    const prev = prevPorNombre.get(nombre) ?? null
    let actual = prev?.actual ?? null
    let horas = prev?.horas ?? null

    try {
      const urlActual = new URL('https://api.tomorrow.io/v4/weather/realtime')
      urlActual.searchParams.set('location', `${latitud},${longitud}`)
      urlActual.searchParams.set('units', 'metric')
      urlActual.searchParams.set('apikey', apiKey)
      actual = mapearActual(await pedirJson(urlActual.toString(), apiKey))
    } catch (err) {
      console.warn(`Error al obtener el clima actual de Tomorrow.io para ${nombre}, se conserva el anterior si existía:`, err.message)
    }

    try {
      const urlPronostico = new URL('https://api.tomorrow.io/v4/weather/forecast')
      urlPronostico.searchParams.set('location', `${latitud},${longitud}`)
      urlPronostico.searchParams.set('units', 'metric')
      urlPronostico.searchParams.set('timesteps', '1h')
      urlPronostico.searchParams.set('apikey', apiKey)
      const datosPronostico = await pedirJson(urlPronostico.toString(), apiKey)
      horas = (datosPronostico.timelines?.hourly ?? []).map(mapearHora)
    } catch (err) {
      console.warn(`Error al obtener el pronóstico de Tomorrow.io para ${nombre}, se conserva el anterior si existía:`, err.message)
    }

    ciudades.push({ nombre, latitud, longitud, actual, horas })
  }

  const salida = {
    generadoEn: new Date().toISOString(),
    ciudades,
  }

  await mkdir(path.dirname(SALIDA), { recursive: true })
  await writeFile(SALIDA, JSON.stringify(salida))
  console.log(`tomorrow.json generado con ${ciudades.length} ciudades en ${SALIDA}`)
}

main()
