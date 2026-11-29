"""
CivicConnect AI Service - Genuine Zero-Shot Image Classification
Model: OpenAI CLIP ViT-B/32 Pretrained Vision Transformer
Provides authentic visual inference and 512-dim visual embeddings for duplicate clustering.
"""

import io
from PIL import Image
import numpy as np

CIVIC_CATEGORIES = [
    "Road Damage",
    "Garbage Overflow",
    "Drainage and Sewage",
    "Broken Streetlights",
    "Water Leakage",
    "Other / Uncertain"
]

CATEGORY_PROMPTS = [
    "a photo of a pothole, asphalt damage, crack or crater on a paved road surface",
    "a photo of an overflowing garbage dumpster, trash pile, or plastic waste litter",
    "a photo of an open sewage drain, clogged stormwater drainage ditch, or flooded gutter",
    "a photo of an outdoor street light pole, lamppost, or broken street lighting fixture",
    "a photo of a burst water pipeline, water leakage, or water pooling from a pipe",
    "a photo of an ordinary poster, printed paper document, flyer, indoor wall, indoor room, face, person, food, or non-civic object"
]

CONFIDENCE_THRESHOLD = 0.35

class CivicZeroShotClassifier:
    def __init__(self):
        self.model = None
        self.processor = None
        self.device = "cpu"
        self.model_loaded = False
        self._load_model()

    def _load_model(self):
        try:
            import torch
            from transformers import CLIPProcessor, CLIPModel

            self.torch = torch
            self.device = "cuda" if torch.cuda.is_available() else "cpu"
            print(f"[CivicAI] Loading OpenAI CLIP ViT-B/32 Vision Transformer on {self.device}...")
            
            try:
                # Fast offline load from local cache
                self.model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32", local_files_only=True).to(self.device)
                self.processor = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32", local_files_only=True)
            except Exception:
                # Fallback to network download if cache not present
                self.model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32").to(self.device)
                self.processor = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")

            self.model.eval()
            self.model_loaded = True
            print(f"[CivicAI] Pretrained CLIP model loaded successfully on {self.device}.")
        except Exception as e:
            print(f"[CivicAI] Error loading CLIP model: {e}")
            self.model_loaded = False

    def classify_image(self, image_bytes: bytes):
        """
        Runs real zero-shot transformer inference on the uploaded image against civic prompts.
        """
        if not self.model_loaded:
            raise RuntimeError("Vision model is not loaded. Please verify dependencies.")

        try:
            image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        except Exception as e:
            raise ValueError(f"Could not decode image: {e}")

        with self.torch.no_grad():
            inputs = self.processor(
                text=CATEGORY_PROMPTS,
                images=image,
                return_tensors="pt",
                padding=True
            ).to(self.device)

            outputs = self.model(**inputs)
            logits_per_image = outputs.logits_per_image  # image-text similarity
            probs = logits_per_image.softmax(dim=1)[0].cpu().numpy()

        all_scores = {
            CIVIC_CATEGORIES[i]: round(float(probs[i]), 4)
            for i in range(len(CIVIC_CATEGORIES))
        }

        top_idx = int(np.argmax(probs))
        top_prob = float(probs[top_idx])
        non_civic_prob = float(probs[5])  # "Other / Uncertain"

        # Evaluate if image is unrelated or confidence is below threshold
        is_uncertain = (
            top_idx == 5 or 
            top_prob < CONFIDENCE_THRESHOLD or
            (non_civic_prob > 0.28 and (top_prob - non_civic_prob) < 0.15)
        )

        if is_uncertain:
            predicted = "Other / Uncertain"
            confidence = round(max(top_prob, non_civic_prob), 3)
            uncertainty_msg = "Image visual content does not strongly match known civic infrastructure issues (confidence below threshold or matches non-civic/poster content). Please verify or select category manually."
        else:
            predicted = CIVIC_CATEGORIES[top_idx]
            confidence = round(top_prob, 3)
            uncertainty_msg = None

        return {
            "predicted_category": predicted,
            "confidence": confidence,
            "uncertain": is_uncertain,
            "uncertainty_message": uncertainty_msg,
            "model": "CLIP ViT-B/32 Zero-Shot Transformer",
            "all_scores": all_scores
        }

    def get_image_embedding(self, image_bytes: bytes):
        """
        Extracts 512-dim normalized vision vector from CLIP Vision Transformer
        for genuine visual duplicate comparison.
        """
        if not self.model_loaded:
            return None
        try:
            image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            with self.torch.no_grad():
                inputs = self.processor(images=image, return_tensors="pt").to(self.device)
                features = self.model.get_image_features(**inputs)
                features = features / features.norm(p=2, dim=-1, keepdim=True)
                return features[0].cpu().numpy().tolist()
        except Exception as e:
            print(f"[CivicAI] Error generating embedding: {e}")
            return None

classifier = CivicZeroShotClassifier()
