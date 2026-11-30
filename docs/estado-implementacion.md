# Estado de implementación

Estados: `Completo` requiere implementación y prueba verificable; `En progreso` indica que existe una parte funcional pero quedan dependencias; `Pendiente` no está implementado. Los mocks de frontend no cuentan como funcionalidad backend.

## Historias de usuario

| ID | Estado | Evidencia / pendiente |
| --- | --- | --- |
| HU01 Diario y orientación de bienestar | En progreso | Prompt orientado a reflexión tipo diario y preparación voluntaria para psicología/PAI; frontend/API integrados y prueba live con `gemini-3.5-flash` pasó. Solo usa el mensaje y los últimos cuatro intercambios en memoria del navegador; no hay perfil ni seguimiento longitudinal. Contactos institucionales aún no validados. |
| HU02 Gestión de citas | En progreso | Rutas y frontend integrados; falta cargar horarios/profesionales y verificar operaciones contra PostgreSQL aislado. |
| HU03 Registro de ánimo | En progreso | Rutas y frontend integrados; falta validar persistencia contra PostgreSQL aislado. |
| HU04 Reportes agregados | En progreso | Endpoint coordinador, umbral y CSV/PDF implementados; falta validar consultas con datos en PostgreSQL aislado. |
| HU05 Autenticación y consentimiento | En progreso | Registro estudiantil, login, perfil, logout, cookie HttpOnly y Argon2id implementados; bootstrap único de coordinación ejecutado y rol verificado en Neon. Falta prueba de login con el usuario, que debe realizarse sin compartir su contraseña. |

## Requerimientos

| ID | Estado | Verificación |
| --- | --- | --- |
| RF01 Chatbot de bienestar | En progreso | Pruebas simuladas y una prueba live del endpoint pasaron con respuesta no vacía; prompt de diario reflexivo y apoyo entre sesiones con psicología/PAI. No diagnostica; falta validar contactos institucionales, monitorear latencia y definir memoria persistente con consentimiento. |
| RF02 Citas | En progreso | CRUD de estudiante conectado; gestión de profesionales/horarios y pruebas PostgreSQL pendientes. |
| RF03 Estado de ánimo | En progreso | Crear/historial/día conectados; prueba PostgreSQL pendiente. |
| RF04 Reportes | En progreso | Consulta agregada y exportaciones implementadas; falta prueba contra PostgreSQL con datos de prueba. |
| RF05 Identidad institucional | Pendiente de integración UTP | Está documentado; no se comprueba dominio ni matrícula en el MVP. |
| RNF01 Respuesta menor a 2 segundos | Pendiente de medición | Requiere medición de extremo a extremo con proveedor configurado. |
| RNF02 Protección de datos | En progreso | Argon2id, cookie HttpOnly, secretos por entorno; política aún borrador. |
| RNF03 Disponibilidad 95% | Pendiente de operación | No hay despliegue/monitorización verificados. |
| RNF04 Compatibilidad web/móvil | En progreso | Frontend responsive existente; falta validación automatizada de navegadores. |
| RNF05 (propuesta) Seguridad de integración | Pendiente de aprobación | La política y condiciones de Gemini requieren revisión institucional. |

## Base de datos y ejecución

- Migraciones Alembic `0001_initial_schema` y `0002_case_insensitive_user_email`: aplicadas; `alembic current` confirma `0002_case_insensitive_user_email (head)`.
- Neon/TLS: conexión y readiness verificadas. Tablas confirmadas: `users`, `consent_records`, `user_sessions`, `professionals`, `appointment_slots`, `appointments`, `mood_records`, `audit_logs` y `alembic_version`.
- Pruebas actuales: 40 pasan y 4 se omiten por defecto (3 PostgreSQL requieren `TEST_DATABASE_URL` aislada; 1 Gemini live requiere activación explícita). La prueba live de Gemini se ejecutó y pasó una vez.