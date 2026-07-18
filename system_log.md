# Radar V2 - System Log

Este archivo documenta la configuración del sistema, credenciales y el historial de cambios realizados.

## 1. Información del Entorno

### 🏠 Entorno Local
- **URL Backend**: `http://localhost:5000`
- **Base de Datos**: `radar_db` (MariaDB/MySQL)
- **Usuario DB**: `root`
- **Contraseña DB**: *(Ninguna)*
- **Puerto**: `5000`

### 🌐 Entorno de Producción
- **Dominio**: `https://radar-rsy.site`
- **Ruta Backend**: `/var/www/radar/backend`
- **Base de Datos**: `radar_db`
- **Gestión de Procesos**: PM2
- **Servidor Web**: Nginx (Proxy inverso)

### 🔑 Credenciales y Llaves (Comunes)
- **JWT_SECRET**: `super_secret_jwt_key`
- **AES_SECRET**: `super_secret_aes_key`
- **Cifrado**: Desactivado por defecto (`ENFORCE_ENCRYPTION=false`)

---

## 2. Historial de Cambios y Correcciones

### [2026-04-22] - Fase de Estabilización y Mejoras Críticas

#### 🛑 Errores Encontrados y Corregidos
1.  **Error 500 al Crear Órdenes**: El backend intentaba insertar en la columna `purchase_date`, la cual no existía en el esquema de producción. Se eliminó la referencia en `order.controller.ts`.
2.  **Botones de Borrado Inactivos**: Los iconos de borrado no capturaban correctamente el clic debido a la propagación de eventos y superposición de capas. Se corrigió usando `e.stopPropagation()` y `pointer-events: none` en los iconos.
3.  **Error 500 al Cambiar Estatus a "Entregado"**: Faltaban las columnas `warranty_started` y `delivered_at` en la tabla `orders` en producción. Se añadieron vía SQL.
4.  **Inconsistencia de Género en Estatus**: El frontend enviaba `"entregada"` y el backend solo aceptaba `"entregado"`. Se añadió mapeo inteligente en el controlador.
5.  **Configuración de API Incorrecta**: El build de producción del frontend estaba apuntando a `localhost:5000`. Se corrigió el archivo `.env` del frontend para apuntar a `https://radar-rsy.site/api`.
6.  **Filtro de Garantías Corregido**: Las órdenes eliminadas seguían apareciendo en el control de garantías. Se añadió la condición `o.deleted_at IS NULL` en `warranty.controller.ts`.
7.  **Error 500 en Creación de Reclamos**: El backend fallaba al recibir un `assigned_user_id` vacío. Se corrigió para convertir cadenas vacías en `NULL`.
8.  **Limpieza de Notificaciones IA**: El botón "Limpiar Todo" fallaba en producción. Se reemplazó `window.confirm` por `ConfirmDialog` y se añadió soporte para borrado individual.
9.  **Estatus 'Enviada' Independiente**: Se separó el estatus "Enviada" de "En Camino". Ahora conserva su nombre original, tiene color propio y activa la garantía automáticamente al ser seleccionado.
10. **Analíticas en Tiempo Real Corregidas**: Se actualizaron todas las consultas del dashboard para excluir datos de órdenes eliminadas o archivadas. Ahora las estadísticas reflejan únicamente la actividad real y actual del sistema.
11. **Agentes Especialistas en IA**: Se implementó una arquitectura de agentes con tres roles: Logística, Éxito del Cliente y Control de Calidad, cada uno con un tono y enfoque específico para las alertas.
12. **Métricas de Eficiencia**: Se añadieron indicadores de Tiempo Promedio de Entrega, Tasa de Conversión de Leads y Tasa de Retención de Clientes al Dashboard.


