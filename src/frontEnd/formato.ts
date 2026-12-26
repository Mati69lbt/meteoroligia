export function formatearHora(isoString: string): string {
  const fecha = new Date(isoString)
  return fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

function formatearFechaAbreviada(fecha: Date): string {
  return `${DIAS_CORTOS[fecha.getDay()]} ${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]}`
}

export function formatearFechaHora(isoString: string): string {
  const fecha = new Date(isoString)
  const diaTexto = formatearFechaAbreviada(fecha)
  const horaTexto = fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
  return `${diaTexto}, ${horaTexto}`
}

function parsearFechaLocal(fechaSolo: string): Date {
  const [anio, mes, dia] = fechaSolo.split('-').map(Number)
  return new Date(anio, mes - 1, dia)
}

export function formatearFecha(fechaSolo: string): string {
  return formatearFechaAbreviada(parsearFechaLocal(fechaSolo))
}

export function conGuionSiCero(valorCrudo: number, textoFormateado: string): string {
  return valorCrudo === 0 ? '-' : textoFormateado
}

export function direccionViento(grados: number): string {
  const direcciones = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']
  const indice = Math.round(grados / 45) % 8
  return direcciones[indice]
}

export function formatearFechaCorta(fechaSolo: string): string {
  return formatearFechaAbreviada(parsearFechaLocal(fechaSolo))
}

export function iconoClima(codigo: number): string {
  if (codigo === 0) return '☀️'
  if (codigo === 1) return '🌤️'
  if (codigo === 2) return '⛅'
  if (codigo === 3) return '☁️'
  if (codigo === 45 || codigo === 48) return '🌫️'
  if ([51, 53, 55, 56, 57].includes(codigo)) return '🌦️'
  if ([61, 63, 65, 66, 67].includes(codigo)) return '🌧️'
  if ([71, 73, 75, 77].includes(codigo)) return '🌨️'
  if ([80, 81, 82].includes(codigo)) return '🌦️'
  if (codigo === 85 || codigo === 86) return '🌨️'
  if (codigo === 95 || codigo === 96 || codigo === 99) return '⛈️'
  return '🌡️'
}

export type NivelTormenta = 'Tormenta' | 'Posible' | null

export function nivelTormentaHora(
  weatherCode: number,
  cape: number,
  liftedIndex: number,
  probabilidadLluvia: number,
): NivelTormenta {
  if (weatherCode === 95 || weatherCode === 96 || weatherCode === 99) return 'Tormenta'
  if (cape >= 1000 && liftedIndex <= -2 && probabilidadLluvia >= 30) return 'Posible'
  return null
}

export function flechaPresion(actual: number, hace3h: number | undefined): string {
  if (hace3h === undefined) return ''
  const diferencia = actual - hace3h
  if (diferencia >= 1) return '↑'
  if (diferencia <= -1) return '↓'
  return '→'
}

export function colorDewPoint(valor: number): string {
  if (valor >= 21) return 'text-orange-600 font-medium'
  if (valor >= 18) return 'text-yellow-600 font-medium'
  return ''
}

export function colorCape(valor: number): string {
  if (valor >= 2500) return 'text-orange-600 font-medium'
  if (valor >= 1000) return 'text-yellow-600 font-medium'
  return ''
}

export function colorLiftedIndex(valor: number): string {
  if (valor <= -6) return 'text-orange-600 font-medium'
  if (valor <= -3) return 'text-yellow-600 font-medium'
  return ''
}

export function colorDewPointSobreOscuro(valor: number): string {
  if (valor >= 21) return 'text-orange-300 font-semibold'
  if (valor >= 18) return 'text-yellow-300 font-semibold'
  return ''
}

export type NivelConvectivo = 'Alto' | 'Posible' | 'Estable'

export function nivelConvectivoActual(cape: number, liftedIndex: number): NivelConvectivo {
  if (cape >= 2500 || liftedIndex <= -6) return 'Alto'
  if (cape >= 1000 || liftedIndex <= -3) return 'Posible'
  return 'Estable'
}

export function estiloBadgeConvectivo(nivel: NivelConvectivo): string {
  if (nivel === 'Alto') return 'bg-orange-400/30 text-orange-50 border border-orange-300/50'
  if (nivel === 'Posible') return 'bg-yellow-300/25 text-yellow-50 border border-yellow-200/40'
  return 'bg-white/10 text-sky-100 border border-white/10'
}

export function etiquetaConvectivo(nivel: NivelConvectivo): string {
  if (nivel === 'Alto') return 'Riesgo alto'
  if (nivel === 'Posible') return 'Posible tormenta'
  return 'Estable'
}

export function indiceHoraActual(horas: string[], horaActual: string): number {
  return horas.findIndex((hora) => hora.slice(0, 13) === horaActual.slice(0, 13))
}

export function faseLunar(valor: number): string {
  if (valor === 0) return 'Luna nueva'
  if (valor < 0.25) return 'Luna creciente'
  if (valor === 0.25) return 'Cuarto creciente'
  if (valor < 0.5) return 'Gibosa creciente'
  if (valor === 0.5) return 'Luna llena'
  if (valor < 0.75) return 'Gibosa menguante'
  if (valor === 0.75) return 'Cuarto menguante'
  return 'Luna menguante'
}
