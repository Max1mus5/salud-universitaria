# ZU (Sistema de Salud Universitaria)

Aplicación para orientar a estudiantes sobre bienestar universitario, facilitar el acceso a citas psicológicas y apoyar el seguimiento personal del estado de ánimo.

## Estado actual

- Backend: FastAPI, autenticación con Argon2id y sesión revocable, consentimiento versionado, endpoints de salud y API de chatbot Gemini.
- Chatbot: mensajes enviados a Gemini desde el backend; no se persiste el historial. La ayuda urgente no usa IA y solo muestra contactos configurados.
- Base de datos: SQLAlchemy 2.x y una migración inicial Alembic para PostgreSQL. La migración todavía debe ejecutarse contra una base configurada.
- Citas, estado de ánimo y reportes: las vistas están conectadas a PostgreSQL mediante endpoints. Para ver datos reales se deben aplicar migraciones, crear profesionales/horarios como coordinación y registrar estados de ánimo.
- Integración UTP: validación de identidad/matrícula y contactos oficiales todavía no implementados.
- La política de tratamiento es un borrador sujeto a revisión institucional, especialmente por el envío de mensajes a Google Gemini.

Consulta [docs/estado-implementacion.md](docs/estado-implementacion.md) para el checklist verificable y [docs/requerimientos.md](docs/requerimientos.md) para los requisitos.

## Tecnologías

- Backend: Python, FastAPI, SQLAlchemy 2.x, Alembic, Pydantic, PostgreSQL/Neon.
- Seguridad: Argon2id, JWT en cookie HttpOnly, secretos por entorno.
- Chatbot: SDK oficial `google-genai`.
- Frontend: Next.js, React y TypeScript.
- Pruebas: Pytest; PostgreSQL real requerido para pruebas de integración.

## Configuración local

1. Crea un entorno Python e instala dependencias con `python -m pip install -r requirements.txt`.
2. Crea `.env` a partir de `.env.example`; configura `DATABASE_URL` con la URL PostgreSQL de Neon (`sslmode=require&channel_binding=require`). `sslmode=require` cifra la conexión; usa `sslmode=verify-full` si también necesitas verificar certificado y hostname.
3. Genera un `JWT_SECRET_KEY` de al menos 32 bytes.
4. Configura una clave Gemini nueva en `GEMINI_API_KEY`. Nunca la incluyas en el frontend, el repositorio o el chat.
5. Si configuras contactos urgentes, usa `URGENT_CONTACTS_JSON` solo con datos validados por la universidad.

No se deben ejecutar migraciones ni pruebas destructivas contra producción. Usa una base PostgreSQL aislada para pruebas.

Las pruebas de integración de restricciones requieren `TEST_DATABASE_URL` con TLS verificado y una base cuyo nombre contenga `test`. Aplica migraciones solo a esa base aislada antes de ejecutar `python -m pytest tests/integration`; las pruebas se omiten si no hay configuración y rechazan nombres que no parecen bases de test.

## Migraciones

Con `.env` configurado para la base de desarrollo:

```powershell
python -m alembic upgrade head
```

Para crear la primera cuenta de coordinación después de aplicar las migraciones:

```powershell
python -m src.scripts.bootstrap_coordinator
```

El comando solicita contraseña sin mostrarla y falla si ya existe un coordinador. No hay un endpoint público para asignar ese rol.

Para revisar el SQL sin conexión:

```powershell
$env:DATABASE_URL = 'postgresql+psycopg://user:placeholder@localhost/zu_test?sslmode=verify-full'
python -m alembic upgrade head --sql
```

La URL ficticia de este segundo comando es solo para generar SQL; no conecta a una base.

Para ejecutar una prueba real opt-in de Gemini con un prompt sintético (consume una solicitud del proveedor):

```powershell
$env:RUN_GEMINI_INTEGRATION_TESTS = '1'
python -m pytest -q tests/integration/test_gemini_live.py
Remove-Item Env:RUN_GEMINI_INTEGRATION_TESTS
```

## Ejecución

Backend:

```powershell
python -m uvicorn src.main:app --reload --host 127.0.0.1 --port 8000
```

Documentación OpenAPI local: `http://127.0.0.1:8000/docs`.

Frontend, desde `src/App/FrontEnd`:

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

### Conexión frontend/backend en despliegue

- Frontend (Next.js): define `NEXT_PUBLIC_ZU_API_URL` con el origen público del API, por ejemplo `https://api.example.edu`. Es una variable pública y queda incorporada al build, así que vuelve a desplegar Next.js después de cambiarla. En desarrollo local usa `http://127.0.0.1:8000`.
- Backend (FastAPI): define `CORS_ORIGINS` como una lista separada por comas de orígenes exactos del frontend, por ejemplo `https://zu.example.edu`. Incluye esquema y puerto si aplica, pero no rutas ni comodín `*`; las sesiones usan cookies con credenciales.
- En producción sirve ambos sitios por HTTPS y configura `APP_ENV=production` para que la cookie de sesión sea `Secure`.
- Los valores locales permitidos por defecto son `http://localhost:3000` y `http://127.0.0.1:3000`. Las plantillas son `.env.example` en la raíz y `src/App/FrontEnd/.env.example` para Next.js.

## Documentación

- [Requerimientos](docs/requerimientos.md)
- [Estado de implementación](docs/estado-implementacion.md)
- [Política de tratamiento de datos (borrador)](docs/politica-tratamiento-datos.md)
- [Arquitectura y flujo del sistema](docs/arquitectura-backend.md)

## Equipo

- Esteban Sánchez Cardona: Product Owner.
- Jerónimo Riveros Perea: Scrum Master y líder técnico.