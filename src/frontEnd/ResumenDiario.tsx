import { useEffect, useRef, useState } from 'react'
import type { ClimaActual, ClimaDiario, ClimaHorario } from '../info_apis/openMeteo'
import { iconoMet, type ClimaHoraMet } from '../info_apis/metNorway'
import type { EstacionSmnCercana, HoraPronosticoSmn } from '../info_apis/smn'
import { iconoOpenWeather, type CiudadOpenWeatherCercana, type HoraOpenWeather } from '../info_apis/openWeather'
import { esTormentaTomorrow, iconoTomorrow, type CiudadTomorrowCercana, type HoraTomorrow } from '../info_apis/tomorrow'
import {
  colorCape,
  colorCirculoRiesgo,
  colorDewPoint,
  colorTextoTemperatura,
  colorTextoViento,
  colorLiftedIndex,
  conGuionSiCero,
  direccionViento,
  flechaPresion,
  formatearFecha,
  formatearHora,
  iconoClima,
  nivelTormentaHora,
  riesgoLluviaHora,
  textoInfoFuente,
  type EtiquetaFuente,
  type NivelTormenta,
} from './formato'

type Servicio = 'om' | 'met' | 'smn' | 'ow' | 'tt'

interface DatosFila {
  fecha: string
  sunrise: string | null
  sunset: string | null
  icono: string | null
  maxTemp: number | null
  minTemp: number | null
  mm: number | null
  prob: number | null
  uv: number | null
  windVal: number | null
  windDir: number | null
  tormenta: NivelTormenta
}

function peorNivelTormenta(niveles: NivelTormenta[]): NivelTormenta {
  if (niveles.includes('Tormenta')) return 'Tormenta'
  if (niveles.includes('Posible')) return 'Posible'
  return null
}

function agruparPorFecha<T extends { time: string }>(horas: T[]): Map<string, T[]> {
  const mapa = new Map<string, T[]>()
  for (const h of horas) {
    const fecha = h.time.slice(0, 10)
    const lista = mapa.get(fecha)
    if (lista) lista.push(h)
    else mapa.set(fecha, [h])
  }
  return mapa
}

function horaRepresentativa<T extends { time: string; lluvia: number }>(horas: T[]): T {
  let max = horas[0]
  for (const h of horas) {
    if (h.lluvia > max.lluvia) max = h
  }
  if (max.lluvia > 0) return max
  let mejor = horas[0]
  let mejorDist = Infinity
  for (const h of horas) {
    const hora = Number(h.time.slice(11, 13))
    const dist = Math.abs(hora - 12)
    if (dist < mejorDist) {
      mejorDist = dist
      mejor = h
    }
  }
  return mejor
}

function tempMinMax<T extends { temperatura: number }>(horas: T[]): { max: number; min: number } {
  let max = horas[0].temperatura
  let min = horas[0].temperatura
  for (const h of horas) {
    if (h.temperatura > max) max = h.temperatura
    if (h.temperatura < min) min = h.temperatura
  }
  return { max, min }
}

function redondear1(valor: number): number {
  return Math.round(valor * 10) / 10
}

function mmTotal<T extends { lluvia: number }>(horas: T[]): number {
  return redondear1(horas.reduce((acc, h) => acc + h.lluvia, 0))
}

function vientoMax<T extends { viento: number; direccionViento: number }>(
  horas: T[],
): { valor: number; direccion: number } {
  let mejor = horas[0]
  for (const h of horas) {
    if (h.viento > mejor.viento) mejor = h
  }
  return { valor: mejor.viento, direccion: mejor.direccionViento }
}

function sunriseSunsetPara(
  fecha: string,
  diario: ClimaDiario,
): { sunrise: string | null; sunset: string | null } {
  const idx = diario.time.indexOf(fecha)
  return idx === -1 ? { sunrise: null, sunset: null } : { sunrise: diario.sunrise[idx], sunset: diario.sunset[idx] }
}

function filasOpenMeteo(diario: ClimaDiario, horario: ClimaHorario): DatosFila[] {
  return diario.time.map((fecha, i) => {
    const horasDelDia = horario.time
      .map((hora, j) => ({ hora, j }))
      .filter(({ hora }) => hora.startsWith(fecha))
    const tormenta = peorNivelTormenta(
      horasDelDia.map(({ j }) =>
        nivelTormentaHora(
          horario.weather_code[j],
          horario.cape[j],
          horario.lifted_index[j],
          horario.precipitation_probability[j],
        ),
      ),
    )
    return {
      fecha,
      sunrise: diario.sunrise[i],
      sunset: diario.sunset[i],
      icono: iconoClima(diario.weather_code[i]),
      maxTemp: diario.temperature_2m_max[i],
      minTemp: diario.temperature_2m_min[i],
      mm: redondear1(diario.precipitation_sum[i]),
      prob: diario.precipitation_probability_max[i],
      uv: diario.uv_index_max[i],
      windVal: diario.wind_speed_10m_max[i],
      windDir: diario.wind_direction_10m_dominant[i],
      tormenta,
    }
  })
}

function filasMet(horasMet: ClimaHoraMet[], diario: ClimaDiario): DatosFila[] {
  const grupos = agruparPorFecha(horasMet)
  return [...grupos.keys()].sort().map((fecha) => {
    const horas = grupos.get(fecha)!
    const { sunrise, sunset } = sunriseSunsetPara(fecha, diario)
    const rep = horaRepresentativa(horas)
    const { max, min } = tempMinMax(horas)
    const viento = vientoMax(horas)
    const tormenta: NivelTormenta = horas.some((h) => h.symbolCode.includes('thunder')) ? 'Tormenta' : null
    return {
      fecha,
      sunrise,
      sunset,
      icono: iconoMet(rep.symbolCode),
      maxTemp: max,
      minTemp: min,
      mm: mmTotal(horas),
      prob: null,
      uv: null,
      windVal: viento.valor,
      windDir: viento.direccion,
      tormenta,
    }
  })
}

