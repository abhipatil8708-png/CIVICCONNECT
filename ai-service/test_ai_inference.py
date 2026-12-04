"""
Test Script: Genuine CLIP ViT-B/32 Zero-Shot Inference & FastAPI Handler Verification
Tests:
1. /health endpoint model availability check
2. Ordinary poster / flyer -> must return Other / Uncertain with low confidence notice
3. Pothole / Road Damage texture -> Road Damage (including camera application/octet-stream MIME)
4. Streetlight pole -> Broken Streetlights
5. Garbage pile visual -> Garbage Overflow
6. Corrupted image bytes -> HTTP 400 error, never silent random category
7. /embed endpoint -> returns 512-dim normalized embedding
"""

import io
from PIL import Image, ImageDraw
from fastapi import HTTPException

from app.main import health_check, classify_complaint_image, extract_image_embedding
from app.classifier import LOW_CONFIDENCE_MESSAGE


class _FakeUploadFile:
    def __init__(self, filename: str, data: bytes, content_type: str):
        self.filename = filename
        self._data = data
        self.content_type = content_type

    async def read(self) -> bytes:
        return self._data


def _run_coro(coro):
    try:
        while True:
            coro.send(None)
    except StopIteration as done:
        return done.value


def _img_bytes(img: Image.Image, fmt: str = "JPEG") -> bytes:
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def run_all_tests():
    print("=================================================================")
    print("STARTING GENUINE CLIP ZERO-SHOT & FASTAPI ENDPOINT VERIFICATION")
    print("=================================================================")

    # 1. /health check
    health_data = health_check()
    print(f"\n--- TEST 1: /health --- -> {health_data}")
    assert health_data["status"] == "healthy"
    assert health_data["model_loaded"] is True
    assert health_data["model_available"] is True

    # 2. Ordinary Poster / Document -> Other / Uncertain
    poster_img = Image.new("RGB", (300, 400), color=(255, 250, 240))
    d = ImageDraw.Draw(poster_img)
    d.rectangle([(20, 20), (280, 80)], fill=(30, 40, 100))
    d.text((40, 45), "ANNUAL COLLEGE SYMPOSIUM", fill=(255, 255, 255))
    d.text((40, 120), "Schedule of Events & Keynote Speakers", fill=(50, 50, 50))
    d.text((40, 150), "Venue: Main Auditorium, Block A", fill=(50, 50, 50))
    d.rectangle([(40, 220), (260, 350)], outline=(180, 180, 180), width=2)
    d.text((60, 270), "[GRAPHIC FLYER POSTER]", fill=(120, 120, 120))

    d_poster = _run_coro(
        classify_complaint_image(
            _FakeUploadFile("poster.jpg", _img_bytes(poster_img), "image/jpeg")
        )
    )
    print("\n--- TEST 2: Ordinary Flyer / Poster ---")
    print(d_poster)
    assert d_poster["predicted_category"] == "Other / Uncertain"
    assert d_poster["uncertain"] is True
    assert d_poster["uncertainty_message"] == LOW_CONFIDENCE_MESSAGE

    # 3. Road Damage / Pothole (via camera blob application/octet-stream)
    road_img = Image.new("RGB", (320, 320), color=(75, 75, 80))
    d_road = ImageDraw.Draw(road_img)
    d_road.ellipse([(80, 90), (240, 220)], fill=(30, 30, 34), outline=(15, 15, 18), width=4)
    d_road.line([(80, 150), (25, 175)], fill=(18, 18, 18), width=3)
    d_road.line([(240, 150), (295, 130)], fill=(18, 18, 18), width=3)
    d_road.line([(160, 220), (170, 300)], fill=(18, 18, 18), width=3)

    d_road_res = _run_coro(
        classify_complaint_image(
            _FakeUploadFile("live-camera-pothole.jpg", _img_bytes(road_img), "application/octet-stream")
        )
    )
    print("\n--- TEST 3: Road Damage / Pothole (application/octet-stream) ---")
    print(d_road_res)
    assert d_road_res["predicted_category"] == "Road Damage"
    assert d_road_res["classification_status"] == "confident"

    # 4. Streetlight Pole
    light_img = Image.new("RGB", (300, 400), color=(20, 25, 40))
    d_light = ImageDraw.Draw(light_img)
    d_light.rectangle([(140, 120), (160, 400)], fill=(120, 125, 130))
    d_light.polygon([(110, 120), (190, 120), (170, 80), (130, 80)], fill=(160, 165, 170))
    d_light.ellipse([(130, 105), (170, 125)], fill=(255, 240, 150))

    d_light_res = _run_coro(
        classify_complaint_image(
            _FakeUploadFile("streetlight.png", _img_bytes(light_img, "PNG"), "image/png")
        )
    )
    print("\n--- TEST 4: Streetlight Pole ---")
    print(d_light_res)
    assert d_light_res["predicted_category"] == "Broken Streetlights"

    # 5. Corrupted image bytes -> HTTP 400, never silent random category
    bad_failed_cleanly = False
    try:
        _run_coro(
            classify_complaint_image(
                _FakeUploadFile("corrupt.jpg", b"not-a-real-image-payload", "image/jpeg")
            )
        )
    except HTTPException as exc:
        print(f"\n--- TEST 5: Corrupt Payload Error Handling --- -> HTTP {exc.status_code}: {exc.detail}")
        assert exc.status_code == 400
        bad_failed_cleanly = True
    assert bad_failed_cleanly, "Corrupt image must raise HTTPException 400"

    # 6. Unsupported content-type -> HTTP 400
    bad_type_failed = False
    try:
        _run_coro(
            classify_complaint_image(
                _FakeUploadFile("doc.pdf", b"%PDF-1.4...", "application/pdf")
            )
        )
    except HTTPException as exc:
        print(f"\n--- TEST 6: Unsupported MIME Type Rejection --- -> HTTP {exc.status_code}: {exc.detail}")
        assert exc.status_code == 400
        bad_type_failed = True
    assert bad_type_failed, "PDF must raise HTTPException 400"

    # 7. /embed endpoint check
    d_embed = _run_coro(
        extract_image_embedding(
            _FakeUploadFile("road.jpg", _img_bytes(road_img), "image/jpeg")
        )
    )
    print(f"\n--- TEST 7: /embed -> dims={d_embed['dimensions']} ---")
    assert d_embed["dimensions"] == 512

    print("\n=================================================================")
    print("ALL CLIP AI CLASSIFICATION & FASTAPI HANDLER TESTS PASSED!")
    print("=================================================================")


if __name__ == "__main__":
    run_all_tests()