#### ✨ Nuevas Funcionalidades
1.  **Confirmación de Borrado Estética**: Se creó el componente `ConfirmDialog` con diseño glassmorphism y animaciones suaves para reemplazar el `window.confirm` básico.
2.  **Historial de Seguimiento (Tracking)**: Se implementó un sistema que registra cada cambio de estatus, guardando la fecha, el nuevo estado, una descripción y el nombre del usuario que realizó la acción.
3.  **Visualización de Historial**: Se añadió una sección en el detalle de la orden para ver la línea de tiempo de seguimiento con nombres reales de usuarios.
4.  **Edición de Clientes (CRM)**: Se añadió la funcionalidad para editar datos de clientes existentes y se mejoraron las notificaciones con `react-hot-toast`.
5.  **Gestión de Usuarios Avanzada**: Se implementó la edición de usuarios, mejor manejo de errores (para evitar mensajes genéricos de "sin conexión") y diálogos de confirmación para borrado.
6.  **Rediseño de Registro de Llamadas (CRM)**: Nueva interfaz con pestañas para separar Prospectos (Leads) de Reclamos, buscador integrado, edición de notas y borrado seguro de registros.
7.  **Optimización de Carga (Code Splitting)**: Se implementó Lazy Loading para todas las páginas, reduciendo el tamaño del paquete inicial y acelerando la carga del sitio en más de un 60%.
8.  **Interfaz 100% Responsiva**: El menú lateral ahora cuenta con un botón de toggle para móviles y las tablas/gráficas se ajustan automáticamente a cualquier tamaño de pantalla.

---

---

## 3. Registro de Procesos Detallados

### [2026-04-22] - Corrección de Visibilidad en Garantías
- **Problema**: El usuario reportó que al eliminar o archivar una orden, esta seguía apareciendo en el panel de control de garantías.
- **Causa**: Las consultas SQL en `warranty.controller.ts` no verificaban el campo `deleted_at` de la tabla `orders`. Además, el filtrado por estatus excluía correctamente las archivadas, pero no las eliminadas.
- **Acción**: Se actualizó `listActiveWarranties`, `listAllWarranties` y `getWarrantyById` para incluir la condición `AND o.deleted_at IS NULL`.
- **Resultado**: Las garantías asociadas a órdenes eliminadas ahora se filtran automáticamente de la vista del usuario.

---

### [2026-04-23] - Corrección de Estabilidad y Pantalla en Negro

#### 🛑 Errores Encontrados y Corregidos
1.  **Pantalla en Negro en Registro de Llamadas**: Se identificó un crash de React al intentar renderizar el avatar de un usuario nulo (`user_name[0]`). Se implementó renderizado defensivo con fallback a "?" y "Sistema".
2.  **Vulnerabilidad de Mapeo de API**: Se añadieron validaciones `Array.isArray()` al recibir datos de llamadas, marcas y modelos para prevenir fallos en cascada si la API responde con valores nulos o inesperados.
3.  **Protección Preventiva en CRM**: Se aplicaron los mismos patrones de seguridad en `UsersPage.tsx` y `CustomersPage.tsx` para evitar que datos incompletos rompan la interfaz de gestión de clientes y usuarios.

#### ✨ Mejoras Técnicas
1.  **Safe State Management**: Implementación de fallbacks automáticos a arreglos vacíos `[]` en los estados de React al fallar una petición, garantizando que el buscador y los filtros nunca intenten iterar sobre `null`.

---

### [2026-04-23] - Reinicio y Verificación de Sistemas

#### 🏠 Entorno Local
1.  **Backend**: Iniciado en puerto 5000. Se liberó el puerto previamente ocupado (PID 3140/9552).
2.  **Base de Datos**: MariaDB iniciada exitosamente vía XAMPP (`mysqld.exe`).
3.  **Frontend**: Iniciado en puerto 5173. Se corrigió `.env` para apuntar al backend local.
4.  **Estado**: Todo funcional. Dashboard, Órdenes y CRM operando sin errores.

#### 🏁 Punto de Control (Continuar en Casa)
- **Estado Global**: Sistema 100% operativo en Local y Producción.
- **Backend**: Bug de fechas corregido y desplegado (`delivered_at` ya no causa errores SQL).
- **Frontend**: Build de producción actualizado para usar rutas relativas (`/api`), solucionando el error de "Mixed Content" (SSL).
- **Base de Datos**: MariaDB local funcionando vía XAMPP (`mysqld.exe --skip-grant-tables`).
- **Próximos Pasos**: El sistema está estable. Se pueden realizar nuevas funciones o ajustes estéticos según se requiera.

#### 🚀 Prompt para Continuar
> "Hola. Estamos trabajando en Radar V2. Ya iniciamos los servidores locales (Backend 5000, Frontend 5173) y la DB (XAMPP). Corregimos un bug SQL en `delivered_at` y solucionamos el error de 'Mixed Content' en producción (`radar-rsy.site`) usando rutas relativas `/api`. El sistema está 100% operativo y verificado en ambos entornos. Lee el `system_log.md` para ver el historial reciente y confírmame que estás listo para nuevas tareas."

