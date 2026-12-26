export interface Coordenadas {
  nombre: string
  latitud: number
  longitud: number
}

export interface ClimaActual {
  temperature_2m: number
  apparent_temperature: number
  is_day: number
  rain: number
  pressure_msl: number
  surface_pressure: number
  wind_gusts_10m: number
  wind_direction_10m: number
  wind_speed_10m: number
  precipitation: number
  showers: number
  cloud_cover: number
  relative_humidity_2m: number
  dew_point_2m: number
  cape: number
  lifted_index: number
  weather_code: number
  time: string
}

export interface ClimaDiario {
  time: string[]
  sunrise: string[]
  sunset: string[]
  temperature_2m_max: number[]
  temperature_2m_min: number[]
  apparent_temperature_max: number[]
  apparent_temperature_min: number[]
  moon_phase: number[]
  precipitation_hours: number[]
  rain_sum: number[]
  wind_speed_10m_max: number[]
  wind_gusts_10m_max: number[]
  wind_direction_10m_dominant: number[]
  precipitation_sum: number[]
  precipitation_probability_max: number[]
  weather_code: number[]
  uv_index_max: number[]
}

export interface ClimaHorario {
  time: string[]
  temperature_2m: number[]
  apparent_temperature: number[]
  precipitation_probability: number[]
  precipitation: number[]
  rain: number[]
  visibility: number[]
  wind_speed_10m: number[]
  wind_direction_10m: number[]
  wind_gusts_10m: number[]
  relative_humidity_2m: number[]
  dew_point_2m: number[]
  pressure_msl: number[]
  showers: number[]
  weather_code: number[]
  cloud_cover: number[]
  cape: number[]
  lifted_index: number[]
}

export interface PronosticoCompleto {
  timezone: string
  current: ClimaActual
  daily: ClimaDiario
  hourly: ClimaHorario
}

export interface ResultadoBusquedaCiudad {
  id: number
  name: string
  latitude: number
  longitude: number
  admin1?: string
  country?: string
}

const BASE_FORECAST = 'https://api.open-meteo.com/v1/forecast'
const BASE_GEOCODING = 'https://geocoding-api.open-meteo.com/v1/search'

const DAILY_VARS = [
  'sunrise',
  'sunset',
  'temperature_2m_max',
  'temperature_2m_min',
  'apparent_temperature_max',
  'apparent_temperature_min',
  'moon_phase',
  'precipitation_hours',
  'rain_sum',
  'wind_speed_10m_max',
  'wind_gusts_10m_max',
  'wind_direction_10m_dominant',
  'precipitation_sum',
  'precipitation_probability_max',
  'weather_code',
  'uv_index_max',
].join(',')

const HOURLY_VARS = [
  'temperature_2m',
  'apparent_temperature',
  'precipitation_probability',
  'precipitation',
  'rain',
  'visibility',
  'wind_speed_10m',
  'wind_direction_10m',
  'wind_gusts_10m',
  'relative_humidity_2m',
  'dew_point_2m',
  'pressure_msl',
  'showers',
  'weather_code',
  'cloud_cover',
  'cape',
  'lifted_index',
].join(',')

const CURRENT_VARS = [
  'temperature_2m',
  'apparent_temperature',
  'is_day',
  'rain',
  'pressure_msl',
  'surface_pressure',
  'wind_gusts_10m',
  'wind_direction_10m',
  'wind_speed_10m',
  'precipitation',
  'showers',
  'cloud_cover',
  'relative_humidity_2m',
  'dew_point_2m',
  'cape',
  'lifted_index',
  'weather_code',
].join(',')

export async function obtenerPronostico(
  latitud: number,
  longitud: number,
): Promise<PronosticoCompleto> {
  const url = new URL(BASE_FORECAST)
  url.searchParams.set('latitude', String(latitud))
  url.searchParams.set('longitude', String(longitud))
  url.searchParams.set('daily', DAILY_VARS)
  url.searchParams.set('hourly', HOURLY_VARS)
  url.searchParams.set('current', CURRENT_VARS)
  url.searchParams.set('timezone', 'auto')

  const respuesta = await fetch(url.toString())
  if (!respuesta.ok) {
    throw new Error('No se pudo obtener el pronóstico')
  }
  return respuesta.json()
}

export async function buscarCiudad(nombre: string): Promise<ResultadoBusquedaCiudad[]> {
  const url = new URL(BASE_GEOCODING)
  url.searchParams.set('name', nombre)
  url.searchParams.set('count', '5')
  url.searchParams.set('language', 'es')

  const respuesta = await fetch(url.toString())
  if (!respuesta.ok) {
    throw new Error('No se pudo buscar la ciudad')
  }
  const datos = await respuesta.json()
  return datos.results ?? []
}
