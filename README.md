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
| 🌤️ | Ícono según el código de clima de Open-Meteo. |
| 🌡️ | Temperatura. |
| Sens. | Sensación térmica (temperatura aparente). |
| Lluvia | Precipitación en mm (muestra "-" si es 0). |
| Prob. | Probabilidad de precipitación (%). |
| Viento | Velocidad del viento. |
| Dir | Dirección del viento (N, NE, E, SE, S, SO, O, NO). |
| Ráfagas | Velocidad de ráfagas de viento. |
| Hum | Humedad relativa (%). |
| Nub | Nubosidad (%). |
| Presión | Presión a nivel del mar, con flecha: ↑ sube, ↓ baja, → estable, comparando contra el valor de 3 horas antes (cambio ≥1 hPa para considerarse suba o baja). |
| Rocío | Punto de rocío. Se pinta **amarillo** desde 18°, **naranja** desde 21°. |
| CAPE | Energía potencial convectiva disponible. Se pinta **amarillo** desde 1000, **naranja** desde 2500. |
| LI | Lifted Index. Se pinta **amarillo** desde -3, **naranja** desde -6 (cuanto más negativo, más inestable el aire). |

Además, cada día de la lista se marca con un borde violeta y un ⚡ si alguna hora de ese día tiene código de tormenta, o CAPE ≥1000 junto con LI ≤-2 y probabilidad de lluvia ≥30% (aviso orientativo).

En la tarjeta de estado actual, la nubosidad lleva una etiqueta de riesgo convectivo ("Estable", "Posible tormenta", "Riesgo alto") calculada con los mismos umbrales de CAPE y LI.

## ¿Puede llover aunque la app diga 0 mm?

Sí. El pronóstico de milímetros puede fallar, sobre todo para lluvias convectivas (tormentas) que se forman con poca anticipación. Por eso conviene mirar otras señales, además del dato de lluvia:

- **Presión que baja sostenido**: si cae unos 3 hPa o más en 3 a 6 horas, suele indicar que se acerca un sistema con mal tiempo.
- **Punto de rocío alto**: 18° o más indica que hay mucha humedad disponible en el aire; desde 21°, todavía más.
- **Aire inestable**: CAPE desde 1000 (desde 2500 ya es alto) junto con Lifted Index negativo (desde -3, y con más atención desde -6) indica que el aire tiene potencial para formar tormentas.
- **Humedad y nubosidad en aumento**: si ambas vienen subiendo hora a hora, el ambiente se está cargando de humedad.
- **Viento que gira**: viento del norte o noreste suele traer aire cálido y húmedo; si después gira al sur, normalmente marca el paso de un frente.
- **Probabilidad de lluvia mayor a 0%**: aunque los mm pronosticados sean 0, una probabilidad mayor a 0% ya es una señal de alerta.

### Tabla de decisión

| Señales presentes | Riesgo |
|---|---|
| 0 o 1 | Bajo |
| 2 | Atento |
| 3 o más | Llevar impermeable o cambiar el horario |

**Importante:** ninguna señal por sí sola asegura que vaya a llover. Esta guía es un conjunto de reglas orientativas, no validadas científicamente. Para las próximas horas, siempre conviene mirar el radar y las alertas oficiales del [Servicio Meteorológico Nacional](https://www.smn.gob.ar/).
