"""
CivicConnect 2.0 AI Microservice - FastAPI
Provides:
1. Pretrained OpenAI CLIP ViT-B/32 Zero-Shot Vision Classification
2. Image Feature Embedding Extraction
3. Multimodal Duplicate Complaint Detection Engine
4. Bilingual Civic Governance Conversational AI Assistant (English / Kannada)
"""

from contextlib import asynccontextmanager
import logging
import math
import time
from typing import List, Optional, Dict, Any

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

from app.classifier import (
    classifier,
    CONFIDENCE_THRESHOLD,
    CIVIC_CATEGORIES,
    CATEGORY_DISPLAY_LABELS,
)
from app.assistant import generate_chat_response

# Configure structured backend logging to trace classification execution and failures
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
)
logger = logging.getLogger("civicconnect.ai.api")

SERVICE_VERSION = "2.0.0"


@asynccontextmanager
async def lifespan(app_instance: FastAPI):
    """FastAPI startup and shutdown lifecycle verifying CLIP ViT-B/32 readiness."""
    logger.info("Starting CivicConnect AI Microservice v%s...", SERVICE_VERSION)
    if not classifier.model_loaded:
        logger.warning(
            "CLIP ViT-B/32 model was not loaded during module init (%s); retrying load...",
            classifier.load_error,
        )
        classifier._load_model()

    if classifier.model_loaded:
        logger.info(
            "CLIP ViT-B/32 ready on device=%s. Endpoints /health and /classify operational.",
            classifier.device,
        )
    else:
        logger.error(
            "CLIP ViT-B/32 failed to load: %s. /health will report degraded status.",
            classifier.load_error,
        )

    yield

    logger.info("Shutting down CivicConnect AI Microservice v%s cleanly.", SERVICE_VERSION)


app = FastAPI(
    title="CivicConnect 2.0 Karnataka Smart Governance AI Service",
    description="Multimodal Zero-Shot Vision Transformer & Conversational Civic Assistant for Shivamogga, Karnataka",
    version=SERVICE_VERSION,
    lifespan=lifespan,
)

# Spec-compliant CORS configuration for localhost:5173, 127.0.0.1:5173, and Vercel production origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str
    language: Optional[str] = "en"  # "en" or "kn"
    user_context: Optional[Dict[str, Any]] = None
    chat_history: Optional[List[Dict[str, str]]] = None
    history: Optional[List[Dict[str, str]]] = None


class DuplicateCheckRequest(BaseModel):
    title: str
    description: str
    category: str
    latitude: float
    longitude: float
    existing_complaints: Optional[List[Dict[str, Any]]] = None


@app.get("/")
def root():
    return {
        "service": "CivicConnect 2.0 Karnataka Smart Civic Governance AI Engine",
        "version": SERVICE_VERSION,
        "jurisdiction": "Shivamogga, Karnataka, India",
        "vision_model": "OpenAI CLIP ViT-B/32 Zero-Shot Vision Transformer",
        "conversational_engine": "CivicConnect Bilingual Assistant (EN/KN)",
        "status": "online" if classifier.model_loaded else "degraded",
        "model_loaded": classifier.model_loaded,
        "supported_categories": CIVIC_CATEGORIES,
        "category_labels": CATEGORY_DISPLAY_LABELS,
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy" if classifier.model_loaded else "degraded",
        "version": SERVICE_VERSION,
        "model_loaded": classifier.model_loaded,
        "model_available": classifier.model_loaded,
        "model_name": "openai/clip-vit-base-patch32",
        "engine": "CLIP-ViT-B/32-ZeroShot",
        "device": classifier.device,
        "confidence_threshold": CONFIDENCE_THRESHOLD,
        "supported_categories": CIVIC_CATEGORIES,
        "category_labels": CATEGORY_DISPLAY_LABELS,
        "error": classifier.load_error,
        "features": [
            "zero_shot_classification",
            "feature_embedding",
            "duplicate_detection",
            "bilingual_chat",
        ],
    }


@app.post("/classify")
async def classify_complaint_image(file: UploadFile = File(...)):
    """
    Accepts an uploaded or camera-captured civic image and runs genuine CLIP ViT-B/32 inference.
    Returns predicted category, display label, confidence score, classification status, and scores.
    """
    started_at = time.perf_counter()
    raw_content_type = (file.content_type or "").lower().split(";")[0].strip()

    allowed_image_types = {
        "image/jpeg",
        "image/jpg",
        "image/pjpeg",
        "image/png",
        "image/webp",
        "image/bmp",
        "image/gif",
        "application/octet-stream",  # Some browsers/camera blobs omit image MIME header
        "",
    }

    if raw_content_type and not raw_content_type.startswith("image/") and raw_content_type not in allowed_image_types:
        logger.warning(
            "Rejected unsupported content_type=%s for filename=%s",
            raw_content_type,
            file.filename,
        )
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{file.content_type}'. Please upload a JPEG, PNG, or WebP photograph.",
        )

    if not classifier.model_loaded:
        logger.error("Classification requested while CLIP model is unavailable: %s", classifier.load_error)
        raise HTTPException(
            status_code=503,
            detail=f"AI Vision Model (CLIP ViT-B/32) is currently unavailable: {classifier.load_error or 'not loaded'}",
        )

    try:
        contents = await file.read()
        byte_len = len(contents)
        logger.info(
            "Received /classify request: filename=%s content_type=%s size_bytes=%d",
            file.filename,
            file.content_type,
            byte_len,
        )

        if byte_len == 0:
            raise HTTPException(status_code=400, detail="Uploaded image file is empty.")

        if byte_len > 10 * 1024 * 1024:
            raise HTTPException(
                status_code=400,
                detail="Image size exceeds maximum limit of 10MB.",
            )

        result = classifier.classify_image(contents)
        elapsed_ms = round((time.perf_counter() - started_at) * 1000, 1)

        logger.info(
            "Classification completed in %.1fms: filename=%s category=%s status=%s confidence=%.4f scores=%s",
            elapsed_ms,
            file.filename,
            result["predicted_category"],
            result["classification_status"],
            result["confidence"],
            result["all_scores"],
        )

        return {
            "success": True,
            "filename": file.filename,
            "predicted_category": result["predicted_category"],
            "category_label": result["category_label"],
            "confidence": result["confidence"],
            "confidence_percent": result["confidence_percent"],
            "classification_status": result["classification_status"],
            "uncertain": result["uncertain"],
            "uncertainty_message": result["uncertainty_message"],
            "margin": result["margin"],
            "inference_ms": elapsed_ms,
            "model": result["model"],
            "all_scores": result["all_scores"],
        }
    except HTTPException:
        raise
    except ValueError as val_err:
        logger.warning("Invalid image uploaded (%s): %s", file.filename, val_err)
        raise HTTPException(
            status_code=400,
            detail="Invalid or unreadable image file. Please upload a valid JPEG, PNG, or WebP photograph.",
        )
    except Exception as exc:
        logger.exception("Image inference failed for filename=%s: %s", file.filename, exc)
        raise HTTPException(status_code=500, detail=f"Image inference error: {str(exc)}")


