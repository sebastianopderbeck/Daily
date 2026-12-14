# Daily

Una página que te dice qué hiciste ayer con Claude Code, para tener listo lo que vas a contar en la daily.

![Resumen del día de Daily con datos de ejemplo](docs/screenshot.png)

Todos los días hábiles a las 10:55 un agente de launchd:

1. lee tus sesiones de Claude Code del día anterior (`~/.claude/projects`, las de la CLI y las de la extensión del IDE);
2. las agrupa por repo y rama, cruza cada rama con su PR en GitHub y cada PR con su item en Monday (por el link `[Finishes #ID]` del PR);
3. le pide a `claude -p` un texto corto para la daily (Ayer, Hoy, Necesito) y, si falla, arma uno con reglas;
4. escribe los datos en `~/.daily/` y abre `~/.daily/site/index.html` en el navegador.

La página funciona sin servidor, desde `file://`. Tiene tres pantallas: el resumen del día, un modo daily para leer en la reunión (con cronómetro) y el detalle de cada tema.

Nada de lo tuyo vive en el repo: config, datos, página generada y logs quedan en `~/.daily/`, y el token de Monday en el Llavero.

## Requisitos

- macOS (usa launchd y el Llavero).
- [Bun](https://bun.sh) 1.3 o más nuevo.
- [GitHub CLI](https://cli.github.com) con sesión iniciada: `gh auth login`.
- [Claude Code](https://claude.com/claude-code) con sesión iniciada en la terminal (`claude`).
- Un token personal de la API de Monday (en Monday: avatar → Developers → My access tokens).

## Instalación

1. Guardá el token de Monday en el Llavero. El comando te lo pide sin mostrarlo y no lo deja en el historial:

   ```sh
   printf "Token de Monday: "; stty -echo; IFS= read -r t; stty echo; echo
   printf "add-generic-password -U -s daily-monday -a %s -w %s\n" "$USER" "$t" | security -i; unset t
   ```

   No uses `security add-generic-password … -w` con el prompt interactivo: corta lo que pegás a 128 caracteres y los tokens de Monday son más largos.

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

   Para ver los IDs de las columnas, en el tablero abrí el menú de la columna → Settings → "Customize column"; el ID aparece al pie. También podés usar el [API playground](https://monday.com/developers/v2/try-it-yourself) con `query { boards(ids: <id>) { columns { id title type } } }`.

3. Instalá las dependencias y el agente:

   ```sh
   bun install
   bun run install-agent
   ```

   `install-agent` guarda en la config las rutas absolutas de `bun`, `gh`, `git` y `claude`, construye la página y registra el agente `com.sebastianopderbeck.daily` para que corra de lunes a viernes a las 10:55. Si la Mac estaba dormida, corre al despertarse; si eso pasa después de las 12, genera los datos pero no abre el navegador.

## Uso a mano

```sh
bun run daily                    # genera los días que falten hasta ayer y abre la página
bun run daily --no-open          # igual, sin abrir el navegador
bun run daily --day 2026-12-10   # regenera un día puntual
```

Los logs del agente quedan en `~/.daily/logs/daily.log`. Para correrlo ya mismo con launchd:

```sh
launchctl kickstart gui/$(id -u)/com.sebastianopderbeck.daily
```

En la página, "Editar" te deja corregir el texto antes de la daily (se guarda en el navegador, por día) y "Copiar" lo deja listo para pegar en Slack.

## Desinstalar

```sh
bun run uninstall-agent
rm -rf ~/.daily
security delete-generic-password -s daily-monday
```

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