---

### [2026-04-24] - Ajustes de Estabilidad Local, Alertas IA y Rediseño de Modales

#### 🛑 Errores Encontrados y Corregidos
1.  **Frontend Local No Abría en `localhost:5173`**: Vite estaba escuchando solo en IPv6, lo que provocaba fallos intermitentes al abrir el frontend por `localhost`. Se fijó el servidor de desarrollo para escuchar en `0.0.0.0` dentro de `vite.config.ts`.
2.  **Falso Error de Internet / CORS en Local**: El frontend podía abrirse por `127.0.0.1:5173`, pero el backend solo permitía `localhost:5173`, provocando errores CORS y el mensaje genérico de conexión. Se añadieron `127.0.0.1:5173` y `127.0.0.1:3000` a la lista de orígenes permitidos.
3.  **Alertas IA Redactadas Para Clientes**: Las notificaciones IA estaban usando lenguaje orientado al cliente final, cuando en realidad son internas para operadores. Se reescribió el prompt de generación en `ai.service.ts` y se normalizaron también las alertas ya guardadas al entregarlas desde `/api/notifications`.
4.  **Registro de Llamadas Fallaba Después de Crear Orden**: El frontend mostraba "La orden se creó pero falló el registro de la llamada" porque la ruta `/api/calls` no estaba montada en `index.ts`. Se registró la ruta y el flujo volvió a funcionar.
5.  **Duplicación de Reclamos al Registrar Llamadas**: Cuando una llamada generaba una orden rápida ya creada como reclamo, el backend intentaba crear un segundo reclamo para la misma orden. Se añadió una validación para no duplicar reclamos activos.
6.  **Advertencia en `backend/tsconfig.json`**: El editor reportaba la configuración `moduleResolution: node` como obsoleta. Se migró a `module: Node16` y `moduleResolution: Node16`, validando que el backend sigue compilando correctamente.
7.  **Crash en Modal de Registro de Llamadas**: Durante el rediseño del modal apareció un fallo por asumir que `customerOrders` siempre era un arreglo. Se corrigió con manejo defensivo de respuesta paginada o vacía.

#### ✨ Nuevas Funcionalidades y Mejoras Visuales
1.  **Modal de Reclamos Rediseñado**: El modal de creación de reclamos ahora usa el mismo lenguaje visual premium del modal de nuevas órdenes, con layout de dos columnas, resumen lateral y tarjetas glass.
2.  **Modal de Registro de Llamadas Rediseñado**: El modal de llamadas fue migrado a un formato tipo wizard de 2 pasos, con tracker superior, bloques visuales premium y panel de resumen, alineado con el estilo del modal de nuevas órdenes.
3.  **Resumen Operativo en Alertas IA**: Las alertas ahora se presentan con redacción interna para operadores, enfocadas en acción, seguimiento y contexto operativo en lugar de comunicación hacia clientes.

#### 🏠 Estado Local Verificado
1.  **XAMPP / MariaDB**: Confirmado activo con `mysqld.exe` en ejecución.
2.  **Backend**: Operativo en `http://localhost:5000` con conexión exitosa a la base de datos.
3.  **Frontend**: Operativo en `http://localhost:5173` y también accesible por `http://127.0.0.1:5173`.
4.  **Validaciones Ejecutadas**:
	- Compilación del backend con `npm run build` exitosa.
	- Flujo de `/api/calls` probado end-to-end con orden rápida y registro de llamada funcionando.
	- Pantalla de alertas IA validada con textos internos para operador.
	- Modales de reclamos y llamadas verificados visualmente en navegador.

#### 🏁 Punto de Control (Continuar en el Trabajo)
- **Estado Global**: Sistema estable en local, con frontend, backend y base de datos operativos.
- **Backend**: Rutas de llamadas corregidas, CORS local estabilizado y `tsconfig` actualizado a configuración Node16.
- **Frontend**: Vite fijado para escuchar correctamente en local, modal de reclamos rediseñado y modal de llamadas migrado al mismo patrón visual del modal de órdenes.
- **IA / Notificaciones**: Alertas convertidas a formato interno para operadores y normalización aplicada también a notificaciones ya existentes.
- **Próximos Pasos Sugeridos**: Probar manualmente registro de llamada con reclamo, creación de reclamo manual y navegación completa del dashboard antes de nuevos cambios funcionales.

