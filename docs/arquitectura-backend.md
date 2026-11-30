# Arquitectura y flujo del sistema

## Componentes

- Next.js consume la API versionada FastAPI mediante `credentials: include`; el navegador conserva la sesión en una cookie HttpOnly.
- FastAPI separa rutas (`src/api`), esquemas (`src/schemas`), reglas (`src/services`) y persistencia (`src/db`).
- SQLAlchemy conecta a PostgreSQL; Alembic versiona el esquema. La URL exige TLS con verificación completa.
- Argon2id protege contraseñas. JWT identifica la sesión y la tabla `user_sessions` permite revocarla.
- Gemini se invoca desde el servicio backend. La clave permanece en `GEMINI_API_KEY`; los mensajes no se guardan en la base de ZU.

## Flujo de registro y autenticación

```mermaid
sequenceDiagram
    actor Estudiante
    participant Web as Next.js
    participant API as FastAPI
    participant DB as PostgreSQL
    Estudiante->>Web: Completa registro y acepta política borrador
    Web->>API: POST /api/v1/auth/register
    API->>API: Valida entrada y hash Argon2id
    API->>DB: Guarda usuario, consentimiento y sesión
    API-->>Web: Usuario público + cookie HttpOnly
    Web->>API: GET /api/v1/auth/me (cookie)
    API->>DB: Comprueba sesión y usuario
    API-->>Web: Perfil con rol asignado por servidor
```

## Flujo del chatbot

```mermaid
sequenceDiagram
    actor Estudiante
    participant Web as Next.js
    participant API as FastAPI
    participant Gemini as Google Gemini
    Estudiante->>Web: Envía pregunta general
    Web->>API: POST /api/v1/chatbot/message (cookie + contexto acotado)
    API->>API: Valida sesión, longitud y contexto
    API->>Gemini: Solicita orientación sin identificador de cuenta
    Gemini-->>API: Respuesta de orientación
    API-->>Web: Respuesta; no se persiste la conversación
    Estudiante->>Web: Solicita ayuda urgente
    Web->>API: GET /api/v1/chatbot/urgent-help (cookie)
    API-->>Web: Mensaje determinista + contactos configurados
```

La ruta urgente no llama a Gemini. Si no existen contactos institucionales validados, no se muestran números. La integración con Gemini y la política que la autoriza deben revisarse antes de producción.

## Flujo de citas, ánimo y reportes

```mermaid
flowchart TD
    A[Estudiante autenticado] --> B[Consulta horarios futuros]
    B --> C{Horario disponible}
    C -->|Sí| D[Reserva transaccional]
    C -->|No| B
    D --> E[PostgreSQL aplica índice único parcial]
    E --> F[Estudiante consulta o modifica su propia cita]
    F --> G[Cancelación libera el horario]
    A --> H[Registra ánimo del día]
    H --> I[PostgreSQL aplica usuario + fecha únicos]
    J[Coordinación autenticada] --> K[Administra profesionales y horarios]
    J --> L[Solicita reporte por rango]
    L --> M[Agregación sin identificadores]
    M --> N{Al menos 5 registros}
    N -->|No| O[Suprime conteo y promedio]
    N -->|Sí| P[Publica resumen; omite días con grupos menores a 5]
    P --> Q[Descarga CSV o PDF]
```

La disponibilidad solo aparece cuando coordinación ha configurado profesionales y horarios reales. No se cargan nombres ni horarios de ejemplo.

## Migración inicial

`alembic/versions/0001_initial_schema.py` crea usuarios, consentimiento, sesiones, profesionales, horarios, citas, registros de ánimo y auditoría. `0002_case_insensitive_user_email.py` agrega unicidad de correo insensible a mayúsculas. El esquema incluye además unicidad parcial para impedir dos reservas activas por horario y unicidad de un registro diario por usuario. La cadena SQL offline se validó; la aplicación a Neon está pendiente de credenciales rotadas y configuración local.