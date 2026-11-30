# Política de tratamiento de datos de ZU

**Estado: borrador técnico para revisión institucional. No es una política aprobada ni asesoría legal.**

## Responsable y finalidad

El responsable institucional del tratamiento debe ser confirmado por la Universidad Tecnológica de Pereira. ZU se propone apoyar el acceso a orientación de bienestar, gestión de citas y seguimiento personal del estado de ánimo. Cada finalidad requiere aprobación antes del uso real.

## Datos tratados

- Cuenta: nombre, correo electrónico, hash de contraseña, rol y evidencia/versionado del consentimiento.
- Citas y estado de ánimo: previstos en el esquema de datos; las rutas de servicio aún están en desarrollo.
- Chatbot: el mensaje y hasta cuatro turnos anteriores se envían a Google Gemini para generar una respuesta. El backend no persiste el contenido del chat.
- El chatbot no debe solicitar identificadores, datos de contacto ni detalles clínicos. El usuario debe evitar compartir información sensible.

## Proveedor externo

El chatbot usa el SDK oficial `google-genai` desde el backend. La clave API se configura en `GEMINI_API_KEY` y nunca se envía al navegador. Google recibe el contenido del mensaje necesario para generar la respuesta. Las condiciones aplicables de retención, entrenamiento, región y tratamiento de datos deben ser revisadas y aprobadas por la institución antes de habilitar el servicio en producción.

## Acceso, seguridad y consentimiento

Las rutas privadas requieren sesión autenticada. Las contraseñas se almacenan con Argon2id y las sesiones pueden revocarse. El consentimiento se registra con versión y fecha. Esta implementación es una base técnica; no acredita cumplimiento legal ni aprobación institucional.

## Retención, eliminación y derechos

Los períodos de retención, mecanismos de eliminación, canales para consultas y procedimientos para ejercer derechos deben ser definidos por la institución. No se fija un plazo en este borrador. El historial de chatbot vive temporalmente en el estado de la interfaz y no se escribe en la base de datos de ZU.

## Requisitos pendientes antes de producción

- Confirmar responsable institucional, finalidades y base jurídica.
- Aprobar texto de consentimiento y política, incluida la transferencia a Google Gemini.
- Revisar términos y configuración de datos del proveedor Gemini.
- Definir retención, eliminación, atención de derechos y canales oficiales.
- Proporcionar contactos de ayuda urgente validados por la universidad.
- Definir el mecanismo institucional para comprobar identidad y matrícula.

La referencia de diseño es la Ley 1581 de 2012 y sus principios; no se afirma certificación ni cumplimiento institucional verificado.