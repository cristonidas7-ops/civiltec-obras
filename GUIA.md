# CIVILTEC · Control de obras — Guía paso a paso

## Qué hace la app

| Sección | Para qué sirve |
|---|---|
| 🏗️ **Obras** | Cargas la cotización (Excel o PDF) y la app crea la obra con sus capítulos, actividades y cantidades. |
| 📈 Avance | Cada día escribes cuánto se hizo en cada actividad (ej: 25 m²). La app suma los días y calcula el %. |
| 🗓️ Cronograma | Cada actividad tiene fecha de inicio y días de duración. La app compara lo programado contra lo real (**cumplimiento**). |
| 📷 Fotos | Fotos de antes, durante y después. La app las clasifica sola según el avance de la actividad. |
| 🧱 Materiales | Lo que llevaste a la obra y lo que sobró → la app calcula lo gastado. |
| 👷 Personal | Marcas qué trabajadores estuvieron en la obra cada día. |
| ✍️ Actas | Acta de entrega con cantidades, fotos de antes y después lado a lado, y firma tuya y del cliente con el dedo. Se imprime o se guarda en PDF. |
| 📊 Informe | Informe a gerencia: avance real contra programado, curva de avance, trabajadores, jornales, materiales y herramientas. |
| 🧰 **Herramientas** | Cuadros por obra. Mantienes pulsada una herramienta y la arrastras a la obra donde quedó. Cada una guarda su historial. |
| 👷 **Personal** | Perfil de cada trabajador y la semana completa (en qué obra estuvo cada día). |

---

## Parte 1 — Ponerla en internet (GitHub Pages)

Lo hago yo cuando me des el visto bueno: subo la app a tu cuenta de GitHub y queda en una dirección como
`https://cristonidas7-ops.github.io/civiltec-obras/`.

Lo único que haces tú después:
1. Entra a **github.com** → abre el repositorio **civiltec-obras**.
2. Arriba, clic en **Settings** (⚙️).
3. En el menú de la izquierda, clic en **Pages**.
4. En **Branch** escoge **main** y al lado **/ (root)** → **Save**.
5. Espera 1 o 2 minutos y abre la dirección. Ya funciona en modo **«solo este aparato»** (sin sincronizar).

> Los datos de tus obras **no** se suben a GitHub. Allá solo queda el programa. Los datos quedan en tu aparato (o en Firebase, Parte 2).

---

## Parte 2 — Sincronizar tablet, PC y celular (Firebase, gratis)

Firebase es el servicio de Google que guarda los datos y los pasa de un aparato a otro. Toma unos 15 minutos.

### Paso 1. Crear el proyecto
1. Entra a **console.firebase.google.com** con tu cuenta de Google.
2. Clic en **Crear un proyecto** (o «Agregar proyecto»).
3. Nombre: `civiltec-obras` → **Continuar**.
4. Cuando pregunte por **Google Analytics**, desactívalo → **Crear proyecto** → **Continuar**.

### Paso 2. Registrar la app web
1. En la página del proyecto, clic en el icono **`</>`** (Web).
2. Apodo: `obras` → **Registrar app** (NO marques «Firebase Hosting»).
3. Aparece un bloque que empieza con `const firebaseConfig = {`. **Cópialo completo y pégamelo en el chat.**
4. Clic en **Continuar a la consola**.

### Paso 3. Activar «Entrar con Google»
1. Menú izquierdo → **Compilación** → **Authentication** → **Comenzar**.
2. Escoge **Google** → activa el interruptor **Habilitar** → en «Correo de asistencia» escoge tu correo → **Guardar**.
3. Arriba, pestaña **Configuración** → **Dominios autorizados** → **Agregar dominio** → escribe `cristonidas7-ops.github.io` → **Agregar**.

### Paso 4. Crear la base de datos
1. Menú izquierdo → **Compilación** → **Firestore Database** → **Crear base de datos**.
2. Ubicación: **southamerica-east1 (São Paulo)** → **Siguiente**.
3. Escoge **Iniciar en modo de producción** → **Crear**.
4. Arriba, pestaña **Reglas**. Borra todo lo que hay.
5. Abre el archivo `reglas-firestore.txt` (está en la carpeta de la app), copia todo y pégalo.
6. Cambia `TU_CORREO@gmail.com` por **tu** correo (el tuyo es el del administrador).
7. Clic en **Publicar**.

### Paso 5. Yo conecto la app
Con el bloque `firebaseConfig` que me pegaste, lo pongo en `firebase-config.js` y vuelvo a subir la app.

### Paso 6. Entrar e instalar en la tablet
1. En la tablet, abre Chrome y entra a la dirección de la app.
2. Toca **Entrar con Google** y escoge tu cuenta.
3. Menú **⋮** de Chrome → **Agregar a la pantalla principal** (o «Instalar app»). Queda con el icono de CIVILTEC.
4. Repite en el PC y en el celular.

### Paso 7. Agregar a tus supervisores
1. Entra a **⚙️ Ajustes** → **Equipo**.
2. Escribe el Gmail de cada supervisor o residente → **Agregar**.
3. Ellos abren la dirección, tocan **Entrar con Google** y ya ven las obras.
   Solo tú (administrador) puedes agregar o quitar personas.

---

## Uso diario en la obra

1. Abre la obra → pestaña **📈 Avance**.
2. Al frente de cada actividad escribe lo que se hizo **hoy** (ej: `12.5`). Se guarda solo.
   - Si la actividad quedó lista, toca **✓ Terminé** y la app pone lo que faltaba.
   - Si es **global (gl)**, escribe `0.5` si se hizo la mitad.
   - Si se te olvidó un día, cambia la fecha arriba y escribe lo de ese día.
3. Pestaña **👷 Personal** → toca a cada trabajador que estuvo hoy.
4. Pestaña **📷 Fotos** → **Tomar foto** → escoge la actividad. La app la marca como antes, durante o después.
5. Si llevaste material → pestaña **🧱 Materiales** → **Llevé a la obra**.

**Sin señal en la obra:** la app guarda en la tablet y sube todo cuando vuelva el internet (arriba dice ⏳ «Guardado, subiendo…»).

## Entregar
Pestaña **✍️ Actas** → **Nueva acta** → revisa cantidades y fotos → **Crear acta** → firman los dos con el dedo → **Imprimir / PDF** → en «Destino» escoge **Guardar como PDF**.

## Informe a gerencia
Menú **📊 Informes** (todas las obras) o pestaña **📊 Informe** de una obra → escoge el período → **Imprimir / guardar PDF**.

---

## Datos técnicos (para mantenimiento)
- Archivos: `index.html`, `css/app.css`, `js/*.js`, `sw.js` (funciona sin internet), `manifest.json` (instalable).
- Datos en Firestore bajo `civiltec/datos/` (obras, avances, fotos, herramientas, trabajadores, asistencia, materiales, actas, config).
- Fotos comprimidas a 1400 px (~150–300 KB cada una). El plan gratis de Firebase aguanta ~1 GB (unas 4.000 fotos).
- Si cambian los archivos de la app, subir el número `CACHE` en `sw.js`.
- Prueba local: configuración «control-obras» en `.claude/launch.json` (puerto 8797).
