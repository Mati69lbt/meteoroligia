export interface MedicionSmn {
  nombre: string
  fecha: string | null
  hora: string
  estado: string
  temperatura: number
  sensacionTermica: number | null
  humedad: number
  direccionViento: number | null
  velocidadViento: number | null
  presion: number | null
  visibilidad: number | null
}

export interface HoraPronosticoSmn {
  time: string
  temperatura: number
  lluvia: number
  viento: number
  direccionViento: number
}

export interface EstacionSmn {
  nombre: string
  latitud: number
  longitud: number
  medicion: MedicionSmn | null
  pronostico: HoraPronosticoSmn[] | null
}

export interface DatosSmn {
  generadoEn: string
  estaciones: EstacionSmn[]
}

export interface EstacionSmnCercana {
  estacion: EstacionSmn
  distanciaKm: number
}

const URL_REMOTO = 'https://raw.githubusercontent.com/Mati69lbt/meteoroligia/datos/smn.json'
const URL_LOCAL = `${import.meta.env.BASE_URL}smn.json`

export async function obtenerDatosSmn(): Promise<DatosSmn | null> {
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

export function iconoSmn(estado: string): string {
  const texto = estado.toLowerCase()
  if (texto.includes('tormenta')) return '⛈️'
  if (texto.includes('nevada') || texto.includes('nieve')) return '❄️'
  if (texto.includes('niebla') || texto.includes('bruma')) return '🌫️'
  if (texto.includes('lluvia') || texto.includes('precipitaci')) return '🌧️'
  if (texto.includes('despejado')) return '☀️'
  if (texto.includes('cubierto')) return '☁️'
  if (texto.includes('nublado')) return '⛅'
  return '🌡️'
}

export function estacionSmnMasCercana(
  datos: DatosSmn | null,
  latitud: number,
  longitud: number,
  requiere: 'medicion' | 'pronostico' = 'pronostico',
): EstacionSmnCercana | null {
  if (!datos) return null
  let mejor: EstacionSmnCercana | null = null
  for (const estacion of datos.estaciones) {
    if (!estacion[requiere]) continue
    const distanciaKm = distanciaHaversineKm(latitud, longitud, estacion.latitud, estacion.longitud)
    if (!mejor || distanciaKm < mejor.distanciaKm) {
      mejor = { estacion, distanciaKm }
    }
  }
  return mejor
}