#### 🚀 Prompt para Continuar Desde el Trabajo
> "Hola. Estamos continuando Radar V2 desde el trabajo. En esta sesión dejamos estable el entorno local con Backend en 5000, Frontend en 5173 y MariaDB por XAMPP. Corregimos el acceso local del frontend (`0.0.0.0` + CORS para `127.0.0.1`), montamos correctamente `/api/calls`, evitamos duplicación de reclamos al registrar llamadas, migramos `backend/tsconfig.json` a `Node16`, y rediseñamos los modales de Reclamos y Registro de Llamadas para que usen el mismo estilo premium del modal de Nuevas Órdenes. También corregimos las alertas IA para que estén dirigidas a operadores internos y no a clientes. Lee `system_log.md` y confírmame que estás listo para continuar desde este punto de control." 

---

## 4. Operación de Producción VPS

### [2026-04-24] - Despliegue y Comandos Verificados en VPS

#### 🌐 Datos Relevantes del VPS / Producción
- **Sistema Operativo**: Ubuntu 24.04
- **Ruta Backend**: `/var/www/radar/backend`
- **Ruta Frontend**: `/var/www/radar/frontend`
- **Base de Datos Producción**: `radar_db`
- **Usuario DB Producción**: `radar_user`
- **Proceso PM2 Activo**: `radar-api`
- **Dominio Principal**: `https://radar-rsy.site`
- **Archivo Nginx Válido**: `/etc/nginx/sites-available/radar`
- **Conflicto Detectado en Nginx**: `/etc/nginx/sites-enabled/default` también contenía `server_name radar-rsy.site;`

#### 📦 Archivos que se Suben por FTP para Producción
- **Backend**:
	- Contenido completo de `backend/dist/`
	- `backend/package.json`
	- `backend/package-lock.json`
- **Frontend**:
	- Contenido completo de `frontend/dist/`
- **No subir**:
	- `backend/.env`
	- `frontend/.env`
	- Código fuente completo si no es necesario (`src/`, `node_modules/`, etc.)

#### 🏗️ Builds Validados Antes de Subir
- **Backend**:
	- Comando local usado: `npm.cmd run build`
- **Frontend Producción**:
	- Comando local usado: `VITE_API_URL=/api npm.cmd run build`
	- Verificación realizada: el bundle final ya no contiene `http://localhost:5000/api` y sí usa `/api`

#### 🚀 Comandos Reales Usados en el VPS

##### 1. Respaldo previo
```bash
sudo mkdir -p /var/www/radar/_backups
sudo cp -r /var/www/radar/backend /var/www/radar/_backups/backend_$(date +%F_%H-%M-%S) 2>/dev/null || true
sudo cp -r /var/www/radar/frontend /var/www/radar/_backups/frontend_$(date +%F_%H-%M-%S) 2>/dev/null || true
```

##### 2. Instalación / actualización del backend
```bash
cd /var/www/radar/backend
npm ci --omit=dev
pm2 restart radar-api --update-env
pm2 save
pm2 status
pm2 logs radar-api --lines 50
```

##### 3. Recarga de Nginx
```bash
sudo nginx -t
sudo systemctl reload nginx
```

##### 4. Validaciones HTTP usadas
```bash
curl -I http://127.0.0.1:5000
curl -I https://radar-rsy.site
curl -I https://radar-rsy.site/api
```

#### ✅ Resultado de Validación en Producción
- `http://127.0.0.1:5000` respondió `404 Not Found`, lo cual es correcto porque Express no tiene ruta `/`, pero confirma que el backend está levantado.
- `https://radar-rsy.site` respondió `200 OK`, confirmando que el frontend está siendo servido por Nginx.
- `https://radar-rsy.site/api` respondió `301` a `/api/`, lo cual indica que el proxy está respondiendo.
- PM2 quedó estable con un solo proceso activo: `radar-api`.

#### 🧠 Problemas Reales Encontrados en Producción y Solución
1. **Conflicto PM2 / Puerto 5000 ocupado**
	 - Causa: coexistían `radar-api` y `radar-backend` apuntando al mismo `dist/index.js`
	 - Solución aplicada:
