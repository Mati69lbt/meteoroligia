export interface ActualOpenWeather {
  time: string
  temperatura: number
  sensacion: number
  humedad: number
  presion: number
  nubosidad: number
  viento: number
  direccionViento: number
  rafagas: number | null
  lluvia: number
  descripcion: string
  icono: string
}

export interface HoraOpenWeather {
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
  presion: number
  descripcion: string
  icono: string
}

export interface CiudadOpenWeather {
  nombre: string
  latitud: number
  longitud: number
  actual: ActualOpenWeather | null
  horas: HoraOpenWeather[] | null
}

export interface DatosOpenWeather {
  generadoEn: string
  ciudades: CiudadOpenWeather[]
}

export interface CiudadOpenWeatherCercana {
  ciudad: CiudadOpenWeather
  distanciaKm: number
}

const URL_REMOTO = 'https://raw.githubusercontent.com/Mati69lbt/meteoroligia/datos/openweather.json'
const URL_LOCAL = `${import.meta.env.BASE_URL}openweather.json`

const DISTANCIA_MAXIMA_KM = 15

export async function obtenerDatosOpenWeather(): Promise<DatosOpenWeather | null> {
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

export function ciudadOpenWeatherMasCercana(
  datos: DatosOpenWeather | null,
  latitud: number,
  longitud: number,
): CiudadOpenWeatherCercana | null {
  if (!datos) return null
  let mejor: CiudadOpenWeatherCercana | null = null
  for (const ciudad of datos.ciudades) {
    const distanciaKm = distanciaHaversineKm(latitud, longitud, ciudad.latitud, ciudad.longitud)
    if (!mejor || distanciaKm < mejor.distanciaKm) {
      mejor = { ciudad, distanciaKm }
    }
  }
  if (!mejor || mejor.distanciaKm > DISTANCIA_MAXIMA_KM) return null
  return mejor
}

export function iconoOpenWeather(icono: string): string {
  const base = icono.slice(0, 2)
  const esNoche = icono.endsWith('n')
  const mapa: Record<string, string> = {
    '01': esNoche ? '🌙' : '☀️',
    '02': esNoche ? '☁️' : '🌤️',
    '03': '⛅',
    '04': '☁️',
    '09': '🌦️',
    '10': '🌧️',
    '11': '⛈️',
    '13': '❄️',
    '50': '🌫️',
  }
  return mapa[base] ?? '🌡️'
}
