# Archivos entre Daily y Claude Duet

La app y las tareas programadas de Duet se pasan datos por una carpeta de Google Drive (`duet.folderId`). Son archivos `text/plain` con un JSON adentro. Si hay más de uno con el mismo nombre, vale el más nuevo.

## Horarios

Con una daily a las 12:00 y el cierre del viernes a las 18:00:

| Cuándo | Quién | Qué hace |
| --- | --- | --- |
| 11:30 (30 minutos antes) | App | Publica `daily-sesiones-<día>.json` |
| 11:40 (20 minutos antes) | Duet | Lee ese archivo, manda el texto y escribe `daily-texto-<día>.json` |
| 11:55 (5 minutos antes) | App | Usa el texto de Duet, o arma el suyo si no está |
| Viernes 17:30 (30 minutos antes) | App | Publica `daily-semana-<lunes>.json` |
| Viernes 17:50 (10 minutos antes) | Duet | Lo suma al resumen de la semana |

Si la máquina se despierta cuando faltan menos de 10 minutos para la daily o para el cierre, la app no publica, porque Duet ya no lo leería.

## Cómo leerlos

`read_file_content` del conector de Drive tiene dos particularidades con estos archivos:

- **Recién creados pueden venir vacíos**, más o menos durante el primer minuto. La app vuelve a leer cada 15 segundos, hasta 90 segundos en total, y si sigue vacío arma su propio texto.
- **El texto vuelve con escapes de Markdown** (`\[`, `\_`, `\#`), así que no es JSON válido tal cual. La app los saca con código.

`download_file_content` devuelve el archivo exacto, en base64. Del lado de Duet conviene usar ese.

## `daily-sesiones-<día>.json` (lo escribe la app)

`<día>` es el de la daily, en formato `YYYY-MM-DD`.

```json
{
  "tipo": "ventana",
  "dia": "2026-12-14",
  "generado": "2026-12-14T11:30:00-03:00",
  "desde": "2026-12-11T12:00:00-03:00",
  "hasta": "2026-12-14T11:30:00-03:00",
  "tiempoTotal": "1 h 30 m",
  "porRepo": [{ "repo": "acme/web-app", "tiempo": "1 h 30 m" }],
  "temas": [
    {
      "id": "acme-web-app--feat-x",
      "nombre": "Modales",
      "repo": "acme/web-app",
      "rama": "feat/x",
      "tiempo": "1 h 30 m",
      "prs": ["#2214 Modales (esperando review, 12 archivos)"],
      "commits": ["feat: modal de confirmación"]
    }
  ],
  "slack": { "desde": "2026-12-11T11:55:00-03:00", "canales": ["soporte"] }
}
```

`slack` es `null` si la app no lee Slack. Si está, dice desde cuándo faltan leer los pedidos y en qué canales.

## `daily-texto-<día>.json` (lo escribe Duet)

```json
{
  "dia": "2026-12-14",
  "generado": "2026-12-14T11:47:00-03:00",
  "ayer": ["Migré los modales (#2214)"],
  "hoy": ["Sigo con Tiendas"],
  "necesito": ["Review de #2214"],
  "resumenPorTema": [{ "id": "acme-web-app--feat-x", "resumen": "Migré los modales que faltaban." }],
  "slack": {
    "desde": "2026-12-11T11:55:00-03:00",
    "hasta": "2026-12-14T11:46:00-03:00",
    "pedidos": [
      {
        "permalink": "https://acme.slack.com/archives/C1/p1",
        "lugar": "canal",
        "canal": "soporte",
        "persona": null,
        "autor": "Ana",
        "hora": "2026-12-11T17:15:00-03:00",
        "frase": null,
        "titulo": "Agregar filtro por fecha",
        "tipo": "cambio",
        "paraMi": "seguro"
      }
    ]
  }
}
```

- `dia`, `generado`, `ayer`, `hoy` y `necesito` son obligatorios, y al menos una sección tiene que tener algo.
- El texto vale una hora desde `generado`.
- `resumenPorTema` usa los `id` de `temas`.
- `slack` va solo si Duet leyó todos los pedidos desde `slack.desde`. Si falta, empieza más tarde o trae algún pedido con un campo inválido, la app lee Slack por su cuenta.
- `lugar` es `canal`, `hilo` o `dm`: para un `dm` va `persona`; para los otros, `canal`. `tipo` es `bug` o `cambio`. `paraMi` es `seguro` o `dudoso`. `frase` puede ir en `null` para no copiar texto de Slack a Drive.

## `daily-semana-<lunes>.json` (lo escribe la app)

Como el de la daily, con `"tipo": "semana"`, `semana` (el lunes), `porDia` (`[{ "dia", "tiempo" }]`) y, en cada tema, `dias` y `resumen` (o `null`) en lugar de `commits`.
