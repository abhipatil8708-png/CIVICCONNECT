"""
CivicConnect 2.0 AI Service - Genuine Zero-Shot Image Classification
Model: OpenAI CLIP ViT-B/32 Pretrained Vision Transformer
Provides authentic visual inference (multi-prompt zero-shot scoring) and 512-dim visual embeddings.
"""

import io
import os
import logging
from typing import Dict, List, Optional, Tuple
from PIL import Image, ImageOps
import numpy as np

logger = logging.getLogger("civicconnect.ai.classifier")

CIVIC_CATEGORIES = [
    "Road Damage",
    "Garbage Overflow",
    "Drainage and Sewage",
    "Broken Streetlights",
    "Water Leakage",
    "Other / Uncertain",
]

CATEGORY_DISPLAY_LABELS = {
    "Road Damage": "Road Damage / Pothole",
    "Garbage Overflow": "Garbage / Waste Management",
    "Water Leakage": "Water Leakage",
    "Drainage and Sewage": "Drainage Problems",
    "Broken Streetlights": "Streetlight Problems",
    "Other / Uncertain": "Other Civic Issues",
}

# Focused, visually distinct prompts per category (avoiding color/lighting words like 'dark'/'night'
# that could bias asphalt/pothole photos toward streetlights).
CATEGORY_PROMPT_ENSEMBLES: Dict[str, List[str]] = {
    "Road Damage": [
        "a photo of a pothole, asphalt damage, crack or crater on a paved road surface",
        "a photo of a broken damaged street road with potholes and rough tarmac",
        "a photo of a deep hole or sunken crater in an asphalt roadway",
    ],
    "Garbage Overflow": [
        "a photo of an overflowing garbage dumpster, trash pile, or plastic waste litter",
        "a photo of piles of trash bags and roadside municipal garbage waste",
        "a photo of scattered rubbish and littered waste overflowing from a bin",
    ],
    "Drainage and Sewage": [
        "a photo of an open sewage drain, clogged stormwater drainage ditch, or flooded gutter",
        "a photo of a blocked sewer manhole or overflowing dirty drainage channel",
        "a photo of a clogged roadside storm drain with stagnant muddy wastewater",
    ],
    "Broken Streetlights": [
        "a photo of an outdoor street light pole, lamppost, or street lighting fixture",
        "a photo of a tilted or broken roadside lamppost light fixture on a pole",
        "a photo of a municipal electric streetlight lamp post and overhead pole",
    ],
    "Water Leakage": [
        "a photo of a burst water pipeline, water leakage, or water spraying from a pipe",
        "a photo of clean potable water leaking from a damaged municipal water pipe",
        "a photo of a broken street water supply pipe flooding clean water onto pavement",
    ],
    "Other / Uncertain": [
        "a photo of an ordinary poster, printed paper document, flyer, or text screenshot",
        "a photo of a person, human face, portrait, or selfie",
        "a photo of an indoor room, desk, laptop, furniture, food, animal, or non-civic object",
    ],
}

CONFIDENCE_THRESHOLD = float(os.getenv("CIVIC_AI_CONFIDENCE_THRESHOLD", "0.35"))
LOW_CONFIDENCE_MESSAGE = "AI could not confidently identify this issue. Please select the category manually."