function filasSmn(horasSmn: HoraPronosticoSmn[], diario: ClimaDiario): DatosFila[] {
  const grupos = agruparPorFecha(horasSmn)
  return [...grupos.keys()].sort().map((fecha) => {
    const horas = grupos.get(fecha)!
    const { sunrise, sunset } = sunriseSunsetPara(fecha, diario)
    const { max, min } = tempMinMax(horas)
    const viento = vientoMax(horas)
    return {
      fecha,
      sunrise,
      sunset,
      icono: null,
      maxTemp: max,
      minTemp: min,
      mm: mmTotal(horas),
      prob: null,
      uv: null,
      windVal: viento.valor,
      windDir: viento.direccion,
      tormenta: null,
    }
  })
}

function filasOw(horasOw: HoraOpenWeather[], diario: ClimaDiario): DatosFila[] {
  const grupos = agruparPorFecha(horasOw)
  return [...grupos.keys()].sort().map((fecha) => {
    const horas = grupos.get(fecha)!
    const { sunrise, sunset } = sunriseSunsetPara(fecha, diario)
    const rep = horaRepresentativa(horas)
    const { max, min } = tempMinMax(horas)
    const viento = vientoMax(horas)
    const tormenta: NivelTormenta = horas.some((h) => h.icono.slice(0, 2) === '11') ? 'Tormenta' : null
    return {
      fecha,
      sunrise,
      sunset,
      icono: iconoOpenWeather(rep.icono),
      maxTemp: max,
      minTemp: min,
      mm: mmTotal(horas),
      prob: Math.max(...horas.map((h) => h.probabilidad)),
      uv: null,
      windVal: viento.valor,
      windDir: viento.direccion,
      tormenta,
    }
  })
}

function filasTomorrow(horasTt: HoraTomorrow[], diario: ClimaDiario): DatosFila[] {
  const grupos = agruparPorFecha(horasTt)
  return [...grupos.keys()].sort().map((fecha) => {
    const horas = grupos.get(fecha)!
    const { sunrise, sunset } = sunriseSunsetPara(fecha, diario)
    const rep = horaRepresentativa(horas)
    const { max, min } = tempMinMax(horas)
    const viento = vientoMax(horas)
    const tormenta: NivelTormenta = horas.some((h) => esTormentaTomorrow(h.weatherCode)) ? 'Tormenta' : null
    return {
      fecha,
      sunrise,
      sunset,
      icono: iconoTomorrow(rep.weatherCode),
      maxTemp: max,
      minTemp: min,
      mm: mmTotal(horas),
      prob: Math.max(...horas.map((h) => h.probabilidad)),
      uv: null,
      windVal: viento.valor,
      windDir: viento.direccion,
      tormenta,
    }
  })
}

function textoViento(windVal: number | null, windDir: number | null): string {
  if (windVal === null || windDir === null) return '-'
  return `${conGuionSiCero(windVal, `${Math.round(windVal)} km/h`)} ${direccionViento(windDir)}`
}

interface Props {
  diario: ClimaDiario
  horario: ClimaHorario
  actual: ClimaActual
  horasMet: ClimaHoraMet[] | null
  estacionSmn: EstacionSmnCercana | null
  ciudadOpenWeather: CiudadOpenWeatherCercana | null
  ciudadTomorrow: CiudadTomorrowCercana | null
  metActualizadoEn: string | null
  generadoEnSmn: string | null
  generadoEnOw: string | null
  generadoEnTt: string | null
}

