export interface ClimaHoraMet {
  time: string
  temperatura: number
  lluvia: number
  viento: number
  direccionViento: number
  humedad: number
  nubosidad: number
  presion: number
  symbolCode: string
}

export interface PronosticoMet {
  horas: ClimaHoraMet[]
  actualizadoEn: string | null
}

const BASE_MET = 'https://api.met.no/weatherapi/locationforecast/2.0/compact'

function redondear4(valor: number): number {
  return Math.round(valor * 10000) / 10000
}

function aHoraLocal(isoUtc: string, timezone: string): string {
  const fecha = new Date(isoUtc)
  const formateador = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  const partes = formateador.formatToParts(fecha)
  const obtener = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '00'
  return `${obtener('year')}-${obtener('month')}-${obtener('day')}T${obtener('hour')}:${obtener('minute')}:${obtener('second')}`
}

export function iconoMet(symbolCode: string): string {
  const esNoche = symbolCode.endsWith('_night')
  const base = symbolCode.replace(/_day$|_night$/, '')
  const mapa: Record<string, string> = {
    clearsky: esNoche ? '🌙' : '☀️',
    fair: esNoche ? '🌙' : '🌤️',
    partlycloudy: '⛅',
    cloudy: '☁️',
    fog: '🌫️',
    lightrain: '🌦️',
    rain: '🌧️',
    heavyrain: '🌧️',
    lightrainshowers: '🌦️',
    rainshowers: '🌦️',
    heavyrainshowers: '🌧️',
    lightsleet: '🌨️',
    sleet: '🌨️',
    heavysleet: '🌨️',
    lightsleetshowers: '🌨️',
    sleetshowers: '🌨️',
    heavysleetshowers: '🌨️',
    lightsnow: '🌨️',
    snow: '❄️',
    heavysnow: '❄️',
    lightsnowshowers: '🌨️',
    snowshowers: '🌨️',
    heavysnowshowers: '❄️',
    rainandthunder: '⛈️',
    heavyrainandthunder: '⛈️',
    lightrainandthunder: '⛈️',
    rainshowersandthunder: '⛈️',
    heavyrainshowersandthunder: '⛈️',
    lightrainshowersandthunder: '⛈️',
    sleetandthunder: '⛈️',
    heavysleetandthunder: '⛈️',
    lightsleetandthunder: '⛈️',
    sleetshowersandthunder: '⛈️',
    heavysleetshowersandthunder: '⛈️',
    lightsleetshowersandthunder: '⛈️',
    snowandthunder: '⛈️',
    heavysnowandthunder: '⛈️',
    lightsnowandthunder: '⛈️',
    snowshowersandthunder: '⛈️',
    heavysnowshowersandthunder: '⛈️',
    lightsnowshowersandthunder: '⛈️',
  }
  return mapa[base] ?? '🌡️'
}

export async function obtenerPronosticoMet(
  latitud: number,
  longitud: number,
  timezone: string,
): Promise<PronosticoMet> {
  const url = new URL(BASE_MET)
  url.searchParams.set('lat', String(redondear4(latitud)))
  url.searchParams.set('lon', String(redondear4(longitud)))

  const respuesta = await fetch(url.toString())
  if (!respuesta.ok) {
    throw new Error('No se pudo obtener el pronóstico de MET Norway')
  }
  const datos = await respuesta.json()
  const serie: any[] = datos?.properties?.timeseries ?? []
  const updatedAt: string | undefined = datos?.properties?.meta?.updated_at
  const actualizadoEn = updatedAt ? aHoraLocal(updatedAt, timezone) : null

  const horas: ClimaHoraMet[] = serie
    .filter((item) => item?.data?.next_1_hours)
    .map((item) => {
      const instante = item.data.instant.details
      const siguiente = item.data.next_1_hours
      return {
        time: aHoraLocal(item.time, timezone),
        temperatura: instante.air_temperature,
        lluvia: siguiente.details?.precipitation_amount ?? 0,
        viento: instante.wind_speed * 3.6,
        direccionViento: instante.wind_from_direction,
        humedad: instante.relative_humidity,
        nubosidad: instante.cloud_area_fraction,
        presion: instante.air_pressure_at_sea_level,
        symbolCode: siguiente.summary?.symbol_code ?? '',
      }
    })

  return { horas, actualizadoEn }
}
