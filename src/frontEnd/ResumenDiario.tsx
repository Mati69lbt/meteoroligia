import { useEffect, useRef, useState } from 'react'
import type { ClimaActual, ClimaDiario, ClimaHorario } from '../info_apis/openMeteo'
import { iconoMet, type ClimaHoraMet } from '../info_apis/metNorway'
import type { EstacionSmnCercana } from '../info_apis/smn'
import { iconoOpenWeather, type CiudadOpenWeatherCercana } from '../info_apis/openWeather'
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
  type NivelTormenta,
} from './formato'

function peorNivelTormenta(niveles: NivelTormenta[]): NivelTormenta {
  if (niveles.includes('Tormenta')) return 'Tormenta'
  if (niveles.includes('Posible')) return 'Posible'
  return null
}

interface Props {
  diario: ClimaDiario
  horario: ClimaHorario
  actual: ClimaActual
  horasMet: ClimaHoraMet[] | null
  estacionSmn: EstacionSmnCercana | null
  ciudadOpenWeather: CiudadOpenWeatherCercana | null
}

function ResumenDiario({ diario, horario, actual, horasMet, estacionSmn, ciudadOpenWeather }: Props) {
  const [diaAbierto, setDiaAbierto] = useState<number | null>(0)
  const [pestañaPorDia, setPestañaPorDia] = useState<Record<number, 'om' | 'met' | 'smn' | 'ow'>>({})
  const horasSmn = estacionSmn?.estacion.pronostico ?? null
  const horasOw = ciudadOpenWeather?.ciudad.horas ?? null
  const horaActualPrefix = actual.time.slice(0, 13)
  const refsDias = useRef<Record<number, HTMLDivElement | null>>({})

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

  return (
    <section className="mx-auto w-full max-w-5xl space-y-2">
      <h2 className="text-base font-semibold text-slate-700">Próximos 7 días</h2>

      <div className="space-y-1">
        {diario.time.map((dia, i) => {
          const abierto = diaAbierto === i
          const horasDelDia = horario.time
            .map((hora, j) => ({ hora, j }))
            .filter(({ hora }) => hora.startsWith(dia))

          const horasMetDelDia = (horasMet ?? []).filter((h) => h.time.startsWith(dia))
          const horasSmnDelDia = (horasSmn ?? []).filter((h) => h.time.startsWith(dia))
          const horasOwDelDia = (horasOw ?? []).filter((h) => h.time.startsWith(dia))
          const mostrarPestañaMet = horasMetDelDia.length > 0
          const mostrarPestañaSmn = horasSmnDelDia.length > 0
          const mostrarPestañaOw = horasOwDelDia.length > 0
          const mostrarPestañas = mostrarPestañaMet || mostrarPestañaSmn || mostrarPestañaOw
          const pestañaActiva = pestañaPorDia[i] ?? 'om'

          const tormentaDia = peorNivelTormenta(
            horasDelDia.map(({ j }) =>
              nivelTormentaHora(
                horario.weather_code[j],
                horario.cape[j],
                horario.lifted_index[j],
                horario.precipitation_probability[j],
              ),
            ),
          )

          return (
            <div
              key={dia}
              ref={(el) => {
                refsDias.current[i] = el
              }}
              className={
                tormentaDia
                  ? 'w-full rounded-xl border-2 border-violet-400 bg-white overflow-hidden'
                  : 'w-full rounded-xl border border-slate-200 bg-white overflow-hidden'
              }
            >
              <button
                onClick={() => setDiaAbierto(abierto ? null : i)}
                className="w-full grid items-center justify-evenly px-3 py-2 text-left text-sm"
                style={{
                  gridTemplateColumns:
                    '4rem 6.5rem 6.5rem 1.5rem 4rem 4.5rem 3rem 3.5rem 5.5rem 1.5rem 1.25rem',
                }}
              >
                <span className="font-medium text-slate-800 whitespace-nowrap">
                  {formatearFecha(dia)}
                </span>
                <span className="text-slate-500 whitespace-nowrap">
                  🌅 {formatearHora(diario.sunrise[i])}
                </span>
                <span className="text-slate-500 whitespace-nowrap">
                  🌇 {formatearHora(diario.sunset[i])}
                </span>
                <span aria-hidden>{iconoClima(diario.weather_code[i])}</span>
                <span className="font-semibold text-slate-900 whitespace-nowrap">
                  {Math.round(diario.temperature_2m_max[i])}°/{Math.round(diario.temperature_2m_min[i])}°
                </span>
                <span className="text-slate-600 whitespace-nowrap">
                  💧 {conGuionSiCero(diario.precipitation_sum[i], `${diario.precipitation_sum[i]} mm`)}
                </span>
                <span className="text-slate-600 whitespace-nowrap">
                  {conGuionSiCero(diario.precipitation_probability_max[i], `${diario.precipitation_probability_max[i]}%`)}
                </span>
                <span className="text-slate-600 whitespace-nowrap">
                  UV {conGuionSiCero(diario.uv_index_max[i], `${Math.round(diario.uv_index_max[i])}`)}
                </span>
                <span className="text-slate-600 whitespace-nowrap">
                  💨 {conGuionSiCero(diario.wind_speed_10m_max[i], `${Math.round(diario.wind_speed_10m_max[i])} km/h`)}{' '}
                  {direccionViento(diario.wind_direction_10m_dominant[i])}
                </span>
                {tormentaDia ? (
                  <span aria-hidden title="Aviso de tormenta orientativo">⚡</span>
                ) : (
                  <span aria-hidden className="text-slate-300">-</span>
                )}
                <span className="text-slate-400">{abierto ? '▲' : '▼'}</span>
              </button>

              {abierto && (
                <div className="border-t border-slate-200 px-4 py-3 space-y-3">
                  {mostrarPestañas && (
                    <div className="flex gap-1 text-xs font-medium">
                      <button
                        onClick={() => setPestañaPorDia((prev) => ({ ...prev, [i]: 'om' }))}
                        className={
                          pestañaActiva === 'om'
                            ? 'rounded-full bg-sky-600 px-3 py-1 text-white'
                            : 'rounded-full bg-slate-100 px-3 py-1 text-slate-600'
                        }
                      >
                        Open-Meteo
                      </button>
                      {mostrarPestañaMet && (
                        <button
                          onClick={() => setPestañaPorDia((prev) => ({ ...prev, [i]: 'met' }))}
                          className={
                            pestañaActiva === 'met'
                              ? 'rounded-full bg-sky-600 px-3 py-1 text-white'
                              : 'rounded-full bg-slate-100 px-3 py-1 text-slate-600'
                          }
                        >
                          MET Norway
                        </button>
                      )}
                      {mostrarPestañaSmn && (
                        <button
                          onClick={() => setPestañaPorDia((prev) => ({ ...prev, [i]: 'smn' }))}
                          className={
                            pestañaActiva === 'smn'
                              ? 'rounded-full bg-sky-600 px-3 py-1 text-white'
                              : 'rounded-full bg-slate-100 px-3 py-1 text-slate-600'
                          }
                        >
                          SMN
                        </button>
                      )}
                      {mostrarPestañaOw && (
                        <button
                          onClick={() => setPestañaPorDia((prev) => ({ ...prev, [i]: 'ow' }))}
                          className={
                            pestañaActiva === 'ow'
                              ? 'rounded-full bg-sky-600 px-3 py-1 text-white'
                              : 'rounded-full bg-slate-100 px-3 py-1 text-slate-600'
                          }
                        >
                          OpenWeather
                        </button>
                      )}
                    </div>
                  )}

                  {(!mostrarPestañas || pestañaActiva === 'om') && (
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

                  {/* Mobile/tablet: cada hora apilada en varias líneas, sin scroll horizontal */}
                  <div className="lg:hidden space-y-2">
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

                  <p className="text-[11px] text-slate-400 leading-snug">
                    Presión: ↑ sube, ↓ baja, → estable (cambio &lt;1 hPa) respecto de 3h antes · Rocío: amarillo ≥18°, naranja ≥21° ·
                    CAPE: amarillo ≥1000, naranja ≥2500 · LI (Lifted Index): amarillo ≤-3, naranja ≤-6 · Riesgo: indicador propio orientativo,
                    no un pronóstico oficial
                  </p>
                    </>
                  )}

                  {mostrarPestañas && pestañaActiva === 'met' && (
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

                      {/* Mobile/tablet: cada hora apilada, sin scroll horizontal */}
                      <div className="lg:hidden space-y-2">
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
                    </>
                  )}

                  {mostrarPestañaSmn && pestañaActiva === 'smn' && (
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

                      {/* Mobile/tablet: cada hora apilada, sin scroll horizontal */}
                      <div className="lg:hidden space-y-2">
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
                      <p className="text-[11px] text-slate-400">Fuente: SMN</p>
                    </>
                  )}

                  {mostrarPestañaOw && pestañaActiva === 'ow' && (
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

                      {/* Mobile/tablet: cada hora apilada, sin scroll horizontal */}
                      <div className="lg:hidden space-y-2">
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
                      <p className="text-[11px] text-slate-400">Fuente: OpenWeather</p>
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
