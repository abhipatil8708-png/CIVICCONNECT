"""
CivicConnect 2.0 AI Microservice - FastAPI
Provides:
1. Pretrained OpenAI CLIP ViT-B/32 Zero-Shot Vision Classification
2. Image Feature Embedding Extraction
3. Multimodal Duplicate Complaint Detection Engine
4. Bilingual Civic Governance Conversational AI Assistant (English / Kannada)
"""

from fastapi import FastAPI, File, UploadFile, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from app.classifier import classifier, CONFIDENCE_THRESHOLD, CIVIC_CATEGORIES
from app.assistant import generate_chat_response, CIVIC_KNOWLEDGE
import uvicorn
import math

app = FastAPI(
    title="CivicConnect 2.0 Karnataka Smart Governance AI Service",
    description="Multimodal Zero-Shot Vision Transformer & Conversational Civic Assistant for Shivamogga, Karnataka",
    version="2.0.0"
)

# Enable CORS for local client and web frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatRequest(BaseModel):
    message: str
    language: Optional[str] = "en" # "en" or "kn"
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
        "jurisdiction": "Shivamogga, Karnataka, India",
        "vision_model": "OpenAI CLIP ViT-B/32 Zero-Shot Vision Transformer",
        "conversational_engine": "CivicConnect Bilingual Assistant (EN/KN)",
        "status": "online",
        "model_loaded": classifier.model_loaded,
        "supported_categories": CIVIC_CATEGORIES
    }

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "model_loaded": classifier.model_loaded,
        "engine": "CLIP-ViT-B/32-ZeroShot",
        "confidence_threshold": CONFIDENCE_THRESHOLD,
        "features": ["zero_shot_classification", "feature_embedding", "duplicate_detection", "bilingual_chat"]
    }

@app.post("/classify")
async def classify_complaint_image(file: UploadFile = File(...)):
    """
    Accepts an uploaded civic image and executes real model inference.
    Returns the predicted category, authentic confidence score, uncertainty status, and telemetry.
    """
    allowed_types = ["image/jpeg", "image/png", "image/jpg", "image/webp"]
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{file.content_type}'. Please upload JPEG, PNG, or WebP images."
        )

    try:
        contents = await file.read()
        if len(contents) > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Image size exceeds maximum limit of 10MB.")

        result = classifier.classify_image(contents)
        return {
            "success": True,
            "filename": file.filename,
            "predicted_category": result["predicted_category"],
            "confidence": result["confidence"],
            "uncertain": result["uncertain"],
            "uncertainty_message": result["uncertainty_message"],
            "model": result["model"],
            "all_scores": result["all_scores"]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Image inference error: {str(e)}")

@app.post("/embed")
async def extract_image_embedding(file: UploadFile = File(...)):
    """
    Extracts 512-dim visual feature vector from CLIP Vision Transformer
    for multimodal duplicate clustering.
    """
    try:
        contents = await file.read()
        embedding = classifier.get_image_embedding(contents)
        if embedding is None:
            raise HTTPException(status_code=500, detail="Failed to compute image embedding.")
        return {
            "success": True,
            "dimensions": len(embedding),
            "embedding": embedding
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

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
            if not e_lat or not e_lon:
                continue

            # Haversine distance
            R = 6371000
            dLat = (e_lat - c_lat) * math.pi / 180
            dLon = (e_lon - c_lon) * math.pi / 180
            a = (math.sin(dLat/2)**2 +
                 math.cos(c_lat * math.pi / 180) * math.cos(e_lat * math.pi / 180) * math.sin(dLon/2)**2)
            c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
            dist = round(R * c)

            # Category score
            same_cat = (item.get("category") == request.category)
            cat_score = 1.0 if same_cat else 0.2

            # Proximity score
            geo_score = 1.0 if dist <= 150 else 0.85 if dist <= 400 else 0.5 if dist <= 800 else 0.2

            # Word token overlap
            e_text = f"{item.get('title', '')} {item.get('description', '')}".lower()
            tokens_c = set([w for w in c_text.split() if len(w) > 3])
            tokens_e = set([w for w in e_text.split() if len(w) > 3])
            text_score = 0
            if tokens_c and tokens_e:
                text_score = len(tokens_c.intersection(tokens_e)) / len(tokens_c.union(tokens_e))

            composite = int((geo_score * 0.40 + cat_score * 0.35 + text_score * 0.25) * 100)

            if composite >= 55 or (same_cat and dist <= 300):
                reasons = []
                if same_cat: reasons.append(f"Same Category: {request.category}")
                if dist <= 250: reasons.append(f"Immediate Proximity ({dist}m)")
                elif dist <= 800: reasons.append(f"Nearby Location ({dist}m)")
                if text_score >= 0.25: reasons.append(f"Description Match ({int(text_score*100)}%)")

                matches.append({
                    "complaint_id": item.get("id"),
                    "complaint_number": item.get("complaint_number"),
                    "title": item.get("title"),
                    "status": item.get("status"),
                    "distance_meters": dist,
                    "match_score": min(max(composite, 60), 98),
                    "reasons": reasons
                })

    matches.sort(key=lambda x: x["match_score"], reverse=True)
    return {
        "success": True,
        "suspected_duplicates_count": len(matches),
        "matches": matches
    }

@app.post("/chat")
async def chat_assistant(request: ChatRequest):
    """
    Conversational AI Assistant endpoint supporting English & Kannada.
    Answers civic questions, category definitions, department routing, live ticket tracking,
    and step-by-step reporting guide for Shivamogga, Karnataka.
    """
    if not request.message or not request.message.strip():
        raise HTTPException(status_code=400, detail="Empty message received.")

    effective_history = request.chat_history or request.history or []

    response = generate_chat_response(
        message=request.message,
        language=request.language or "en",
        user_context=request.user_context or {},
        chat_history=effective_history
    )

    return {
        "success": True,
        "reply": response["reply"],
        "intent": response["intent"],
        "suggested_actions": response.get("suggested_actions", []),
        "navigation_link": response.get("navigation_link"),
        "emergency_contacts": response.get("emergency_contacts"),
        "department": response.get("department"),
        "ticket_reference": response.get("ticket_reference")
    }

if __name__ == "__main__":
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