function ResumenDiario({
  diario,
  horario,
  actual,
  horasMet,
  estacionSmn,
  ciudadOpenWeather,
  ciudadTomorrow,
  metActualizadoEn,
  generadoEnSmn,
  generadoEnOw,
  generadoEnTt,
}: Props) {
  const horasSmn = estacionSmn?.estacion.pronostico ?? null
  const horasOw = ciudadOpenWeather?.ciudad.horas ?? null
  const horasTt = ciudadTomorrow?.ciudad.horas ?? null
  const horaActualPrefix = actual.time.slice(0, 13)
  const refsDias = useRef<Record<string, HTMLDivElement | null>>({})

  const [servicio, setServicio] = useState<Servicio>('om')
  const [diaAbierto, setDiaAbierto] = useState<string | null>(() => diario.time[0] ?? null)

  const mostrarMet = (horasMet?.length ?? 0) > 0
  const mostrarSmn = (horasSmn?.length ?? 0) > 0
  const mostrarOw = (horasOw?.length ?? 0) > 0
  const mostrarTt = (horasTt?.length ?? 0) > 0

  const servicioEfectivo: Servicio =
    (servicio === 'met' && !mostrarMet) ||
    (servicio === 'smn' && !mostrarSmn) ||
    (servicio === 'ow' && !mostrarOw) ||
    (servicio === 'tt' && !mostrarTt)
      ? 'om'
      : servicio

  const filas: DatosFila[] =
    servicioEfectivo === 'met' && horasMet
      ? filasMet(horasMet, diario)
      : servicioEfectivo === 'smn' && horasSmn
      ? filasSmn(horasSmn, diario)
      : servicioEfectivo === 'ow' && horasOw
      ? filasOw(horasOw, diario)
      : servicioEfectivo === 'tt' && horasTt
      ? filasTomorrow(horasTt, diario)
      : filasOpenMeteo(diario, horario)

  useEffect(() => {
    if (diaAbierto === null) return
    const el = refsDias.current[diaAbierto]
    if (!el) return

    const id = requestAnimationFrame(() => {
      const rect = el.getBoundingClientRect()
      const alturaVentana = window.innerHeight

      const destino =
        rect.height <= alturaVentana
          ? window.scrollY + rect.top - (alturaVentana - rect.height) / 2
          : window.scrollY + rect.top

      window.scrollTo({ top: destino, behavior: 'smooth' })
    })

    return () => cancelAnimationFrame(id)
  }, [diaAbierto])

  const infoFuentePorServicio: Record<Servicio, { etiqueta: EtiquetaFuente; iso: string } | null> = {
    om: { etiqueta: 'Actualizado', iso: actual.time },
    met: metActualizadoEn ? { etiqueta: 'Emitido', iso: metActualizadoEn } : null,
    smn: generadoEnSmn ? { etiqueta: 'Consultado', iso: generadoEnSmn } : null,
    ow: generadoEnOw ? { etiqueta: 'Consultado', iso: generadoEnOw } : null,
    tt: generadoEnTt ? { etiqueta: 'Consultado', iso: generadoEnTt } : null,
  }
  const infoFuente = infoFuentePorServicio[servicioEfectivo]

  const botonClase = (activo: boolean) =>
    activo
      ? 'flex-1 sm:flex-initial whitespace-nowrap rounded-full bg-sky-600 px-1.5 py-1 sm:px-3 sm:py-1 text-white'
      : 'flex-1 sm:flex-initial whitespace-nowrap rounded-full bg-slate-100 px-1.5 py-1 sm:px-3 sm:py-1 text-slate-600'

  return (
    <section className="mx-auto w-full max-w-5xl space-y-2">
      <h2 className="text-base font-semibold text-slate-700">Próximos {filas.length} días</h2>

      <div className="flex gap-0.5 sm:gap-1 text-[10px] sm:text-xs font-medium flex-nowrap sm:flex-wrap">
        <button onClick={() => setServicio('om')} className={botonClase(servicioEfectivo === 'om')}>
          <span className="sm:hidden">Open-M</span>
          <span className="hidden sm:inline">Open-Meteo</span>
        </button>
        {mostrarMet && (
          <button onClick={() => setServicio('met')} className={botonClase(servicioEfectivo === 'met')}>
            <span className="sm:hidden">MET</span>
            <span className="hidden sm:inline">MET Norway</span>
          </button>
        )}
        {mostrarSmn && (
          <button onClick={() => setServicio('smn')} className={botonClase(servicioEfectivo === 'smn')}>
            SMN
          </button>
        )}
        {mostrarOw && (
          <button onClick={() => setServicio('ow')} className={botonClase(servicioEfectivo === 'ow')}>
            <span className="sm:hidden">OpenW</span>
            <span className="hidden sm:inline">OpenWeather</span>
          </button>
        )}
        {mostrarTt && (
          <button onClick={() => setServicio('tt')} className={botonClase(servicioEfectivo === 'tt')}>
            <span className="sm:hidden">Tomorrow</span>
            <span className="hidden sm:inline">Tomorrow.io</span>
          </button>
        )}
      </div>

      {infoFuente && (
        <p className="text-[10px] sm:text-xs text-slate-500">
          {textoInfoFuente(infoFuente.etiqueta, infoFuente.iso)}
        </p>
      )}

      <div className="space-y-1">
        {filas.map((fila) => {
          const abierto = diaAbierto === fila.fecha

          const horasDelDia = horario.time
            .map((hora, j) => ({ hora, j }))
            .filter(({ hora }) => hora.startsWith(fila.fecha))
          const horasMetDelDia = (horasMet ?? []).filter((h) => h.time.startsWith(fila.fecha))
          const horasSmnDelDia = (horasSmn ?? []).filter((h) => h.time.startsWith(fila.fecha))
          const horasOwDelDia = (horasOw ?? []).filter((h) => h.time.startsWith(fila.fecha))
          const horasTtDelDia = (horasTt ?? []).filter((h) => h.time.startsWith(fila.fecha))

          return (
            <div
              key={fila.fecha}
              ref={(el) => {
                refsDias.current[fila.fecha] = el
              }}
              className={
                fila.tormenta
                  ? 'w-full rounded-xl border-2 border-violet-400 bg-white overflow-hidden'
                  : 'w-full rounded-xl border border-slate-200 bg-white overflow-hidden'
              }
            >
              <button
                onClick={() => setDiaAbierto(abierto ? null : fila.fecha)}
                className="w-full text-left text-sm"
              >
                <div
                  className="hidden sm:grid items-center justify-evenly px-3 py-2"
                  style={{
                    gridTemplateColumns:
                      '4rem 6.5rem 6.5rem 1.5rem 4rem 4.5rem 3rem 3.5rem 5.5rem 1.5rem 1.25rem',
                  }}
                >
                  <span className="font-medium text-slate-800 whitespace-nowrap">
                    {formatearFecha(fila.fecha)}
                  </span>
                  <span className="text-slate-500 whitespace-nowrap">
                    🌅 {fila.sunrise ? formatearHora(fila.sunrise) : '-'}
                  </span>
                  <span className="text-slate-500 whitespace-nowrap">
                    🌇 {fila.sunset ? formatearHora(fila.sunset) : '-'}
                  </span>
                  <span aria-hidden>{fila.icono ?? '-'}</span>
                  <span className="font-semibold text-slate-900 whitespace-nowrap">
                    {fila.maxTemp === null ? '-' : `${Math.round(fila.maxTemp)}°/${Math.round(fila.minTemp!)}°`}
                  </span>
                  <span className="text-slate-600 whitespace-nowrap">
                    💧 {fila.mm === null ? '-' : conGuionSiCero(fila.mm, `${fila.mm} mm`)}
                  </span>
                  <span className="text-slate-600 whitespace-nowrap">
                    {fila.prob === null ? '-' : conGuionSiCero(fila.prob, `${fila.prob}%`)}
                  </span>
                  <span className="text-slate-600 whitespace-nowrap">
                    UV {fila.uv === null ? '-' : conGuionSiCero(fila.uv, `${Math.round(fila.uv)}`)}
                  </span>
                  <span className="text-slate-600 whitespace-nowrap">
                    💨 {textoViento(fila.windVal, fila.windDir)}
                  </span>
                  {fila.tormenta ? (
                    <span aria-hidden title="Aviso de tormenta orientativo">⚡</span>
                  ) : (
                    <span aria-hidden className="text-slate-300">-</span>
                  )}
                  <span className="text-slate-400">{abierto ? '▲' : '▼'}</span>
                </div>

                <div className="sm:hidden px-2 py-1.5 space-y-1">
                  <div
                    className="grid items-center gap-x-1 w-full"
                    style={{ gridTemplateColumns: '4.6fr 3.6fr 3.6fr 1.2fr 3.2fr 1fr' }}
                  >
                    <span className="text-[11px] font-medium text-slate-800 whitespace-nowrap">
                      {formatearFecha(fila.fecha)}
                    </span>
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">
                      🌅 {fila.sunrise ? formatearHora(fila.sunrise) : '-'}
                    </span>
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">
                      🌇 {fila.sunset ? formatearHora(fila.sunset) : '-'}
                    </span>
                    <span className="text-sm text-center" aria-hidden>{fila.icono ?? '-'}</span>
                    <span className="text-[11px] font-semibold text-slate-900 whitespace-nowrap">
                      {fila.maxTemp === null ? '-' : `${Math.round(fila.maxTemp)}°/${Math.round(fila.minTemp!)}°`}
                    </span>
                    <span className="text-xs text-slate-400 whitespace-nowrap justify-self-end">{abierto ? '▲' : '▼'}</span>
                  </div>

                  <div
                    className="grid items-center gap-x-1 w-full"
                    style={{ gridTemplateColumns: '3.4fr 2.6fr 2.4fr 5.4fr 1fr' }}
                  >
                    <span className="text-[11px] text-slate-600 whitespace-nowrap">
                      💧 {fila.mm === null ? '-' : conGuionSiCero(fila.mm, `${fila.mm} mm`)}
                    </span>
                    <span className="text-[11px] text-slate-600 whitespace-nowrap">
                      {fila.prob === null ? '-' : conGuionSiCero(fila.prob, `${fila.prob}%`)}
                    </span>
                    <span className="text-[11px] text-slate-600 whitespace-nowrap">
                      UV {fila.uv === null ? '-' : conGuionSiCero(fila.uv, `${Math.round(fila.uv)}`)}
                    </span>
                    <span className="text-[11px] text-slate-600 whitespace-nowrap">
                      💨 {textoViento(fila.windVal, fila.windDir)}
                    </span>
                    {fila.tormenta ? (
                      <span className="text-[11px] whitespace-nowrap justify-self-end" aria-hidden title="Aviso de tormenta orientativo">⚡</span>
                    ) : (
                      <span className="text-[11px] whitespace-nowrap justify-self-end text-slate-300" aria-hidden>-</span>
                    )}
                  </div>
                </div>
              </button>

              {abierto && (
                <div className="border-t border-slate-200 px-4 py-3 space-y-3">
                  {servicioEfectivo === 'om' && (
                    <>
                      {/* Desktop: tabla completa, sin scroll, columnas al ancho de su contenido */}
                      <div className="hidden lg:block">
                        <table className="text-sm w-full table-fixed">
                          <thead>
                            <tr className="text-center text-slate-500">
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Hora</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">R</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">🌤️</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">🌡️</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Sens.</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Lluvia</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Prob.</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Viento</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Dir</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Ráfagas</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Hum</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Nub</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Presión</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Rocío</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">CAPE</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">LI</th>
                            </tr>
                          </thead>
                          <tbody>
                            {horasDelDia.map(({ hora, j }) => {
                              const esActual = hora.slice(0, 13) === horaActualPrefix
                              const filaClase = esActual
                                ? 'border-t border-slate-100 bg-sky-50 font-medium text-sky-900'
                                : 'border-t border-slate-100'
                              const riesgo = riesgoLluviaHora(horario, j)
                              const esRojo = riesgo.color === 'rojo'
                              const bordeFila = (posicion?: 'inicio' | 'fin') =>
                                esRojo
                                  ? `border-t-2 border-b-2 border-red-500 ${posicion === 'inicio' ? 'border-l-2' : ''} ${posicion === 'fin' ? 'border-r-2' : ''}`
                                  : ''
                              return (
                                <tr key={hora} className={filaClase}>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${bordeFila('inicio')}`}>{formatearHora(hora)}</td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${bordeFila()}`}>
                                    <span
                                      className={`inline-block w-2.5 h-2.5 rounded-full ${colorCirculoRiesgo(riesgo.color)}`}
                                      aria-hidden
                                      title={`Riesgo de lluvia (${riesgo.senales} señales)`}
                                    />
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${bordeFila()}`} aria-hidden>{iconoClima(horario.weather_code[j])}</td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoTemperatura(horario.temperature_2m[j])} ${bordeFila()}`}>{Math.round(horario.temperature_2m[j])}°</td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoTemperatura(horario.apparent_temperature[j])} ${bordeFila()}`}>{Math.round(horario.apparent_temperature[j])}°</td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${bordeFila()}`}>
                                    {conGuionSiCero(horario.precipitation[j], `${horario.precipitation[j]} mm`)}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${bordeFila()}`}>
                                    {conGuionSiCero(horario.precipitation_probability[j], `${horario.precipitation_probability[j]}%`)}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoViento(horario.wind_speed_10m[j])} ${bordeFila()}`}>
                                    {conGuionSiCero(horario.wind_speed_10m[j], `${Math.round(horario.wind_speed_10m[j])} km/h`)}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${bordeFila()}`}>{direccionViento(horario.wind_direction_10m[j])}</td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoViento(horario.wind_gusts_10m[j])} ${bordeFila()}`}>
                                    {conGuionSiCero(horario.wind_gusts_10m[j], `${Math.round(horario.wind_gusts_10m[j])} km/h`)}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${bordeFila()}`}>
                                    {conGuionSiCero(horario.relative_humidity_2m[j], `${horario.relative_humidity_2m[j]}%`)}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${bordeFila()}`}>
                                    {conGuionSiCero(horario.cloud_cover[j], `${horario.cloud_cover[j]}%`)}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${bordeFila()}`}>
                                    {Math.round(horario.pressure_msl[j])} {flechaPresion(horario.pressure_msl[j], horario.pressure_msl[j - 3])}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorDewPoint(horario.dew_point_2m[j])} ${bordeFila()}`}>
                                    {Math.round(horario.dew_point_2m[j])}°
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorCape(horario.cape[j])} ${bordeFila()}`}>
                                    {conGuionSiCero(horario.cape[j], `${Math.round(horario.cape[j])}`)}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorLiftedIndex(horario.lifted_index[j])} ${bordeFila('fin')}`}>
                                    {Math.round(horario.lifted_index[j])}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Tablet: cada hora apilada en varias líneas, sin scroll horizontal */}
                      <div className="hidden sm:block lg:hidden space-y-2">
                        {horasDelDia.map(({ hora, j }) => {
                          const esActual = hora.slice(0, 13) === horaActualPrefix
                          const riesgo = riesgoLluviaHora(horario, j)
                          return (
                            <div
                              key={hora}
                              className={
                                esActual
                                  ? 'rounded-lg bg-sky-50 border border-sky-100 px-3 py-2 text-xs'
                                  : 'rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs'
                              }
                            >
                              <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
                                <span className="whitespace-nowrap">{formatearHora(hora)}</span>
                                <span
                                  className={`inline-block w-2.5 h-2.5 rounded-full ${colorCirculoRiesgo(riesgo.color)}`}
                                  aria-hidden
                                  title={`Riesgo de lluvia (${riesgo.senales} señales)`}
                                />
                                <span aria-hidden>{iconoClima(horario.weather_code[j])}</span>
                                <span className="whitespace-nowrap">{Math.round(horario.temperature_2m[j])}°</span>
                                <span className="whitespace-nowrap text-slate-500">
                                  Sens. {Math.round(horario.apparent_temperature[j])}°
                                </span>
                              </div>
                              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-slate-600">
                                <span className="whitespace-nowrap">
                                  💧 {conGuionSiCero(horario.precipitation[j], `${horario.precipitation[j]} mm`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Prob. {conGuionSiCero(horario.precipitation_probability[j], `${horario.precipitation_probability[j]}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  💨 {conGuionSiCero(horario.wind_speed_10m[j], `${Math.round(horario.wind_speed_10m[j])} km/h`)}{' '}
                                  {direccionViento(horario.wind_direction_10m[j])}
                                </span>
                                <span className="whitespace-nowrap">
                                  Ráf. {conGuionSiCero(horario.wind_gusts_10m[j], `${Math.round(horario.wind_gusts_10m[j])} km/h`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Hum. {conGuionSiCero(horario.relative_humidity_2m[j], `${horario.relative_humidity_2m[j]}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Nub. {conGuionSiCero(horario.cloud_cover[j], `${horario.cloud_cover[j]}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Presión {Math.round(horario.pressure_msl[j])} {flechaPresion(horario.pressure_msl[j], horario.pressure_msl[j - 3])}
                                </span>
                                <span className={`whitespace-nowrap ${colorDewPoint(horario.dew_point_2m[j])}`}>
                                  Rocío {Math.round(horario.dew_point_2m[j])}°
                                </span>
                                <span className={`whitespace-nowrap ${colorCape(horario.cape[j])}`}>
                                  CAPE {conGuionSiCero(horario.cape[j], `${Math.round(horario.cape[j])}`)}
                                </span>
                                <span className={`whitespace-nowrap ${colorLiftedIndex(horario.lifted_index[j])}`}>
                                  LI {Math.round(horario.lifted_index[j])}
                                </span>
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      {/* Celular: cada hora compacta, sin scroll horizontal */}
                      <div className="sm:hidden space-y-1.5">
                        {horasDelDia.map(({ hora, j }) => {
                          const esActual = hora.slice(0, 13) === horaActualPrefix
                          const riesgo = riesgoLluviaHora(horario, j)
                          return (
                            <div
                              key={hora}
                              className={
                                esActual
                                  ? 'rounded-lg bg-sky-50 border border-sky-100 px-2 py-1.5 text-[10px]'
                                  : 'rounded-lg bg-slate-50 border border-slate-100 px-2 py-1.5 text-[10px]'
                              }
                            >
                              <div className="flex items-center gap-1.5 font-medium text-slate-800">
                                <span className="whitespace-nowrap">{formatearHora(hora)}</span>
                                <span
                                  className={`inline-block w-2 h-2 rounded-full ${colorCirculoRiesgo(riesgo.color)}`}
                                  aria-hidden
                                  title={`Riesgo de lluvia (${riesgo.senales} señales)`}
                                />
                                <span aria-hidden>{iconoClima(horario.weather_code[j])}</span>
                                <span className="whitespace-nowrap">{Math.round(horario.temperature_2m[j])}°</span>
                                <span className="whitespace-nowrap font-normal text-slate-500">
                                  Sens. {Math.round(horario.apparent_temperature[j])}°
                                </span>
                                <span className="whitespace-nowrap font-normal text-slate-600">
                                  💨 {conGuionSiCero(horario.wind_speed_10m[j], `${Math.round(horario.wind_speed_10m[j])} km/h`)}{' '}
                                  {direccionViento(horario.wind_direction_10m[j])}
                                </span>
                              </div>
                              <div className="mt-1 grid grid-cols-3 gap-x-1.5 gap-y-0.5 text-slate-600">
                                <span className="whitespace-nowrap">
                                  💧 {conGuionSiCero(horario.precipitation[j], `${horario.precipitation[j]} mm`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Prob. {conGuionSiCero(horario.precipitation_probability[j], `${horario.precipitation_probability[j]}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Ráf. {conGuionSiCero(horario.wind_gusts_10m[j], `${Math.round(horario.wind_gusts_10m[j])} km/h`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Hum. {conGuionSiCero(horario.relative_humidity_2m[j], `${horario.relative_humidity_2m[j]}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Nub. {conGuionSiCero(horario.cloud_cover[j], `${horario.cloud_cover[j]}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Presión {Math.round(horario.pressure_msl[j])} {flechaPresion(horario.pressure_msl[j], horario.pressure_msl[j - 3])}
                                </span>
                                <span className={`whitespace-nowrap ${colorDewPoint(horario.dew_point_2m[j])}`}>
                                  Rocío {Math.round(horario.dew_point_2m[j])}°
                                </span>
                                <span className={`whitespace-nowrap ${colorCape(horario.cape[j])}`}>
                                  CAPE {conGuionSiCero(horario.cape[j], `${Math.round(horario.cape[j])}`)}
                                </span>
                                <span className={`whitespace-nowrap ${colorLiftedIndex(horario.lifted_index[j])}`}>
                                  LI {Math.round(horario.lifted_index[j])}
                                </span>
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      <p className="text-[11px] text-slate-400 leading-snug">
                        Presión: ↑ sube, ↓ baja, → estable (cambio &lt;1 hPa) respecto de 3h antes · Rocío: amarillo ≥18°, naranja ≥21° ·
                        CAPE: amarillo ≥1000, naranja ≥2500 · LI (Lifted Index): amarillo ≤-3, naranja ≤-6 · Riesgo: indicador propio orientativo,
                        no un pronóstico oficial
                      </p>
                    </>
                  )}

                  {servicioEfectivo === 'met' && (
                    <>
                      {/* Desktop: tabla MET Norway, sin scroll */}
                      <div className="hidden lg:block">
                        <table className="text-sm w-full table-fixed">
                          <thead>
                            <tr className="text-center text-slate-500">
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Hora</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">🌤️</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">🌡️</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Lluvia</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Viento</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Dir</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Hum</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Nub</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Presión</th>
                            </tr>
                          </thead>
                          <tbody>
                            {horasMetDelDia.map((h) => {
                              const esActual = h.time.slice(0, 13) === horaActualPrefix
                              const filaClase = esActual
                                ? 'border-t border-slate-100 bg-sky-50 font-medium text-sky-900'
                                : 'border-t border-slate-100'
                              return (
                                <tr key={h.time} className={filaClase}>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">{formatearHora(h.time)}</td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center" aria-hidden>{iconoMet(h.symbolCode)}</td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoTemperatura(h.temperatura)}`}>
                                    {Math.round(h.temperatura)}°
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoViento(h.viento)}`}>
                                    {Math.round(h.viento)} km/h
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">{direccionViento(h.direccionViento)}</td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">{Math.round(h.humedad)}%</td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">{Math.round(h.nubosidad)}%</td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">{Math.round(h.presion)}</td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Tablet: cada hora apilada, sin scroll horizontal */}
                      <div className="hidden sm:block lg:hidden space-y-2">
                        {horasMetDelDia.map((h) => {
                          const esActual = h.time.slice(0, 13) === horaActualPrefix
                          return (
                            <div
                              key={h.time}
                              className={
                                esActual
                                  ? 'rounded-lg bg-sky-50 border border-sky-100 px-3 py-2 text-xs'
                                  : 'rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs'
                              }
                            >
                              <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
                                <span className="whitespace-nowrap">{formatearHora(h.time)}</span>
                                <span aria-hidden>{iconoMet(h.symbolCode)}</span>
                                <span className="whitespace-nowrap">{Math.round(h.temperatura)}°</span>
                              </div>
                              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-slate-600">
                                <span className="whitespace-nowrap">
                                  💧 {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  💨 {Math.round(h.viento)} km/h {direccionViento(h.direccionViento)}
                                </span>
                                <span className="whitespace-nowrap">Hum. {Math.round(h.humedad)}%</span>
                                <span className="whitespace-nowrap">Nub. {Math.round(h.nubosidad)}%</span>
                                <span className="whitespace-nowrap">Presión {Math.round(h.presion)}</span>
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      {/* Celular: cada hora compacta, sin scroll horizontal */}
                      <div className="sm:hidden space-y-1.5">
                        {horasMetDelDia.map((h) => {
                          const esActual = h.time.slice(0, 13) === horaActualPrefix
                          return (
                            <div
                              key={h.time}
                              className={
                                esActual
                                  ? 'rounded-lg bg-sky-50 border border-sky-100 px-2 py-1.5 text-[10px]'
                                  : 'rounded-lg bg-slate-50 border border-slate-100 px-2 py-1.5 text-[10px]'
                              }
                            >
                              <div className="flex items-center gap-1.5 font-medium text-slate-800">
                                <span className="whitespace-nowrap">{formatearHora(h.time)}</span>
                                <span aria-hidden>{iconoMet(h.symbolCode)}</span>
                                <span className="whitespace-nowrap">{Math.round(h.temperatura)}°</span>
                                <span className="whitespace-nowrap font-normal text-slate-600">
                                  💨 {Math.round(h.viento)} km/h {direccionViento(h.direccionViento)}
                                </span>
                              </div>
                              <div className="mt-1 grid grid-cols-3 gap-x-1.5 gap-y-0.5 text-slate-600">
                                <span className="whitespace-nowrap">
                                  💧 {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                </span>
                                <span className="whitespace-nowrap">Hum. {Math.round(h.humedad)}%</span>
                                <span className="whitespace-nowrap">Nub. {Math.round(h.nubosidad)}%</span>
                                <span className="whitespace-nowrap">Presión {Math.round(h.presion)}</span>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  )}

                  {servicioEfectivo === 'smn' && (
                    <>
                      {/* Desktop: tabla SMN, sin scroll */}
                      <div className="hidden lg:block">
                        <table className="text-sm w-full table-fixed">
                          <thead>
                            <tr className="text-center text-slate-500">
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Hora</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">🌡️</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Lluvia</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Viento</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Dir</th>
                            </tr>
                          </thead>
                          <tbody>
                            {horasSmnDelDia.map((h) => {
                              const esActual = h.time.slice(0, 13) === horaActualPrefix
                              const filaClase = esActual
                                ? 'border-t border-slate-100 bg-sky-50 font-medium text-sky-900'
                                : 'border-t border-slate-100'
                              return (
                                <tr key={h.time} className={filaClase}>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">{formatearHora(h.time)}</td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoTemperatura(h.temperatura)}`}>
                                    {Math.round(h.temperatura)}°
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoViento(h.viento)}`}>
                                    {conGuionSiCero(h.viento, `${Math.round(h.viento)} km/h`)}
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">{direccionViento(h.direccionViento)}</td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Tablet: cada hora apilada, sin scroll horizontal */}
                      <div className="hidden sm:block lg:hidden space-y-2">
                        {horasSmnDelDia.map((h) => {
                          const esActual = h.time.slice(0, 13) === horaActualPrefix
                          return (
                            <div
                              key={h.time}
                              className={
                                esActual
                                  ? 'rounded-lg bg-sky-50 border border-sky-100 px-3 py-2 text-xs'
                                  : 'rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs'
                              }
                            >
                              <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
                                <span className="whitespace-nowrap">{formatearHora(h.time)}</span>
                                <span className="whitespace-nowrap">{Math.round(h.temperatura)}°</span>
                              </div>
                              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-slate-600">
                                <span className="whitespace-nowrap">
                                  💧 {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  💨 {conGuionSiCero(h.viento, `${Math.round(h.viento)} km/h`)}{' '}
                                  {direccionViento(h.direccionViento)}
                                </span>
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      {/* Celular: cada hora compacta, sin scroll horizontal */}
                      <div className="sm:hidden space-y-1.5">
                        {horasSmnDelDia.map((h) => {
                          const esActual = h.time.slice(0, 13) === horaActualPrefix
                          return (
                            <div
                              key={h.time}
                              className={
                                esActual
                                  ? 'rounded-lg bg-sky-50 border border-sky-100 px-2 py-1.5 text-[10px]'
                                  : 'rounded-lg bg-slate-50 border border-slate-100 px-2 py-1.5 text-[10px]'
                              }
                            >
                              <div className="flex items-center gap-1.5 font-medium text-slate-800">
                                <span className="whitespace-nowrap">{formatearHora(h.time)}</span>
                                <span className="whitespace-nowrap">{Math.round(h.temperatura)}°</span>
                                <span className="whitespace-nowrap font-normal text-slate-600">
                                  💨 {conGuionSiCero(h.viento, `${Math.round(h.viento)} km/h`)}{' '}
                                  {direccionViento(h.direccionViento)}
                                </span>
                              </div>
                              <div className="mt-1 grid grid-cols-3 gap-x-1.5 gap-y-0.5 text-slate-600">
                                <span className="whitespace-nowrap">
                                  💧 {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                </span>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                      <p className="text-[11px] text-slate-400">Fuente: SMN</p>
                    </>
                  )}

                  {servicioEfectivo === 'ow' && (
                    <>
                      {/* Desktop: tabla OpenWeather, sin scroll */}
                      <div className="hidden lg:block">
                        <table className="text-sm w-full table-fixed">
                          <thead>
                            <tr className="text-center text-slate-500">
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Hora</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">🌤️</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">🌡️</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Sens.</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Lluvia</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Prob.</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Viento</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Dir</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Ráfagas</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Hum</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Nub</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Presión</th>
                            </tr>
                          </thead>
                          <tbody>
                            {horasOwDelDia.map((h) => {
                              const esActual = h.time.slice(0, 13) === horaActualPrefix
                              const filaClase = esActual
                                ? 'border-t border-slate-100 bg-sky-50 font-medium text-sky-900'
                                : 'border-t border-slate-100'
                              return (
                                <tr key={h.time} className={filaClase}>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">{formatearHora(h.time)}</td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center" aria-hidden>{iconoOpenWeather(h.icono)}</td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoTemperatura(h.temperatura)}`}>
                                    {Math.round(h.temperatura)}°
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoTemperatura(h.sensacion)}`}>
                                    {Math.round(h.sensacion)}°
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {conGuionSiCero(h.probabilidad, `${h.probabilidad}%`)}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoViento(h.viento)}`}>
                                    {conGuionSiCero(h.viento, `${Math.round(h.viento)} km/h`)}
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">{direccionViento(h.direccionViento)}</td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoViento(h.rafagas ?? 0)}`}>
                                    {h.rafagas === null ? '-' : conGuionSiCero(h.rafagas, `${Math.round(h.rafagas)} km/h`)}
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {conGuionSiCero(h.humedad, `${h.humedad}%`)}
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {conGuionSiCero(h.nubosidad, `${h.nubosidad}%`)}
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {conGuionSiCero(h.presion, `${Math.round(h.presion)}`)}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Tablet: cada hora apilada, sin scroll horizontal */}
                      <div className="hidden sm:block lg:hidden space-y-2">
                        {horasOwDelDia.map((h) => {
                          const esActual = h.time.slice(0, 13) === horaActualPrefix
                          return (
                            <div
                              key={h.time}
                              className={
                                esActual
                                  ? 'rounded-lg bg-sky-50 border border-sky-100 px-3 py-2 text-xs'
                                  : 'rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs'
                              }
                            >
                              <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
                                <span className="whitespace-nowrap">{formatearHora(h.time)}</span>
                                <span aria-hidden>{iconoOpenWeather(h.icono)}</span>
                                <span className="whitespace-nowrap">{Math.round(h.temperatura)}°</span>
                                <span className="whitespace-nowrap text-slate-500">
                                  Sens. {Math.round(h.sensacion)}°
                                </span>
                              </div>
                              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-slate-600">
                                <span className="whitespace-nowrap">
                                  💧 {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Prob. {conGuionSiCero(h.probabilidad, `${h.probabilidad}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  💨 {conGuionSiCero(h.viento, `${Math.round(h.viento)} km/h`)}{' '}
                                  {direccionViento(h.direccionViento)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Ráf. {h.rafagas === null ? '-' : conGuionSiCero(h.rafagas, `${Math.round(h.rafagas)} km/h`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Hum. {conGuionSiCero(h.humedad, `${h.humedad}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Nub. {conGuionSiCero(h.nubosidad, `${h.nubosidad}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Presión {conGuionSiCero(h.presion, `${Math.round(h.presion)}`)}
                                </span>
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      {/* Celular: cada hora compacta, sin scroll horizontal */}
                      <div className="sm:hidden space-y-1.5">
                        {horasOwDelDia.map((h) => {
                          const esActual = h.time.slice(0, 13) === horaActualPrefix
                          return (
                            <div
                              key={h.time}
                              className={
                                esActual
                                  ? 'rounded-lg bg-sky-50 border border-sky-100 px-2 py-1.5 text-[10px]'
                                  : 'rounded-lg bg-slate-50 border border-slate-100 px-2 py-1.5 text-[10px]'
                              }
                            >
                              <div className="flex items-center gap-1.5 font-medium text-slate-800">
                                <span className="whitespace-nowrap">{formatearHora(h.time)}</span>
                                <span aria-hidden>{iconoOpenWeather(h.icono)}</span>
                                <span className="whitespace-nowrap">{Math.round(h.temperatura)}°</span>
                                <span className="whitespace-nowrap font-normal text-slate-500">
                                  Sens. {Math.round(h.sensacion)}°
                                </span>
                                <span className="whitespace-nowrap font-normal text-slate-600">
                                  💨 {conGuionSiCero(h.viento, `${Math.round(h.viento)} km/h`)}{' '}
                                  {direccionViento(h.direccionViento)}
                                </span>
                              </div>
                              <div className="mt-1 grid grid-cols-3 gap-x-1.5 gap-y-0.5 text-slate-600">
                                <span className="whitespace-nowrap">
                                  💧 {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Prob. {conGuionSiCero(h.probabilidad, `${h.probabilidad}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Ráf. {h.rafagas === null ? '-' : conGuionSiCero(h.rafagas, `${Math.round(h.rafagas)} km/h`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Hum. {conGuionSiCero(h.humedad, `${h.humedad}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Nub. {conGuionSiCero(h.nubosidad, `${h.nubosidad}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Presión {conGuionSiCero(h.presion, `${Math.round(h.presion)}`)}
                                </span>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                      <p className="text-[11px] text-slate-400">Fuente: OpenWeather</p>
                    </>
                  )}

                  {servicioEfectivo === 'tt' && (
                    <>
                      {/* Desktop: tabla Tomorrow.io, sin scroll */}
                      <div className="hidden lg:block">
                        <table className="text-sm w-full table-fixed">
                          <thead>
                            <tr className="text-center text-slate-500">
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Hora</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">🌤️</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">🌡️</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Sens.</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Lluvia</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Prob.</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Viento</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Dir</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Ráfagas</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Hum</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Nub</th>
                              <th className="py-1 px-2 font-medium whitespace-nowrap">Presión</th>
                            </tr>
                          </thead>
                          <tbody>
                            {horasTtDelDia.map((h) => {
                              const esActual = h.time.slice(0, 13) === horaActualPrefix
                              const filaClase = esActual
                                ? 'border-t border-slate-100 bg-sky-50 font-medium text-sky-900'
                                : 'border-t border-slate-100'
                              return (
                                <tr key={h.time} className={filaClase}>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">{formatearHora(h.time)}</td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center" aria-hidden>{iconoTomorrow(h.weatherCode)}</td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoTemperatura(h.temperatura)}`}>
                                    {Math.round(h.temperatura)}°
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoTemperatura(h.sensacion)}`}>
                                    {Math.round(h.sensacion)}°
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {conGuionSiCero(h.probabilidad, `${h.probabilidad}%`)}
                                  </td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoViento(h.viento)}`}>
                                    {conGuionSiCero(h.viento, `${Math.round(h.viento)} km/h`)}
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">{direccionViento(h.direccionViento)}</td>
                                  <td className={`py-1 px-2 whitespace-nowrap text-center ${colorTextoViento(h.rafagas ?? 0)}`}>
                                    {h.rafagas === null ? '-' : conGuionSiCero(h.rafagas, `${Math.round(h.rafagas)} km/h`)}
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {conGuionSiCero(h.humedad, `${h.humedad}%`)}
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {conGuionSiCero(h.nubosidad, `${Math.round(h.nubosidad)}%`)}
                                  </td>
                                  <td className="py-1 px-2 whitespace-nowrap text-center">
                                    {h.presion === null ? '-' : conGuionSiCero(h.presion, `${Math.round(h.presion)}`)}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Tablet: cada hora apilada, sin scroll horizontal */}
                      <div className="hidden sm:block lg:hidden space-y-2">
                        {horasTtDelDia.map((h) => {
                          const esActual = h.time.slice(0, 13) === horaActualPrefix
                          return (
                            <div
                              key={h.time}
                              className={
                                esActual
                                  ? 'rounded-lg bg-sky-50 border border-sky-100 px-3 py-2 text-xs'
                                  : 'rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs'
                              }
                            >
                              <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
                                <span className="whitespace-nowrap">{formatearHora(h.time)}</span>
                                <span aria-hidden>{iconoTomorrow(h.weatherCode)}</span>
                                <span className="whitespace-nowrap">{Math.round(h.temperatura)}°</span>
                                <span className="whitespace-nowrap text-slate-500">
                                  Sens. {Math.round(h.sensacion)}°
                                </span>
                              </div>
                              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-slate-600">
                                <span className="whitespace-nowrap">
                                  💧 {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Prob. {conGuionSiCero(h.probabilidad, `${h.probabilidad}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  💨 {conGuionSiCero(h.viento, `${Math.round(h.viento)} km/h`)}{' '}
                                  {direccionViento(h.direccionViento)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Ráf. {h.rafagas === null ? '-' : conGuionSiCero(h.rafagas, `${Math.round(h.rafagas)} km/h`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Hum. {conGuionSiCero(h.humedad, `${h.humedad}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Nub. {conGuionSiCero(h.nubosidad, `${Math.round(h.nubosidad)}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Presión {h.presion === null ? '-' : conGuionSiCero(h.presion, `${Math.round(h.presion)}`)}
                                </span>
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      {/* Celular: cada hora compacta, sin scroll horizontal */}
                      <div className="sm:hidden space-y-1.5">
                        {horasTtDelDia.map((h) => {
                          const esActual = h.time.slice(0, 13) === horaActualPrefix
                          return (
                            <div
                              key={h.time}
                              className={
                                esActual
                                  ? 'rounded-lg bg-sky-50 border border-sky-100 px-2 py-1.5 text-[10px]'
                                  : 'rounded-lg bg-slate-50 border border-slate-100 px-2 py-1.5 text-[10px]'
                              }
                            >
                              <div className="flex items-center gap-1.5 font-medium text-slate-800">
                                <span className="whitespace-nowrap">{formatearHora(h.time)}</span>
                                <span aria-hidden>{iconoTomorrow(h.weatherCode)}</span>
                                <span className="whitespace-nowrap">{Math.round(h.temperatura)}°</span>
                                <span className="whitespace-nowrap font-normal text-slate-500">
                                  Sens. {Math.round(h.sensacion)}°
                                </span>
                                <span className="whitespace-nowrap font-normal text-slate-600">
                                  💨 {conGuionSiCero(h.viento, `${Math.round(h.viento)} km/h`)}{' '}
                                  {direccionViento(h.direccionViento)}
                                </span>
                              </div>
                              <div className="mt-1 grid grid-cols-3 gap-x-1.5 gap-y-0.5 text-slate-600">
                                <span className="whitespace-nowrap">
                                  💧 {conGuionSiCero(h.lluvia, `${h.lluvia} mm`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Prob. {conGuionSiCero(h.probabilidad, `${h.probabilidad}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Ráf. {h.rafagas === null ? '-' : conGuionSiCero(h.rafagas, `${Math.round(h.rafagas)} km/h`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Hum. {conGuionSiCero(h.humedad, `${h.humedad}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Nub. {conGuionSiCero(h.nubosidad, `${Math.round(h.nubosidad)}%`)}
                                </span>
                                <span className="whitespace-nowrap">
                                  Presión {h.presion === null ? '-' : conGuionSiCero(h.presion, `${Math.round(h.presion)}`)}
                                </span>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                      <p className="text-[11px] text-slate-400">Fuente: Tomorrow.io</p>
                    </>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default ResumenDiario
