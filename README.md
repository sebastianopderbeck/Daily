# Daily

Una página que te dice qué hiciste ayer con Claude Code, para tener listo lo que vas a contar en la daily.

![Resumen del día de Daily con datos de ejemplo](docs/screenshot.png)

Cada día con daily, 5 minutos antes de la reunión, un agente (launchd en macOS, un timer de systemd en Linux y WSL):

1. lee tus sesiones de Claude Code del día anterior y de lo que pasó desde la daily anterior (`~/.claude/projects`, las de la CLI y las de la extensión del IDE);
2. las agrupa por repo y rama, cruza cada rama con su PR en GitHub y cada PR con su item en Monday (por el link `[Finishes #ID]` del PR);
3. le pide a `claude -p` un texto corto para la daily (Ayer, Hoy, Necesito) y, si falla, arma uno con reglas;
4. escribe los datos en `~/.daily/` y abre `~/.daily/site/index.html` en el navegador.

La página funciona sin servidor, desde `file://`. Tiene tres pantallas: el resumen, un modo daily para leer en la reunión (con cronómetro) y el detalle de cada tema.

El resumen tiene dos vistas, y un switch "Día | Daily a daily" arriba pasa de una a la otra (la página recuerda la última que elegiste):

- **Día**: lo que hiciste en un día calendario, de 00:00 a 23:59.
- **Daily a daily**: todo lo que hiciste desde la daily anterior hasta esta (por ejemplo, del viernes a las 11:00 al lunes a las 11:00), que es justo lo que no contaste todavía. Tiene su propio texto para la daily y una franja de la línea de tiempo por cada día con trabajo. Las flechas ‹ › pasan de una daily a la otra.

Una tercera tab, **Semana** (`#/semana/<lunes>`), junta la semana de lunes a domingo: tiempo por día, por repo, qué salió, temas de la semana, PRs y lo que se movió en Monday. Un segundo agente corre los viernes a las 18:00 (hora de Argentina), arma lo que falte de la semana con el texto por reglas (sin Claude), guarda la foto de Monday de esa semana y abre la página en "Semana". Cada corrida cae en "Semana" una sola vez: si recargás la página o la abrís desde `Daily.app`, vuelve a tu vista de siempre. No avanza el estado: la próxima corrida de la daily rehace esos días con Claude.

Nada de lo tuyo vive en el repo: config, datos, página generada y logs quedan en `~/.daily/`, y el token de Monday en el Llavero (en Linux y WSL, en `~/.daily/monday-token`).

## Requisitos