class CivicZeroShotClassifier:
    def __init__(self):
        self.model = None
        self.processor = None
        self.torch = None
        self.device = "cpu"
        self.model_loaded = False
        self.load_error: Optional[str] = None
        self.all_text_embeds = None
        self.category_slices: List[Tuple[int, int]] = []
        self._load_model()

    def _load_model(self):
        try:
            import torch
            from transformers import CLIPProcessor, CLIPModel

            self.torch = torch
            self.device = "cuda" if torch.cuda.is_available() else "cpu"
            logger.info("Loading OpenAI CLIP ViT-B/32 Vision Transformer on %s...", self.device)

            try:
                self.model = CLIPModel.from_pretrained(
                    "openai/clip-vit-base-patch32", local_files_only=True
                ).to(self.device)
                self.processor = CLIPProcessor.from_pretrained(
                    "openai/clip-vit-base-patch32", local_files_only=True
                )
            except Exception as cache_err:
                logger.warning("Local CLIP cache miss (%s); attempting download...", cache_err)
                self.model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32").to(self.device)
                self.processor = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")

            self.model.eval()
            self._precompute_category_embeddings()
            self.model_loaded = True
            self.load_error = None
            logger.info("Pretrained CLIP ViT-B/32 loaded and prompt embeddings cached on %s.", self.device)
        except Exception as exc:
            self.model_loaded = False
            self.load_error = str(exc)
            logger.exception("Failed to load CLIP ViT-B/32 model: %s", exc)

    def _precompute_category_embeddings(self):
        """
        Precomputes L2-normalized CLIP text embeddings for all category prompts in a single pass.
        """
        all_prompts: List[str] = []
        slices: List[Tuple[int, int]] = []
        offset = 0
        for cat in CIVIC_CATEGORIES:
            prompts = CATEGORY_PROMPT_ENSEMBLES[cat]
            all_prompts.extend(prompts)
            slices.append((offset, offset + len(prompts)))
            offset += len(prompts)

        dummy_image = Image.new("RGB", (224, 224), color=(128, 128, 128))
        with self.torch.no_grad():
            inputs = self.processor(
                text=all_prompts,
                images=dummy_image,
                return_tensors="pt",
                padding=True,
            ).to(self.device)
            outputs = self.model(**inputs)
            self.all_text_embeds = outputs.text_embeds  # [total_prompts, 512], normalized
            self.category_slices = slices

    def _decode_image(self, image_bytes: bytes) -> Image.Image:
        if not image_bytes:
            raise ValueError("Empty image payload received.")
        try:
            image = Image.open(io.BytesIO(image_bytes))
            image.load()
            image = ImageOps.exif_transpose(image)
            return image.convert("RGB")
        except Exception as exc:
            raise ValueError(f"Could not decode uploaded image: {exc}")

    def classify_image(self, image_bytes: bytes) -> Dict:
        """
        Runs genuine CLIP ViT-B/32 zero-shot inference on uploaded or captured image bytes.
        Scores each category by best-matching visual prompt (with ensemble support) and applies softmax.
        Never fabricates scores or returns random categories.
        """
        if not self.model_loaded or self.all_text_embeds is None:
            raise RuntimeError(
                f"CLIP ViT-B/32 model is not loaded: {self.load_error or 'initialization failed'}"
            )

        image = self._decode_image(image_bytes)

        with self.torch.no_grad():
            inputs = self.processor(
                text=["civic infrastructure"],
                images=image,
                return_tensors="pt",
                padding=True,
            ).to(self.device)

            outputs = self.model(**inputs)
            image_embed = outputs.image_embeds  # [1, 512], normalized
            logit_scale = self.model.logit_scale.exp()
            prompt_logits = (logit_scale * (image_embed @ self.all_text_embeds.T))[0]

            # Per-category score: blend primary prompt (first) + max prompt similarity in group
            category_logits = []
            for start, end in self.category_slices:
                group = prompt_logits[start:end]
                cat_logit = 0.65 * group.max() + 0.35 * group.mean()
                category_logits.append(cat_logit)

            cat_tensor = self.torch.stack(category_logits, dim=0)
            probs = cat_tensor.softmax(dim=0).cpu().numpy()

        all_scores = {
            CIVIC_CATEGORIES[i]: round(float(probs[i]), 4)
            for i in range(len(CIVIC_CATEGORIES))
        }

        top_idx = int(np.argmax(probs))
        top_prob = float(probs[top_idx])
        non_civic_idx = CIVIC_CATEGORIES.index("Other / Uncertain")
        non_civic_prob = float(probs[non_civic_idx])

        sorted_probs = np.sort(probs)[::-1]
        margin = float(sorted_probs[0] - sorted_probs[1]) if len(sorted_probs) > 1 else 1.0

        is_low_confidence = (
            top_idx == non_civic_idx
            or top_prob < CONFIDENCE_THRESHOLD
            or (non_civic_prob > 0.28 and (top_prob - non_civic_prob) < 0.12)
        )

        if is_low_confidence:
            predicted = "Other / Uncertain"
            confidence = round(max(top_prob, non_civic_prob) if top_idx == non_civic_idx else top_prob, 4)
            classification_status = "uncertain" if top_idx == non_civic_idx else "low_confidence"
            uncertainty_msg = LOW_CONFIDENCE_MESSAGE
        else:
            predicted = CIVIC_CATEGORIES[top_idx]
            confidence = round(top_prob, 4)
            classification_status = "confident"
            uncertainty_msg = None

        return {
            "predicted_category": predicted,
            "category_label": CATEGORY_DISPLAY_LABELS.get(predicted, predicted),
            "confidence": confidence,
            "confidence_percent": round(confidence * 100),
            "classification_status": classification_status,
            "uncertain": is_low_confidence,
            "uncertainty_message": uncertainty_msg,
            "margin": round(margin, 4),
            "model": "CLIP ViT-B/32 Zero-Shot Transformer",
            "all_scores": all_scores,
        }

    def get_image_embedding(self, image_bytes: bytes) -> Optional[List[float]]:
        """
        Extracts 512-dim L2-normalized CLIP vision embedding for multimodal duplicate comparison.
        """
        if not self.model_loaded:
            return None
        try:
            image = self._decode_image(image_bytes)
            with self.torch.no_grad():
                inputs = self.processor(
                    text=["civic defect"],
                    images=image,
                    return_tensors="pt",
                    padding=True,
                ).to(self.device)
                outputs = self.model(**inputs)
                return outputs.image_embeds[0].cpu().numpy().tolist()
        except Exception as exc:
            logger.exception("Error generating image embedding: %s", exc)
            return None


classifier = CivicZeroShotClassifier()
