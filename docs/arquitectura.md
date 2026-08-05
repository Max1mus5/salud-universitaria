# Arquitectura del Sistema de Salud Universitaria

## Visión general

El sistema está organizado en módulos independientes que se comunican entre sí para ofrecer una experiencia integral de bienestar emocional a los estudiantes.

## Módulos

- **chatbot**: Interfaz de conversación para orientación inicial y triaje.
- **appointments**: Gestión de citas con profesionales de psicología.
- **mood_tracking**: Registro y seguimiento del estado emocional del usuario.
- **reports**: Generación de reportes e indicadores de bienestar.
- **services**: Lógica de negocio y coordinación entre módulos.
- **models**: Definición de entidades y estructuras de datos.
- **utils**: Funciones auxiliares y herramientas transversales.
- **config**: Variables de entorno y parámetros de configuración.

## Flujo principal

1. El estudiante interactúa con el **chatbot**.
2. Según la necesidad, se deriva a la gestión de **citas** o al registro de **estado de ánimo**.
3. Los datos se almacenan en los **modelos** correspondientes.
4. Los **reportes** consolidan la información para seguimiento institucional.

## Patrones

- Separación por responsabilidades.
- Dependencias inyectadas desde `services` hacia `models` y `utils`.
- Configuración centralizada en `config`.
