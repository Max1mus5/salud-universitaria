from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from src.api.routes.auth import router as auth_router
from src.api.routes.appointments import router as appointments_router
from src.api.routes.chatbot import router as chatbot_router
from src.api.routes.mood import router as mood_router
from src.api.routes.reports import router as reports_router
from src.core.config import get_settings
from src.db.database import DatabaseConfigurationError, check_database_connection


def create_app() -> FastAPI:
    app = FastAPI(
        title="ZU Salud Universitaria API",
        version="0.1.0",
        description="API para los servicios de bienestar universitario de ZU.",
    )

    @app.exception_handler(SQLAlchemyError)
    async def database_unavailable_handler(_request, _error: SQLAlchemyError) -> JSONResponse:
        return JSONResponse(
            status_code=503,
            content={"detail": "Conexión a la base de datos fallida; verifica DATABASE_URL y disponibilidad de la base de datos."},
        )

    origins = get_settings().cors_origin_list
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )
    app.include_router(auth_router)
    app.include_router(appointments_router)
    app.include_router(chatbot_router)
    app.include_router(mood_router)
    app.include_router(reports_router)

    @app.get("/api/v1/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/v1/health/ready", tags=["health"])
    def readiness() -> dict[str, str]:
        try:
            check_database_connection()
        except (DatabaseConfigurationError, SQLAlchemyError) as error:
            raise HTTPException(status_code=503, detail="La base de datos no está lista") from error
        return {"status": "ready"}

    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("src.main:app", host="127.0.0.1", port=8000, reload=True)