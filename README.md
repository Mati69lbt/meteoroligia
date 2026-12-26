# Meteorología

App para decidir si conviene salir en bici, usando datos de [Open-Meteo](https://open-meteo.com/) (pronóstico actual, horario y diario, sin necesidad de API key).

## Cómo correrlo

```bash
npm install
npm run dev
```

Otros scripts: `npm run build` (compila y buildea), `npm run preview` (sirve el build), `npm run lint`.

## Estructura

- `src/info_apis/openMeteo.ts`: llamadas a la API de Open-Meteo (pronóstico por coordenadas y búsqueda de ciudad por nombre) y los tipos de datos (`ClimaActual`, `ClimaDiario`, `ClimaHorario`).
- `src/frontEnd/`: componentes de interfaz.
  - `SelectorCiudad.tsx`: buscador de ciudad + atajos rápidos (Paraná, Marcos Juárez).
  - `EstadoActual.tsx`: tarjeta con el clima actual.
  - `ResumenDiario.tsx`: acordeón de los próximos 7 días con el detalle hora por hora.
  - `formato.ts`: funciones de formato, colores y umbrales (iconos, dirección de viento, flecha de presión, niveles de tormenta, etc.).

## Columnas de la tabla horaria y qué significa cada color

| Columna | Significado |
|---|---|
| Hora | Hora local. Fila resaltada en celeste = hora actual. |
| Riesgo | Círculo de color con el riesgo de lluvia calculado por la app para esa hora (ver sección siguiente). |
| 🌤️ | Ícono según el código de clima de Open-Meteo. |
| 🌡️ | Temperatura. Número pintado de color: 🌸 menos de 10°, 🟢 de 10° a 20°, 🟡 de 20° a 30°, 🔴 más de 30°. |
| Sens. | Sensación térmica (temperatura aparente). Mismo color que Temperatura, según su propio valor. |
| Lluvia | Precipitación en mm (muestra "-" si es 0). |
| Prob. | Probabilidad de precipitación (%). |
| Viento | Velocidad del viento. Número pintado de color: 🟢 menor a 40 km/h, 🟡 de 40 a 60 km/h, 🔴 más de 60 km/h. |
| Dir | Dirección del viento (N, NE, E, SE, S, SO, O, NO). |
| Ráfagas | Velocidad de ráfagas de viento. Mismo color que Viento, según su propio valor. |
| Hum | Humedad relativa (%). |
| Nub | Nubosidad (%). |
| Presión | Presión a nivel del mar, con flecha: ↑ sube, ↓ baja, → estable, comparando contra el valor de 3 horas antes (cambio ≥1 hPa para considerarse suba o baja). |
| Rocío | Punto de rocío. Se pinta **amarillo** desde 18°, **naranja** desde 21°. |
| CAPE | Energía potencial convectiva disponible. Se pinta **amarillo** desde 1000, **naranja** desde 2500. |
| LI | Lifted Index. Se pinta **amarillo** desde -3, **naranja** desde -6 (cuanto más negativo, más inestable el aire). |

Además, cada día de la lista se marca con un borde violeta y un ⚡ si alguna hora de ese día tiene código de tormenta, o CAPE ≥1000 junto con LI ≤-2 y probabilidad de lluvia ≥30% (aviso orientativo).

En la tarjeta de estado actual hay un indicador de riesgo de lluvia: un círculo de color con el riesgo de la hora actual, y un texto con el peor riesgo de las próximas 3 horas ("Poco probable", "Puede llover", "Muy probable y fuerte").

## Indicador de riesgo de lluvia (propio, orientativo)

El pronóstico de milímetros puede fallar, sobre todo para lluvias convectivas (tormentas) que se forman con poca anticipación. Por eso la app calcula, hora por hora, un indicador propio a partir de varias señales además del dato de lluvia. **Es una guía orientativa armada con reglas simples, no un pronóstico oficial ni algo validado científicamente.** Para decisiones importantes, conviene mirar el radar y las alertas del [Servicio Meteorológico Nacional](https://www.smn.gob.ar/).

### Señales (cada una suma 1 punto)

- **Presión en baja**: 3 hPa o más por debajo de la de 3 horas antes.
- **Punto de rocío alto**: 18° o más.
- **Aire inestable**: CAPE ≥ 1000, o Lifted Index ≤ -3.
- **Humedad y nubosidad en alza**: humedad subiendo 10 puntos o más Y nubosidad subiendo 20 puntos o más, respecto de 3 horas antes.
- **Viento húmedo**: viento del N o NE, o que giró de N/NE a S/SO/SE en las últimas 3 horas.
- **Probabilidad de lluvia**: mayor a 0%.

### Color resultante

- 🔴 **Rojo**: código de clima de tormenta (95, 96 o 99); o lluvia ≥ 2,5 mm con probabilidad ≥ 50%; o 4 señales o más Y probabilidad ≥ 30% Y lluvia ≥ 1 mm.
- 🟡 **Amarillo**: lluvia mayor a 0 mm; o probabilidad ≥ 30%; o 2 señales o más (si son 4 o más pero no cumple probabilidad ≥ 30% y lluvia ≥ 1 mm, queda en amarillo).
- 🟢 **Verde**: el resto de los casos.

**Importante:** ninguna señal por sí sola asegura que vaya a llover, y el color es apenas una simplificación de varias reglas combinadas. Úsalo como un indicio más, no como certeza.