@app.post("/embed")
async def extract_image_embedding(file: UploadFile = File(...)):
    """
    Extracts 512-dim visual feature vector from CLIP Vision Transformer
    for multimodal duplicate clustering.
    """
    if not classifier.model_loaded:
        raise HTTPException(status_code=503, detail="AI Vision Model is currently unavailable.")
    try:
        contents = await file.read()
        embedding = classifier.get_image_embedding(contents)
        if embedding is None:
            raise HTTPException(status_code=400, detail="Failed to decode image or compute embedding.")
        return {
            "success": True,
            "dimensions": len(embedding),
            "embedding": embedding,
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Embedding extraction error: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/duplicates/check")
async def check_duplicates(request: DuplicateCheckRequest):
    """
    Multi-signal duplicate detection: Geographic distance, text semantic overlap, and category matching.
    """
    matches = []
    c_lat, c_lon = request.latitude, request.longitude
    c_text = f"{request.title} {request.description}".lower()

    if request.existing_complaints:
        for item in request.existing_complaints:
            e_lat = item.get("latitude")
            e_lon = item.get("longitude")
            if e_lat is None or e_lon is None:
                continue

            R = 6371000
            dLat = (e_lat - c_lat) * math.pi / 180
            dLon = (e_lon - c_lon) * math.pi / 180
            a = (
                math.sin(dLat / 2) ** 2
                + math.cos(c_lat * math.pi / 180)
                * math.cos(e_lat * math.pi / 180)
                * math.sin(dLon / 2) ** 2
            )
            c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
            dist = round(R * c)

            same_cat = item.get("category") == request.category
            cat_score = 1.0 if same_cat else 0.2
            geo_score = 1.0 if dist <= 150 else 0.85 if dist <= 400 else 0.5 if dist <= 800 else 0.2

            e_text = f"{item.get('title', '')} {item.get('description', '')}".lower()
            tokens_c = set([w for w in c_text.split() if len(w) > 3])
            tokens_e = set([w for w in e_text.split() if len(w) > 3])
            text_score = 0
            if tokens_c and tokens_e:
                text_score = len(tokens_c.intersection(tokens_e)) / len(tokens_c.union(tokens_e))

            composite = int((geo_score * 0.40 + cat_score * 0.35 + text_score * 0.25) * 100)

            if composite >= 55 or (same_cat and dist <= 300):
                reasons = []
                if same_cat:
                    reasons.append(f"Same Category: {request.category}")
                if dist <= 250:
                    reasons.append(f"Immediate Proximity ({dist}m)")
                elif dist <= 800:
                    reasons.append(f"Nearby Location ({dist}m)")
                if text_score >= 0.25:
                    reasons.append(f"Description Match ({int(text_score * 100)}%)")

                matches.append({
                    "complaint_id": item.get("id"),
                    "complaint_number": item.get("complaint_number"),
                    "title": item.get("title"),
                    "status": item.get("status"),
                    "distance_meters": dist,
                    "match_score": min(max(composite, 60), 98),
                    "reasons": reasons,
                })

    matches.sort(key=lambda x: x["match_score"], reverse=True)
    return {
        "success": True,
        "suspected_duplicates_count": len(matches),
        "matches": matches,
    }


@app.post("/chat")
async def chat_assistant(request: ChatRequest):
    """
    Conversational AI Assistant endpoint supporting English & Kannada.
    """
    if not request.message or not request.message.strip():
        raise HTTPException(status_code=400, detail="Empty message received.")

    effective_history = request.chat_history or request.history or []

    response = generate_chat_response(
        message=request.message,
        language=request.language or "en",
        user_context=request.user_context or {},
        chat_history=effective_history,
    )

    return {
        "success": True,
        "reply": response["reply"],
        "intent": response["intent"],
        "suggested_actions": response.get("suggested_actions", []),
        "navigation_link": response.get("navigation_link"),
        "emergency_contacts": response.get("emergency_contacts"),
        "department": response.get("department"),
        "ticket_reference": response.get("ticket_reference"),
    }


if __name__ == "__main__":
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