- macOS (usa launchd y el Llavero), o Linux o WSL con systemd.
- [Bun](https://bun.sh) 1.3 o más nuevo. Si además tenés Node en el PATH, que sea 20.19, 22.12 o más nuevo: lo usa Vite para construir la página.
- [GitHub CLI](https://cli.github.com) con sesión iniciada: `gh auth login`.
- [Claude Code](https://claude.com/claude-code) con sesión iniciada en la terminal (`claude`).
- Un token personal de la API de Monday (en Monday: avatar → Developers → My access tokens).

## Instalación

1. Guardá el token de Monday. En macOS va en el Llavero. El comando te lo pide sin mostrarlo y no lo deja en el historial:

   ```sh
   printf "Token de Monday: "; stty -echo; IFS= read -r t; stty echo; echo
   printf "add-generic-password -U -s daily-monday -a %s -w %s\n" "$USER" "$t" | security -i; unset t
   ```

   No uses `security add-generic-password … -w` con el prompt interactivo: corta lo que pegás a 128 caracteres y los tokens de Monday son más largos.

   En Linux y WSL va en un archivo que solo podés leer vos:

   ```sh
   mkdir -p ~/.daily
   printf "Token de Monday: "; stty -echo; IFS= read -r t; stty echo; echo
   (umask 077; printf "%s\n" "$t" > ~/.daily/monday-token); unset t
   ```

2. Copiá la configuración de ejemplo y completala:

   ```sh
   mkdir -p ~/.daily
   cp config.example.json ~/.daily/config.json
   ```

   | Campo | Qué va |
   | --- | --- |
   | `workOwners` | Las organizaciones de GitHub que cuentan como trabajo. Las sesiones en otros repos se ocultan por defecto. |
   | `workLabel` | Cómo se llama tu trabajo en la página ("Solo Mi empresa", por ejemplo). |
   | `monday.boards[].id` | El número que aparece en la URL del tablero: `https://<cuenta>.monday.com/boards/<id>`. |
   | `monday.boards[].groupTitle` | El grupo del tablero que se lee, tal como se ve (por ejemplo "Sprint actual"). |
   | `monday.boards[].statusColumnId` | El ID de la columna de estado. |
   | `monday.boards[].assigneeColumnId` | El ID de la columna que dice a quién está asignado el item. Si es una columna de personas, se buscan los items donde estás vos. |
   | `monday.boards[].assigneeLabel` | Opcional. Si la asignación está en una columna de estado o de texto (por ejemplo una columna "Dev" con nombres), la etiqueta que te corresponde. |
   | `monday.inProgressLabel` | El estado que significa "lo estoy haciendo"; esos items salen en "Hoy". |
   | `schedule` | Opcional. La hora de tu daily por día, de `lun` a `vie`, en formato `HH:MM` (hora de Argentina); `null` si ese día no hay daily. Sin este campo, de lunes a viernes a las 11:00. Si lo cambiás a mano, corré `bun run install-agent` para reprogramar el agente (o usá `bun run daily schedule`, que lo hace solo). |
   | `weekClose` | Opcional. La hora del cierre del viernes, en formato `"HH:MM"` (hora de Argentina), o `null` para no tener agente de la semana. Sin este campo, `"18:00"`. Después de cambiarlo, corré `bun run install-agent`. |
   | `slack.channels` | Opcional. Los canales de Slack (sin `#`, aunque lo escribas se saca) que se leen además de tus DMs, menciones e hilos. Sin `slack`, no se lee Slack y no aparece la tab Pendientes. Si el valor es inválido, la corrida falla con `config.json: falta o es inválido "slack.channels"`. |
   | `duet.folderId` | Opcional. La carpeta de tu Google Drive por la que la app y Claude Duet se pasan datos (ver "Integración con Claude Duet"). Sin este campo, o con `null`, no se usa Duet. Después de cambiarlo, corré `bun run install-agent`. |

   Para ver los IDs de las columnas, en el tablero abrí el menú de la columna → Settings → "Customize column"; el ID aparece al pie. También podés usar el [API playground](https://monday.com/developers/v2/try-it-yourself) con `query { boards(ids: <id>) { columns { id title type } } }`.

3. Instalá las dependencias y el agente:

   ```sh
   bun install
   bun run install-agent
   ```

   `install-agent` guarda en la config las rutas absolutas de `bun`, `gh`, `git` y `claude`, construye la página y registra los agentes `com.sebastianopderbeck.daily` y `com.sebastianopderbeck.daily-semana` (este último solo si `weekClose` no es `null`). El primero corre 5 minutos antes de cada daily (con el horario por defecto, de lunes a viernes a las 10:55). Si la Mac estaba dormida, corre al despertarse; si eso pasa más de una hora después de la daily, genera los datos pero no abre el navegador.

   En Linux y WSL los agentes son timers de usuario de systemd, en `~/.config/systemd/user`, y corren a la hora de Argentina aunque el sistema esté en otra zona. Si a esa hora la máquina o WSL estaban apagados, corren al prenderlos, con la misma regla de la hora de gracia. En WSL la página se abre en el navegador de Windows.

   En macOS también deja un `Daily.app` en el Escritorio que abre la página tal como quedó la última vez, sin generar nada. Si todavía no hay página, te avisa.

## Cambiar el horario de la daily

Si tu daily es a otra hora, o algún día no tenés:

```sh
bun run daily schedule lun=09:30 vie=no   # el lunes a las 9:30 y el viernes sin daily; el resto queda igual
bun run daily schedule                    # muestra el horario actual
```

El comando guarda el horario en `~/.daily/config.json`, reprograma el agente y actualiza la página. Los días van de `lun` a `vie`; `no` quiere decir que ese día no hay daily.

También lo podés armar desde la página: la card "Horario de la daily", al pie del resumen, te deja elegir la hora de cada día y te da el comando listo para copiar y pegar en la terminal.

## Pendientes de Slack

Una tab **Pendientes** (`#/pendientes/<día>`) junta los pedidos que te hicieron en Slack y todavía no resolviste. Es opcional: aparece solo si ponés `slack` en la config:

```json
"slack": { "channels": ["soporte"] }
```

Antes, conectá Slack en claude.ai → Configuración → Conectores. Si el conector no está autorizado, la tab muestra un aviso que apunta ahí, y cualquier falla de Slack nunca impide que la página se abra.

- **Qué lee**: tus DMs, las menciones, los hilos donde participás y los canales de `slack.channels`. La corrida de la daily lo lee en paralelo al empezar, con `claude -p` y el conector de Slack, solo con herramientas de lectura (las de escritura están prohibidas; no se envía ni cambia nada en Slack) y con un tope de 3 minutos. Después un segundo `claude -p`, sin herramientas, cruza los pedidos con tus sesiones de Claude, tus commits y PRs y tus items de Monday.
- **Cuándo está resuelto**: cuando hay un PR mergeado vinculado al pedido, o cuando lo marcás con "Ya está". "No va" lo descarta. Los cruces dudosos van a "Para confirmar". Tus respuestas viven en el localStorage del navegador (`daily:pendientes:respuestas`), así que no se sincronizan entre navegadores.
- **Dónde queda**: el texto de Slack se guarda en `~/.daily/data/pendientes.json` y se muestra en la página. Los pedidos resueltos quedan 7 días; los que no se resolvieron salen a los 30.
- **Qué no lee**: `semana` y `--day` nunca leen Slack; publican lo que ya está guardado.
- **Costo**: del orden de USD 1 o 2 por corrida de la daily.

## Integración con Claude Duet

Si usás Claude Duet para que te arme el texto de la daily, la app y Duet se pueden repartir el trabajo. Es opcional: aparece solo si ponés `duet` en la config.

- **De la app a Duet**: 30 minutos antes de cada daily, y 30 antes del cierre del viernes, un agente publica un resumen de tus sesiones de Claude Code: tiempo por tema y por repo, con los PRs de cada tema. Duet no puede ver tus sesiones, así que ese dato solo sale de acá.
- **De Duet a la app**: la corrida de la daily busca el texto que Duet ya escribió. Si está y es de la última hora, usa ese texto en "Daily a daily" y los pedidos de Slack que leyó Duet, y se ahorra esas dos llamadas a `claude -p`. El texto de "Día" lo sigue escribiendo la app.
- **Si algo falla** (Drive no autorizado, sin archivo, archivo vacío, texto viejo o con otro formato), la corrida sigue como siempre y la página se abre igual. El motivo queda en `~/.daily/logs/daily.log`.

Los datos pasan por archivos de texto en una carpeta de tu Google Drive, que la app lee y escribe con `claude -p` y el conector de Drive de claude.ai: no hace falta otro token ni otro servicio. El conector no puede reescribir un archivo, así que queda uno nuevo por día; los viejos los podés borrar cuando quieras.

- **Qué sale de tu máquina**: título, repo, rama y tiempo de cada tema de trabajo, sus PRs, los títulos de sus últimos commits y, en la semana, el resumen de cada tema. Si leés Slack, también los nombres de tus canales y desde cuándo falta leer. Nunca tus prompts, el contenido de las sesiones, el texto de Slack ni tus otros proyectos.
- **Permisos**: para publicar, `claude` solo puede crear archivos; para leer, solo buscar y leer. No puede compartir, mover ni borrar nada.

Para prenderla:

1. En claude.ai → Configuración → Conectores, conectá Google Drive.
2. Creá una carpeta en tu Drive, sin compartirla, y copiá su ID: es lo que va después de `folders/` en la URL.
3. Agregala a `~/.daily/config.json` y reinstalá los agentes:

   ```json
   "duet": { "folderId": "1AbCdEf" }
   ```

   ```sh
   bun run install-agent
   bun run daily duet   # publica ahora, para probar
   ```

4. Pedile a Duet que lea y escriba esos archivos. El formato y los horarios están en [docs/duet.md](docs/duet.md).

El `schedule` de la app tiene que tener la hora real de tu daily, porque de ahí salen los horarios de los dos lados.

## Uso a mano

```sh
bun run daily                    # genera los días que falten hasta ayer y abre la página
bun run daily --no-open          # igual, sin abrir el navegador
bun run daily --day 2026-12-10   # regenera un día puntual y la ventana de la daily de ese día
bun run daily semana             # arma lo que va de la semana hasta ahora y la abre en "Semana"
bun run daily semana --no-open   # igual, sin abrir el navegador
bun run daily duet               # publica el resumen para Duet (la semana, si ya es la hora del cierre del viernes)
```

`semana` no avanza el estado: la próxima corrida de la daily rehace con Claude los días que armó. Como la del viernes, cae en "Semana" una sola vez por corrida. Las corridas toman un lock (`~/.daily/run.lock`) para no pisarse entre sí; el de una corrida que quedó cortada (por ejemplo, al apagar la Mac) se descarta solo.

Cada corrida también arma la ventana "daily a daily" de la próxima daily y rehace hasta 4 ventanas anteriores que hayan quedado incompletas (por ejemplo, si la Mac estuvo apagada o GitHub no respondió).

Los logs de los agentes quedan en `~/.daily/logs/daily.log`. Para correrlo ya mismo con launchd:

```sh
launchctl kickstart gui/$(id -u)/com.sebastianopderbeck.daily
```

Y con systemd:

```sh
systemctl --user start com.sebastianopderbeck.daily.service
```

En la página, "Editar" te deja corregir el texto antes de la daily (se guarda en el navegador, por día y por ventana) y "Copiar" lo deja listo para pegar en Slack.

## Actualizar

```sh
git pull
bun install
bun run install-agent
```

`install-agent` vuelve a construir la página, reprograma los agentes con tus horarios y, en macOS, rehace el `Daily.app`.

## Desinstalar

```sh
bun run uninstall-agent   # saca los agentes
rm -rf ~/.daily
security delete-generic-password -s daily-monday   # solo en macOS
```

`uninstall-agent` también borra el `Daily.app` del Escritorio.

## Desarrollo

```sh
bun run test        # tests (Vitest)
bun run typecheck   # tipos de los CSS Modules + tsc
bun run build       # página en dist/
bun run format      # Prettier
```

La lógica pura (días, sesiones, temas, cruces, texto por reglas, todo lo que la página muestra derivado de los datos) está en `src/domain/`, con un spec al lado de cada módulo. Los colectores con efectos (archivos, git, gh, Monday, `claude -p`) están en `src/collectors/`, la corrida en `src/job/` y la página (React + Vite) en `src/web/`.

## Licencia

MIT