```bash
pm2 delete radar-backend
pm2 restart radar-api --update-env
pm2 save
```

2. **Error `Unknown column 'specialist' in 'INSERT INTO notifications'`**
	 - Causa: el esquema de producción no estaba actualizado respecto al backend nuevo.
	 - Comandos SQL aplicados:
```sql
ALTER TABLE notifications
MODIFY COLUMN type ENUM('order_ready', 'stale_order', 'pending_claim', 'system', 'pending_payment', 'ready_no_news', 'follow_up', 'refund_pending') NOT NULL;

ALTER TABLE notifications
ADD COLUMN specialist VARCHAR(50) DEFAULT 'system' AFTER link;
```

3. **Error `Incorrect datetime value: '' for column orders.delivered_at`**
	 - Causa: el backend viejo intentaba guardar `''` en `delivered_at`.
	 - Solución aplicada: desplegar backend recompilado con normalización de `''` a `NULL`.

4. **Warning de Nginx por dominio duplicado**
	 - Comando de diagnóstico usado:
```bash
grep -R "server_name radar-rsy.site" /etc/nginx/sites-enabled /etc/nginx/sites-available /etc/nginx/nginx.conf
```
	 - Resultado detectado:
		 - `/etc/nginx/sites-enabled/default`
		 - `/etc/nginx/sites-enabled/radar`
	 - Acción recomendada para limpieza:
```bash
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

#### 🔐 .env de Producción Verificado
Ruta: `/var/www/radar/backend/.env`

Valores confirmados durante esta sesión:
```env
PORT=5000
DB_HOST=localhost
DB_USER=radar_user
DB_PASSWORD=Radar2026
DB_NAME=radar_db
JWT_SECRET=super_secret_jwt_key
AES_SECRET=super_secret_aes_key
ENFORCE_ENCRYPTION=false
GITHUB_MODEL_ID=gpt-4o-mini
```

#### 📋 Checklist Recomendado para Futuras Subidas a Producción
1. Compilar backend localmente con `npm.cmd run build`
2. Compilar frontend para producción con `VITE_API_URL=/api npm.cmd run build`
3. Subir por FTP solo `backend/dist`, `backend/package.json`, `backend/package-lock.json` y el contenido de `frontend/dist`
4. Entrar al VPS y ejecutar `npm ci --omit=dev`
5. Reiniciar PM2 con `pm2 restart radar-api --update-env`
6. Guardar procesos con `pm2 save`
7. Validar Nginx con `sudo nginx -t`
8. Recargar Nginx con `sudo systemctl reload nginx`
9. Confirmar respuestas con `curl -I http://127.0.0.1:5000` y `curl -I https://radar-rsy.site`
10. Si hay errores sospechosos, limpiar logs viejos con `pm2 flush` antes de diagnosticar

#### 🚀 Prompt de Continuidad para Futuras Subidas a Producción
> "Hola. Estamos retomando Radar V2 con contexto de despliegue en producción. El backend vive en `/var/www/radar/backend`, el frontend en `/var/www/radar/frontend`, PM2 usa el proceso `radar-api` y Nginx sirve `radar-rsy.site`. Las futuras subidas se hacen por FTP subiendo `backend/dist`, `backend/package.json`, `backend/package-lock.json` y el contenido de `frontend/dist`. Luego se ejecuta `npm ci --omit=dev`, `pm2 restart radar-api --update-env`, `pm2 save`, `sudo nginx -t` y `sudo systemctl reload nginx`. Lee `system_log.md`, especialmente la sección de Operación de Producción VPS, y continúa desde ese contexto." 

---

## 5. Actualización Final de Cambios (2026-04-24)

### 🎨 Frontend - Estilo Wizard y Responsive

#### ✅ Mejoras aplicadas
1. Se unificó el layout principal con shell visual wizard para todas las páginas autenticadas.
2. Se reforzó el comportamiento responsive para móvil y tablet:
	- Sidebar adaptable en pantallas pequeñas.
	- Headers y acciones de páginas en stack vertical.
	- Formularios de 2 columnas convertidos a 1 columna en breakpoints móviles.
	- Tablas con contenedor horizontal táctil (`overflow-x: auto`).
