// Genera openweather.json con el clima actual y el pronóstico cada 3h de OpenWeatherMap (plan gratis: /weather + /forecast).
// Uso: node scripts/generarOpenWeather.mjs
import { writeFile, readFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SALIDA = path.join(__dirname, '..', 'public', 'openweather.json')
const ENV_LOCAL = path.join(__dirname, '..', '.env.local')

const TIMEZONE = 'America/Argentina/Buenos_Aires'

const CIUDADES = [
  { nombre: 'Paraná', latitud: -31.7327, longitud: -60.529 },
  { nombre: 'Marcos Juárez', latitud: -32.6978, longitud: -62.1067 },
]

async function cargarApiKey() {
  if (process.env.OPENWEATHER_API_KEY) return process.env.OPENWEATHER_API_KEY.trim()
  if (!existsSync(ENV_LOCAL)) return ''
  const texto = await readFile(ENV_LOCAL, 'utf8')
  for (const linea of texto.split(/\r?\n/)) {
    const m = linea.match(/^\s*OPENWEATHER_API_KEY\s*=\s*(.*)\s*$/)
    if (m) return m[1].trim()
  }
  return ''
}

function aHoraLocal(unixSegundos) {
  const fecha = new Date(unixSegundos * 1000)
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

async function pedirJson(url) {
  const respuesta = await fetch(url)
  if (!respuesta.ok) {
    const sinClave = new URL(url)
    sinClave.searchParams.delete('appid')
    throw new Error(`HTTP ${respuesta.status} al pedir ${sinClave.pathname}${sinClave.search}`)
  }
  return respuesta.json()
}

function mapearActual(datos) {
  const viento = datos.wind ?? {}
  return {
    time: aHoraLocal(datos.dt),
    temperatura: datos.main.temp,
    sensacion: datos.main.feels_like,
    humedad: datos.main.humidity,
    presion: datos.main.pressure,
    nubosidad: datos.clouds?.all ?? 0,
    viento: (viento.speed ?? 0) * 3.6,
    direccionViento: viento.deg ?? 0,
    rafagas: viento.gust !== undefined ? viento.gust * 3.6 : null,
    lluvia: datos.rain?.['1h'] ?? 0,
    descripcion: datos.weather?.[0]?.description ?? '',
    icono: datos.weather?.[0]?.icon ?? '',
  }
}

function mapearHora(item) {
  const viento = item.wind ?? {}
  return {
    time: aHoraLocal(item.dt),
    temperatura: item.main.temp,
    sensacion: item.main.feels_like,
    lluvia: item.rain?.['3h'] ?? 0,
    probabilidad: Math.round((item.pop ?? 0) * 100),
    viento: (viento.speed ?? 0) * 3.6,
    direccionViento: viento.deg ?? 0,
    rafagas: viento.gust !== undefined ? viento.gust * 3.6 : null,
    humedad: item.main.humidity,
    nubosidad: item.clouds?.all ?? 0,
    presion: item.main.pressure,
    descripcion: item.weather?.[0]?.description ?? '',
    icono: item.weather?.[0]?.icon ?? '',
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
    console.warn('No hay OPENWEATHER_API_KEY configurada. Se omite la generación de openweather.json.')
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
      const urlActual = new URL('https://api.openweathermap.org/data/2.5/weather')
      urlActual.searchParams.set('lat', String(latitud))
      urlActual.searchParams.set('lon', String(longitud))
      urlActual.searchParams.set('units', 'metric')
      urlActual.searchParams.set('lang', 'es')
      urlActual.searchParams.set('appid', apiKey)
      actual = mapearActual(await pedirJson(urlActual.toString()))
    } catch (err) {
      console.warn(`Error al obtener el clima actual de OpenWeather para ${nombre}, se conserva el anterior si existía:`, err.message)
    }

    try {
      const urlPronostico = new URL('https://api.openweathermap.org/data/2.5/forecast')
      urlPronostico.searchParams.set('lat', String(latitud))
      urlPronostico.searchParams.set('lon', String(longitud))
      urlPronostico.searchParams.set('units', 'metric')
      urlPronostico.searchParams.set('lang', 'es')
      urlPronostico.searchParams.set('appid', apiKey)
      const datosPronostico = await pedirJson(urlPronostico.toString())
      horas = (datosPronostico.list ?? []).map(mapearHora)
    } catch (err) {
      console.warn(`Error al obtener el pronóstico de OpenWeather para ${nombre}, se conserva el anterior si existía:`, err.message)
    }

    ciudades.push({ nombre, latitud, longitud, actual, horas })
  }

  const salida = {
    generadoEn: new Date().toISOString(),
    ciudades,
  }

  await mkdir(path.dirname(SALIDA), { recursive: true })
  await writeFile(SALIDA, JSON.stringify(salida))
  console.log(`openweather.json generado con ${ciudades.length} ciudades en ${SALIDA}`)
}

main()
