# Lab 09 — Integración, Pruebas y Despliegue del Proyecto Web

**Sistema Full Stack: Artesanías y Artes Manuales**

Frontend (HTML/CSS/JS) + API REST (Express/Node.js) + PostgreSQL.

---

## Estructura del proyecto

```
Lab09/
├── app.js                 # Servidor Express (punto de entrada)
├── db.js                  # Pool PostgreSQL (soporta DATABASE_URL)
├── package.json           # Scripts + engines para producción
├── .env.example           # Plantilla de variables de entorno
├── .gitignore             # .env y node_modules nunca se suben
├── schema.sql / sql/      # DDL + datos de muestra
├── controllers/           # auth, perfil, productos
├── middlewares/           # auth, roles, logger, errores
├── routes/
├── utils/
├── public/
│   ├── login.html         # Ventana 1: Login / Registro
│   ├── index.html         # Ventana 2: Catálogo de productos + gestión
│   ├── css/
│   └── js/
│       ├── auth.js        # Lógica de la página de login
│       └── catalogo.js    # Lógica del catálogo y CRUD
└── postman/               # (opcional) colección de pruebas de API
```

### Dos ventanas (páginas)

| Página              | URL              | Contenido                                      |
|---------------------|------------------|------------------------------------------------|
| Login / Registro    | `/login.html`    | Formularios de inicio de sesión y registro     |
| Catálogo productos  | `/` (index.html) | Grid de productos, filtros, gestión (artesano) |

---

## 1. Instalación local (VS Code)

```bash
cd Lab09
cp .env.example .env
# Edita .env y pon tu DB_PASSWORD real de PostgreSQL

npm install

# Crear base de datos (una sola vez)
psql -U postgres -c "CREATE DATABASE artesanias_db;"
psql -U postgres -d artesanias_db -f sql/schema.sql

npm start
```

Abre en el navegador:

- http://localhost:3000/login.html  → Login / Registro  
- http://localhost:3000/            → Catálogo de productos  

## Supabase API y publicación web

1. En el Dashboard de Supabase, ejecuta [supabase/setup.sql](supabase/setup.sql) en **SQL Editor**.
2. En `.env`, configura `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SECRET_KEY` desde **Project Settings > API Keys**.
3. Despliega la API:

```bash
npm install
npx supabase login
npm run deploy:supabase
```

La API se publica como Supabase Edge Function. Supabase Storage no sirve páginas HTML como una web, por eso
la interfaz se publica en Cloudflare Pages y consume la API de Supabase:

```bash
npm install
npx wrangler login
npm run deploy:cloudflare
```

La URL del sitio será `https://artesanias-lab09.pages.dev`. Solo la clave publicable se añade al frontend;
la clave secreta se mantiene como secreto de la Edge Function.

---

## 2. Plan de pruebas (flujo completo)

### Flujo funcional

1. **Registro** → Crear usuario como `cliente` y otro como `artesano`.
2. **Login** → Iniciar sesión con cada uno.
3. **Catálogo** → Ver productos de muestra (filtros por categoría).
4. **CRUD (artesano)** → Publicar, editar y eliminar una pieza propia.
5. **Logout** → Cerrar sesión y verificar que desaparecen los paneles de gestión.
6. **Casos límite**:
   - Email duplicado → 409
   - Campos vacíos / precio ≤ 0 → 400
   - Ruta protegida sin sesión → 401
   - Cliente intenta publicar → 403 (si se aplica roleMiddleware)

### Endpoints principales

| Método | Ruta                    | Auth | Descripción                |
|--------|-------------------------|------|----------------------------|
| POST   | /api/auth/register      | No   | Registrar usuario          |
| POST   | /api/auth/login         | No   | Iniciar sesión             |
| POST   | /api/auth/logout        | Sí   | Cerrar sesión              |
| GET    | /api/perfil             | Sí   | Datos del usuario actual   |
| GET    | /api/productos          | No   | Listar (filtro categoría)  |
| GET    | /api/productos/mios     | Sí   | Piezas del artesano        |
| POST   | /api/productos          | Sí*  | Crear producto             |
| PUT    | /api/productos/:id      | Sí*  | Actualizar                 |
| DELETE | /api/productos/:id      | Sí*  | Eliminar                   |

\* Requiere rol `artesano`.

Usa Postman o la pestaña Network del navegador para verificar códigos de estado y cuerpos JSON.

---

## 3. Preparación para producción (checklist)

1. **package.json**
   - `"start": "node app.js"`
   - `"engines": { "node": ">=18.0.0" }`

2. **Variables de entorno**
   - Nunca subir `.env` a GitHub (ya está en `.gitignore`).
   - En el panel del PaaS configurar:
     - `DATABASE_URL` (o las DB_*)
     - `SESSION_SECRET` (valor largo y aleatorio)
     - `NODE_ENV=production`
     - `PORT` (el PaaS suele inyectarlo)

3. **Base de datos en la nube**
   - Crear instancia PostgreSQL en Supabase, Render o Railway.
   - Ejecutar el script `sql/schema.sql` (DDL + datos de muestra).
   - En el pool: SSL activado cuando se usa `DATABASE_URL` (ya configurado en `db.js`).

4. **Despliegue (ejemplo Render)**
   - Conectar el repositorio de GitHub.
   - Build: `npm install`
   - Start: `npm start`
   - Añadir las variables de entorno del panel.
   - Verificar la URL pública con **HTTPS**.

5. **Seguridad**
   - Cookies `secure` + `httpOnly` en producción.
   - `trust proxy` activado detrás del balanceador del PaaS.
   - Sin credenciales hardcodeadas ni en el código fuente.

---

## 4. Respuestas del cuestionario (referencia)

1. **¿Por qué es grave subir el `.env`?**  
   Expone contraseñas de BD, secretos de sesión y claves de API. Cualquiera con acceso al repo puede tomar control de la aplicación y de los datos.  
   **Prevención:** `.gitignore`, secret scanning de GitHub, gestores de secretos (Vault, variables del PaaS), rotación de claves si hubo fuga.

2. **Función de TLS/HTTPS**  
   Cifra el tráfico entre cliente y servidor (confidencialidad e integridad). Evita ataques man-in-the-middle, robo de cookies de sesión y manipulación de datos en tránsito. Los certificados los emite el PaaS automáticamente.

3. **Desarrollo vs Producción**
   | Aspecto          | Development              | Production                     |
   |------------------|--------------------------|--------------------------------|
   | Variables        | `.env` local             | Panel del PaaS / secretos      |
   | Cookies          | `secure: false`          | `secure: true` + HTTPS         |
   | Logs / errores   | Detallados               | Genéricos al cliente           |
   | Base de datos    | Localhost                | Instancia en la nube           |
   | Reinicios        | Manual / nodemon         | Proceso gestionado por el PaaS |

---

## 5. Cómo abrir en Visual Studio Code

1. Extrae o copia la carpeta `Lab09` a tu máquina.
2. En VS Code: **File → Open Folder…** y selecciona `Lab09`.
3. Abre la terminal integrada (`Ctrl+Ñ` o `Ctrl+``).
4. Sigue los pasos de la sección **Instalación local**.

¡Listo para la demostración en vivo y el entregable final del curso!
