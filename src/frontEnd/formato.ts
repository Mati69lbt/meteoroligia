export function formatearHora(isoString: string): string {
  const fecha = new Date(isoString)
  return fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

export function formatearFechaAbreviada(fecha: Date): string {
  return `${DIAS_CORTOS[fecha.getDay()]} ${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]}`
}

export function formatearFechaHora(isoString: string): string {
  const fecha = new Date(isoString)
  const diaTexto = formatearFechaAbreviada(fecha)
  const horaTexto = fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
  return `${diaTexto}, ${horaTexto}`
}

export type EtiquetaFuente = 'Medido' | 'Emitido' | 'Actualizado' | 'Consultado'

const ZONA_ARGENTINA = 'America/Argentina/Buenos_Aires'

// Si el ISO trae Z/offset es un instante UTC real (p. ej. generadoEn); si no, ya viene
// en hora local Argentina (como la emiten los scripts generadores y el SMN), y no hay que correrlo de huso.
export function formatearInstanteArgentino(iso: string): string {
  const tieneZona = /Z$|[+-]\d{2}:\d{2}$/.test(iso)
  let anio: number, mes: number, dia: number, hora: number, minuto: number

  if (tieneZona) {
    const fecha = new Date(iso)
    const formateador = new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONA_ARGENTINA,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    const partes = formateador.formatToParts(fecha)
    const obtener = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value ?? '0')
    anio = obtener('year')
    mes = obtener('month')
    dia = obtener('day')
    hora = obtener('hour')
    minuto = obtener('minute')
  } else {
    const [fechaParte, horaParte] = iso.split('T')
    ;[anio, mes, dia] = fechaParte.split('-').map(Number)
    ;[hora, minuto] = (horaParte ?? '00:00').split(':').map(Number)
  }

  const diaTexto = formatearFechaAbreviada(new Date(anio, mes - 1, dia))
  const horaTexto = `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`
  return `${diaTexto}, ${horaTexto} hs`
}

