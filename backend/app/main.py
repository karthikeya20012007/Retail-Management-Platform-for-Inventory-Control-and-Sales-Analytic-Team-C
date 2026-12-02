from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.core.config import settings
from backend.app.api.router import api_router
from backend.app.api.compat import router as compat_router
from backend.app.services.workflow_service import start_scheduler, shutdown_scheduler


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize and start background scheduler if enabled
    if settings.SCHEDULER_ENABLED:
        start_scheduler()
    yield
    # Shutdown: Cleanly terminate background scheduler
    shutdown_scheduler(wait=False)


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Multi-vendor retail analytics platform - Authentication, Role-based Onboarding, and Catalog Foundation",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS configuration for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API routes
app.include_router(api_router)
app.include_router(compat_router)


@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "app": settings.PROJECT_NAME, "version": "1.0.0"}