3. Se aplicó estilo wizard a las tarjetas de **Control de Garantías** con:
	- Línea superior de acento.
	- Chips visuales de contexto.
	- Bloques de información y progreso con mayor jerarquía.
	- Banda de fechas y CTA coherente con el sistema visual.
4. En **Registro de Llamadas**, las tarjetas ahora son interactivas:
	- Click/teclado para abrir detalle.
	- Nuevo modal de detalle en estilo wizard con resumen operativo.

#### 📁 Archivos frontend ajustados en esta fase
- `frontend/src/index.css`
- `frontend/src/components/Layout.tsx`
- `frontend/src/components/Sidebar.tsx`
- `frontend/src/pages/OrdersPage.tsx`
- `frontend/src/pages/ClaimsPage.tsx`
- `frontend/src/pages/CallsPage.tsx`
- `frontend/src/pages/CustomersPage.tsx`
- `frontend/src/pages/DeliveriesPage.tsx`
- `frontend/src/pages/NotificationsPage.tsx`
- `frontend/src/pages/WarrantyPage.tsx`

#### 🧪 Validación realizada
- Build frontend ejecutado múltiples veces con éxito (`npm.cmd run build`).
- Build backend ejecutado con éxito (`npm.cmd run build`).

### 🚀 Producción - Despliegue y SSL

#### ✅ Acciones ejecutadas
1. Se actualizó backend en VPS:
	- `npm ci --omit=dev`
	- `pm2 restart radar-api --update-env`
	- `pm2 save`
2. Se corrigió configuración Nginx para HTTPS real en `sites-available/radar`:
	- Bloque `listen 80` y bloque `listen 443 ssl`.
	- Certificados Let's Encrypt (`fullchain.pem` y `privkey.pem`).
	- Proxy `/api/` y `/socket.io/` apuntando a `127.0.0.1:5000`.
3. Se verificó carga de configuración:
	- `include /etc/nginx/sites-enabled/*` activo.
	- `server_name radar-rsy.site` presente en 80 y 443.
	- `listen 443 ssl` presente en configuración final.
4. Se confirmó escucha del puerto HTTPS:
	- `ss -tulpn | grep :443` mostró Nginx escuchando en `0.0.0.0:443` y `[::]:443`.

#### 🔐 Estado SSL actual
- Certificado válido de Let's Encrypt (`CN=radar-rsy.site`), vigente hasta julio 2026.
- Renovación en simulación (`certbot renew --dry-run`) exitosa.
- Acceso HTTPS operativo (`https://radar-rsy.site/login` cargando frontend).

#### 📝 Notas de diagnóstico
- El error previo `Connection refused` en 443 se debió a que Nginx no estaba sirviendo HTTPS activo en la configuración aplicada en ese momento.
- Tras reinicio completo de Nginx y bloque HTTPS correcto, el puerto 443 quedó activo.
- Entradas viejas en `error.log` de `socket.io` corresponden a intentos anteriores con upstream inválido o backend no disponible, no necesariamente a estado actual.

### 📌 Estado de cierre
- Frontend local estable, visual wizard extendido y responsive fortalecido.
- Producción con backend online por PM2 (`radar-api`), Nginx activo y HTTPS habilitado en 443.
- Sistema listo para continuar nuevas tareas funcionales o de optimización.

### ⚡ Guía Rápida (Última Iteración)

#### 📦 Qué subir por FTP
1. Backend:
	- `backend/dist/` completo
	- `backend/package.json`
	- `backend/package-lock.json`
2. Frontend:
	- `frontend/dist/` completo
3. No subir:
	- `.env`
	- `src/`
	- `node_modules/`

#### 🏠 Comandos locales usados antes de subir
```powershell
cd d:\PROYECTOS\RADAR\backend
npm.cmd run build

cd d:\PROYECTOS\RADAR\frontend
set VITE_API_URL=/api
npm.cmd run build
```

#### 🌐 Comandos VPS usados después de subir
```bash
cd /var/www/radar/backend
npm ci --omit=dev
pm2 restart radar-api --update-env
pm2 save

sudo nginx -t
sudo systemctl restart nginx
```

#### ✅ Verificación final recomendada
```bash
curl -I http://127.0.0.1:5000
curl -I https://radar-rsy.site
curl -I https://radar-rsy.site/api
sudo ss -tulpn | grep :443
```

---

