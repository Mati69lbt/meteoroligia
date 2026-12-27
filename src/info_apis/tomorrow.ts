export interface ActualTomorrow {
  time: string
  temperatura: number
  sensacion: number
  humedad: number
  presion: number | null
  nubosidad: number
  viento: number
  direccionViento: number
  rafagas: number | null
  lluvia: number
  weatherCode: number
}

export interface HoraTomorrow {
  time: string
  temperatura: number
  sensacion: number
  lluvia: number
  probabilidad: number
  viento: number
  direccionViento: number
  rafagas: number | null
  humedad: number
  nubosidad: number
  presion: number | null
  weatherCode: number
}

export interface CiudadTomorrow {
  nombre: string
  latitud: number
  longitud: number
  actual: ActualTomorrow | null
  horas: HoraTomorrow[] | null
}

export interface DatosTomorrow {
  generadoEn: string
  ciudades: CiudadTomorrow[]
}

export interface CiudadTomorrowCercana {
  ciudad: CiudadTomorrow
  distanciaKm: number
}

const URL_REMOTO = 'https://raw.githubusercontent.com/Mati69lbt/meteoroligia/datos/tomorrow.json'
const URL_LOCAL = `${import.meta.env.BASE_URL}tomorrow.json`

const DISTANCIA_MAXIMA_KM = 15

export async function obtenerDatosTomorrow(): Promise<DatosTomorrow | null> {
  for (const url of [URL_REMOTO, URL_LOCAL]) {
    try {
      const respuesta = await fetch(url)
      if (!respuesta.ok) continue
      return await respuesta.json()
    } catch {
      continue
    }
  }
  return null
}

function distanciaHaversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const aRad = (Math.PI / 180) * (lat2 - lat1)
  const bRad = (Math.PI / 180) * (lon2 - lon1)
  const sinA = Math.sin(aRad / 2)
  const sinB = Math.sin(bRad / 2)
  const h =
    sinA * sinA +
    Math.cos((Math.PI / 180) * lat1) * Math.cos((Math.PI / 180) * lat2) * sinB * sinB
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function ciudadTomorrowMasCercana(
  datos: DatosTomorrow | null,
  latitud: number,
  longitud: number,
): CiudadTomorrowCercana | null {
  if (!datos) return null
  let mejor: CiudadTomorrowCercana | null = null
  for (const ciudad of datos.ciudades) {
    const distanciaKm = distanciaHaversineKm(latitud, longitud, ciudad.latitud, ciudad.longitud)
    if (!mejor || distanciaKm < mejor.distanciaKm) {
      mejor = { ciudad, distanciaKm }
    }
  }
  if (!mejor || mejor.distanciaKm > DISTANCIA_MAXIMA_KM) return null
  return mejor
}

const CODIGOS_TORMENTA = [8000, 8001, 8002, 8003]

export function esTormentaTomorrow(weatherCode: number): boolean {
  return CODIGOS_TORMENTA.includes(weatherCode)
}

export function iconoTomorrow(weatherCode: number): string {
  if (esTormentaTomorrow(weatherCode)) return '⛈️'
  const mapa: Record<number, string> = {
    1000: '☀️',
    1100: '🌤️',
    1101: '⛅',
    1102: '☁️',
    1001: '☁️',
    2000: '🌫️',
    2100: '🌫️',
    4000: '🌦️',
    4001: '🌧️',
    4200: '🌦️',
    4201: '🌧️',
    5000: '🌨️',
    5001: '🌨️',
    5100: '🌨️',
    5101: '❄️',
    6000: '🌧️',
    6001: '🌧️',
    6200: '🌧️',
    6201: '🌧️',
    7000: '🌨️',
    7101: '🌨️',
    7102: '🌨️',
  }
  return mapa[weatherCode] ?? '🌡️'
}
