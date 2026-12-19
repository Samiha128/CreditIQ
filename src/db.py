"""Database layer (SQLAlchemy). SQLite locally, PostgreSQL in production via DATABASE_URL."""
import datetime as dt
import os
import uuid

from sqlalchemy import JSON, Column, DateTime, Float, String, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./creditiq.db")
# Hosts such as Render and Neon give "postgres://" or "postgresql://"; SQLAlchemy needs the driver name
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg2://", 1)
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg2://", 1)

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
Base = declarative_base()


def utcnow():
    return dt.datetime.now(dt.timezone.utc)


class Application(Base):
    __tablename__ = "applications"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    # Demo mode: an anonymous visitor id. With login this becomes the officer's user id.
    owner_id = Column(String(64), index=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, index=True)
    applicant_name = Column(String(100), nullable=False)
    loan_amount = Column(Float, nullable=False)
    status = Column(String(20), index=True, nullable=False)   # AUTO_APPROVED | REFERRED
    probability = Column(Float, nullable=False)
    message = Column(String(300))
    model_version = Column(String(40))
    inputs = Column(JSON, nullable=False)
    derived = Column(JSON, nullable=False)
    explanation = Column(JSON, nullable=False)
    policy_reasons = Column(JSON, nullable=False)


def init_db():
    Base.metadata.create_all(engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
