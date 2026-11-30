# Requerimientos del Sistema de Salud Universitaria

## Requerimientos funcionales

- RF01: El chatbot debe ofrecer orientación general y reflexión tipo diario para acompañar al estudiante entre contactos con psicología/PAI, ayudándole a organizar temas que él decida compartir con profesionales. No diagnostica ni sustituye atención profesional. La ayuda urgente funciona sin IA y muestra solo contactos institucionales configurados y validados.
- RF02: El sistema debe permitir agendar, modificar y cancelar citas psicológicas.
- RF03: El usuario debe poder registrar su estado de ánimo de forma diaria.
- RF04: El sistema debe generar reportes periódicos del estado emocional estudiantil.
- RF05: El sistema debe validar la identidad institucional del estudiante antes de permitir el acceso a los servicios. La validación mediante sistemas de la UTP queda pendiente de una integración institucional y no se implementa en esta versión.

## Requerimientos no funcionales

- RNF01: La interfaz del chatbot debe responder en menos de 2 segundos.
- RNF02: Los datos sensibles deben almacenarse de forma segura.
- RNF03: El sistema debe estar disponible al menos el 95% del tiempo académico.
- RNF04: La aplicación debe ser compatible con navegadores modernos y dispositivos móviles.
- RNF05 (propuesta): Cuando exista integración institucional, las credenciales e identidad del estudiante deberán validarse de forma segura sin exponer datos o secretos.

## Historias de usuario

- HU01: Como estudiante, quiero acceder a orientación inmediata mediante un chatbot para resolver dudas básicas.
- HU02: Como estudiante, quiero agendar una cita con el servicio de psicología para recibir atención profesional.
- HU03: Como estudiante, quiero registrar mi estado de ánimo diario para llevar un seguimiento personal.
- HU04: Como coordinador, quiero visualizar reportes agregados para identificar tendencias en el bienestar estudiantil.
- HU05: Como estudiante, quiero crear una cuenta, aceptar el consentimiento de tratamiento de datos e iniciar sesión para acceder a mis servicios personales.

## Cambios de alcance y estado actual

- El uso de Gemini reemplaza la propuesta inicial de flujos exclusivamente predefinidos. El modelo y la clave se configuran solo en el backend.
- La verificación del correo `@utp.edu.co` y de matrícula queda mencionada como integración futura; no se aplica en el MVP actual.
- El flujo urgente es determinista. No se muestran teléfonos hasta que la universidad proporcione y valide contactos.
- La política de tratamiento asociada al consentimiento está marcada como borrador; requiere aprobación institucional y revisión de las condiciones de tratamiento de Google antes de producción.

### Alcance de la validación institucional

La referencia al dominio `@utp.edu.co` es un criterio pendiente para la integración institucional. Esta versión no rechaza otros dominios, no confirma que la persona controle un buzón institucional y no consulta ni acredita matrícula activa.