export function textoInfoFuente(etiqueta: EtiquetaFuente, iso: string): string {
  return `${etiqueta}: ${formatearInstanteArgentino(iso)} (hora AR)`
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

export type RiesgoColor = 'rojo' | 'amarillo' | 'verde'

export interface RiesgoLluvia {
  color: RiesgoColor
  senales: number
}

export function riesgoLluviaHora(
  horario: {
    pressure_msl: number[]
    dew_point_2m: number[]
    cape: number[]
    lifted_index: number[]
    relative_humidity_2m: number[]
    cloud_cover: number[]
    wind_direction_10m: number[]
    precipitation_probability: number[]
    precipitation: number[]
    weather_code: number[]
  },
  j: number,
): RiesgoLluvia {
  const hay3h = j >= 3
  let senales = 0

  if (hay3h && horario.pressure_msl[j] <= horario.pressure_msl[j - 3] - 3) senales++
  if (horario.dew_point_2m[j] >= 18) senales++
  if (horario.cape[j] >= 1000 || horario.lifted_index[j] <= -3) senales++
  if (
    hay3h &&
    horario.relative_humidity_2m[j] - horario.relative_humidity_2m[j - 3] >= 10 &&
    horario.cloud_cover[j] - horario.cloud_cover[j - 3] >= 20
  ) {
    senales++
  }

  const dirActual = direccionViento(horario.wind_direction_10m[j])
  const esNoNE = dirActual === 'N' || dirActual === 'NE'
  let giroDeNorteASur = false
  if (hay3h) {
    const dirHace3h = direccionViento(horario.wind_direction_10m[j - 3])
    const veniaDeNorte = dirHace3h === 'N' || dirHace3h === 'NE'
    const vaHaciaSur = dirActual === 'S' || dirActual === 'SO' || dirActual === 'SE'
    giroDeNorteASur = veniaDeNorte && vaHaciaSur
  }
  if (esNoNE || giroDeNorteASur) senales++

  if (horario.precipitation_probability[j] > 0) senales++

  const codigo = horario.weather_code[j]
  const lluvia = horario.precipitation[j]
  const prob = horario.precipitation_probability[j]

  let color: RiesgoColor = 'verde'
  if (
    codigo === 95 ||
    codigo === 96 ||
    codigo === 99 ||
    (lluvia >= 2.5 && prob >= 50) ||
    (senales >= 4 && prob >= 30 && lluvia >= 1)
  ) {
    color = 'rojo'
  } else if (lluvia > 0 || prob >= 30 || senales === 2 || senales === 3 || senales >= 4) {
    color = 'amarillo'
  }

  return { color, senales }
}

export function colorTextoTemperatura(valor: number): string {
  if (valor < 10) return 'text-pink-500 font-medium'
  if (valor < 20) return 'text-green-600 font-medium'
  if (valor < 30) return 'text-yellow-600 font-semibold'
  return 'text-red-600 font-semibold'
}

export function colorTextoTemperaturaSobreOscuro(valor: number): string {
  if (valor < 10) return 'text-pink-300 font-semibold'
  if (valor < 20) return 'text-green-300 font-semibold'
  if (valor < 30) return 'text-yellow-300 font-semibold'
  return 'text-red-300 font-semibold'
}

export function colorTextoViento(velocidadKmh: number): string {
  if (velocidadKmh > 60) return 'text-red-600 font-semibold'
  if (velocidadKmh >= 40) return 'text-yellow-600 font-semibold'
  return 'text-green-600 font-medium'
}

export function colorTextoVientoSobreOscuro(velocidadKmh: number): string {
  if (velocidadKmh > 60) return 'text-red-300 font-semibold'
  if (velocidadKmh >= 40) return 'text-yellow-300 font-semibold'
  return 'text-green-300 font-semibold'
}

export function colorCirculoRiesgo(color: RiesgoColor): string {
  if (color === 'rojo') return 'bg-red-500'
  if (color === 'amarillo') return 'bg-yellow-400'
  return 'bg-green-500'
}

export function textoRiesgo(color: RiesgoColor): string {
  if (color === 'rojo') return 'Muy probable y fuerte'
  if (color === 'amarillo') return 'Puede llover'
  return 'Poco probable'
}

export function peorRiesgo(colores: RiesgoColor[]): RiesgoColor {
  if (colores.includes('rojo')) return 'rojo'
  if (colores.includes('amarillo')) return 'amarillo'
  return 'verde'
}

export function indiceHoraActual(horas: string[], horaActual: string): number {
  return horas.findIndex((hora) => hora.slice(0, 13) === horaActual.slice(0, 13))
}

function sumarHorasIso(iso: string, horas: number): string {
  const [fecha, hora] = iso.split('T')
  const [anio, mes, dia] = fecha.split('-').map(Number)
  const [h, m, s] = hora.split(':').map(Number)
  const d = new Date(anio, mes - 1, dia, h + horas, m, s ?? 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function lluviaEnProximas3h(
  horaActualIso: string,
  horasFuente: { time: string; lluvia: number }[],
): boolean | null {
  const limite = sumarHorasIso(horaActualIso, 3)
  const enVentana = horasFuente.filter((h) => h.time > horaActualIso && h.time <= limite)
  if (enVentana.length === 0) return null
  return enVentana.some((h) => h.lluvia > 0)
}

export interface FuenteLluvia {
  nombre: string
  lluvia: boolean
}

export interface ComparacionFuentes {
  total: number
  cuentan: number
  nombres: string[]
}

export function compararLluviaFuentes(fuentes: FuenteLluvia[]): ComparacionFuentes | null {
  if (fuentes.length === 0) return null
  const conLluvia = fuentes.filter((f) => f.lluvia)
  return { total: fuentes.length, cuentan: conLluvia.length, nombres: conLluvia.map((f) => f.nombre) }
}

export function textoComparacionFuentes(resultado: ComparacionFuentes): string {
  if (resultado.total === 1) return resultado.cuentan === 1 ? 'Ve lluvia' : 'No ve lluvia'
  if (resultado.cuentan === 0) return `Coinciden: ninguna ve lluvia (0 de ${resultado.total})`
  if (resultado.cuentan === resultado.total) return `Coinciden: las ${resultado.total} ven lluvia`
  return `${resultado.cuentan} de ${resultado.total} ven lluvia: ${resultado.nombres.join(', ')}`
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
